import { useEffect, useRef, useState, useCallback } from 'react';
import { ICE_SERVERS, MAX_RECONNECT_ATTEMPTS, RECONNECT_DELAY_MS } from './constants';
import { useMediaDevices } from './useMediaDevices';
import { useConnectionState } from './useConnectionState';
import {
  createRoom,
  setRoomStatus,
  listenToRoomStatus,
  sendOffer,
  sendAnswer,
  listenForOffer,
  listenForAnswer,
  addIceCandidate,
  listenForIceCandidates,
  cleanupSignaling,
  updateNetworkHealth,
} from './signaling';
import type { ConnectionState } from './types';

/**
 * useWebRTC — core hook that orchestrates the entire WebRTC lifecycle.
 *
 * Patient calls startCall() → creates offer, writes to Firestore, waits for answer.
 * Doctor calls joinCall() → reads offer, creates answer, writes to Firestore.
 * Both exchange ICE candidates via Firestore subcollections.
 */
export function useWebRTC(consultationId: string, role: 'patient' | 'doctor') {
  const {
    localStream,
    error: mediaError,
    isAudioEnabled,
    isVideoEnabled,
    toggleAudio,
    toggleVideo,
    stopAll: stopMedia,
  } = useMediaDevices();

  const { state: connectionState, transition } = useConnectionState();

  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const unsubscribersRef = useRef<Array<() => void>>([]);
  const reconnectCountRef = useRef(0);
  const isCleanedUpRef = useRef(false);

  // Sync media errors into our error state
  useEffect(() => {
    if (mediaError) setError(mediaError);
  }, [mediaError]);

  // ── Helpers ──────────────────────────────────────────────────

  const createPeerConnection = useCallback(() => {
    const pc = new RTCPeerConnection(ICE_SERVERS);

    // When remote sends tracks, capture them
    pc.ontrack = (event) => {
      console.log('[WebRTC] Remote track received');
      const stream = event.streams[0];
      if (stream) {
        setRemoteStream(stream);
      }
    };

    // Send local ICE candidates to Firestore
    const myRole = role === 'patient' ? 'offer' : 'answer';
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        addIceCandidate(consultationId, myRole as 'offer' | 'answer', {
          candidate: event.candidate.candidate,
          sdpMid: event.candidate.sdpMid,
          sdpMLineIndex: event.candidate.sdpMLineIndex,
          timestamp: Date.now(),
        });
      }
    };

    // Connection state changes drive our state machine
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      console.log(`[WebRTC] connectionState: ${s}`);
      if (s === 'connected') {
        transition('connected');
        reconnectCountRef.current = 0;
        setRoomStatus(consultationId, 'active');
      } else if (s === 'disconnected') {
        transition('disconnected');
        attemptReconnect();
      } else if (s === 'failed') {
        transition('failed');
        setError('Connection failed. Please try again.');
      }
    };

    pc.oniceconnectionstatechange = () => {
      console.log(`[WebRTC] iceConnectionState: ${pc.iceConnectionState}`);
      updateNetworkHealth(consultationId, role, {
        iceState: pc.iceConnectionState,
        lastSeen: new Date().toISOString(),
      });
    };

    return pc;
  }, [consultationId, role, transition]);

  const attemptReconnect = useCallback(() => {
    if (reconnectCountRef.current >= MAX_RECONNECT_ATTEMPTS) {
      transition('failed');
      setError('Connection lost. Please refresh or try again.');
      return;
    }
    
    // Exponential backoff: 2s, 4s, 8s...
    const backoffDelay = Math.min(Math.pow(2, reconnectCountRef.current) * RECONNECT_DELAY_MS, 15000);
    reconnectCountRef.current += 1;
    
    transition('reconnecting');
    console.log(`[WebRTC] Reconnect attempt ${reconnectCountRef.current}/${MAX_RECONNECT_ATTEMPTS} in ${backoffDelay}ms`);

    updateNetworkHealth(consultationId, role, {
      lastReconnect: new Date().toISOString(),
      iceState: 'reconnecting'
    });

    setTimeout(() => {
      if (pcRef.current && navigator.onLine) {
        console.log('[WebRTC] Executing ICE Restart...');
        pcRef.current.restartIce();
        
        // We must create a new offer to trigger the restart across the wire
        pcRef.current.createOffer({ iceRestart: true })
          .then(offer => {
            return pcRef.current!.setLocalDescription(offer).then(() => offer);
          })
          .then(offer => {
            return sendOffer(consultationId, { type: 'offer', sdp: offer.sdp! });
          })
          .catch(e => console.error('[WebRTC] ICE Restart offer failed', e));

        transition('connecting');
      } else if (!navigator.onLine) {
        console.log('[WebRTC] Browser offline, skipping ICE restart until online.');
      }
    }, backoffDelay);
  }, [consultationId, role, transition]);

  // ── Network & Quality Observers ──────────────────────────────

  // 1. Hard Offline/Online Detection
  useEffect(() => {
    const handleOffline = () => {
      console.warn('[WebRTC] Network went offline.');
      if (pcRef.current && connectionState === 'connected') {
        transition('disconnected');
        attemptReconnect();
      }
    };
    const handleOnline = () => {
      console.log('[WebRTC] Network came back online!');
      if (connectionState === 'disconnected' || connectionState === 'reconnecting') {
        attemptReconnect();
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [connectionState, attemptReconnect, transition]);

  // 2. Adaptive Quality getStats() Loop
  useEffect(() => {
    if (connectionState !== 'connected' || !pcRef.current) return;

    const interval = setInterval(async () => {
      if (!pcRef.current) return;
      try {
        const stats = await pcRef.current.getStats();
        let packetLoss = 0;
        let jitter = 0;

        stats.forEach(report => {
          if (report.type === 'inbound-rtp' && report.kind === 'video') {
            const lost = report.packetsLost || 0;
            const received = report.packetsReceived || 0;
            if (received + lost > 0) {
              packetLoss = lost / (received + lost);
            }
            jitter = report.jitter || 0;
          }
        });

        updateNetworkHealth(consultationId, role, {
          packetLoss,
          jitter,
          lastSeen: new Date().toISOString()
        });

        // Dynamic Bitrate Adjustment
        if (packetLoss > 0.05 || jitter > 0.1) {
          // Network is struggling, degrade quality
          if (connectionState !== 'degraded') transition('degraded');
          
          const senders = pcRef.current.getSenders();
          const videoSender = senders.find(s => s.track?.kind === 'video');
          if (videoSender) {
            const params = videoSender.getParameters();
            if (!params.encodings) params.encodings = [{}];
            // Cap at 200kbps on bad networks
            params.encodings[0].maxBitrate = 200_000; 
            videoSender.setParameters(params).catch(e => console.warn('Bitrate cap failed', e));
          }
        } else if (packetLoss < 0.01 && jitter < 0.03 && connectionState === 'degraded') {
          // Network recovered
          transition('connected');
          const senders = pcRef.current.getSenders();
          const videoSender = senders.find(s => s.track?.kind === 'video');
          if (videoSender) {
            const params = videoSender.getParameters();
            if (!params.encodings) params.encodings = [{}];
            // Restore to 800kbps max
            params.encodings[0].maxBitrate = 800_000; 
            videoSender.setParameters(params).catch(e => console.warn('Bitrate restore failed', e));
          }
        }
      } catch (e) {
        console.error('[WebRTC] getStats error', e);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [connectionState, consultationId, role, transition]);

  // ── Patient: Start Call ──────────────────────────────────────

  const startCall = useCallback(async () => {
    if (!localStream) {
      setError('Camera not ready yet. Please wait.');
      return;
    }

    try {
      transition('requesting_media');

      // Create room in Firestore
      await createRoom(consultationId);

      // Create peer connection and add local tracks
      const pc = createPeerConnection();
      pcRef.current = pc;
      localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));

      // Create and send offer
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await sendOffer(consultationId, {
        type: 'offer',
        sdp: offer.sdp!,
      });

      transition('waiting');

      // Listen for doctor's answer
      const unsubAnswer = listenForAnswer(consultationId, async (answer) => {
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(new RTCSessionDescription({
            type: answer.type,
            sdp: answer.sdp,
          }));
          transition('connecting');
        }
      });
      unsubscribersRef.current.push(unsubAnswer);

      // Listen for doctor's ICE candidates
      const unsubIce = listenForIceCandidates(consultationId, 'answer', async (candidate) => {
        try {
          await pc.addIceCandidate(new RTCIceCandidate({
            candidate: candidate.candidate,
            sdpMid: candidate.sdpMid,
            sdpMLineIndex: candidate.sdpMLineIndex,
          }));
        } catch (e) {
          console.warn('[WebRTC] Failed to add ICE candidate:', e);
        }
      });
      unsubscribersRef.current.push(unsubIce);

      // Listen for room status (detect if doctor ends call)
      const unsubRoom = listenToRoomStatus(consultationId, (status) => {
        if (status === 'ended' && !isCleanedUpRef.current) {
          endCall();
        }
      });
      unsubscribersRef.current.push(unsubRoom);

    } catch (e) {
      transition('failed');
      setError(`Failed to start call: ${(e as Error).message}`);
    }
  }, [localStream, consultationId, createPeerConnection, transition]);

  // ── Doctor: Join Call ─────────────────────────────────────────

  const joinCall = useCallback(async () => {
    if (!localStream) {
      setError('Camera not ready yet. Please wait.');
      return;
    }

    try {
      transition('requesting_media');

      // Create peer connection and add local tracks
      const pc = createPeerConnection();
      pcRef.current = pc;
      localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));

      transition('waiting');

      // Listen for patient's offer
      const unsubOffer = listenForOffer(consultationId, async (offer) => {
        if (pc.signalingState === 'stable') {
          await pc.setRemoteDescription(new RTCSessionDescription({
            type: offer.type,
            sdp: offer.sdp,
          }));

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendAnswer(consultationId, {
            type: 'answer',
            sdp: answer.sdp!,
          });

          transition('connecting');
        }
      });
      unsubscribersRef.current.push(unsubOffer);

      // Listen for patient's ICE candidates
      const unsubIce = listenForIceCandidates(consultationId, 'offer', async (candidate) => {
        try {
          await pc.addIceCandidate(new RTCIceCandidate({
            candidate: candidate.candidate,
            sdpMid: candidate.sdpMid,
            sdpMLineIndex: candidate.sdpMLineIndex,
          }));
        } catch (e) {
          console.warn('[WebRTC] Failed to add ICE candidate:', e);
        }
      });
      unsubscribersRef.current.push(unsubIce);

      // Listen for room status
      const unsubRoom = listenToRoomStatus(consultationId, (status) => {
        if (status === 'ended' && !isCleanedUpRef.current) {
          endCall();
        }
      });
      unsubscribersRef.current.push(unsubRoom);

    } catch (e) {
      transition('failed');
      setError(`Failed to join call: ${(e as Error).message}`);
    }
  }, [localStream, consultationId, createPeerConnection, transition]);

  // ── End Call ──────────────────────────────────────────────────

  const endCall = useCallback(() => {
    if (isCleanedUpRef.current) return;
    isCleanedUpRef.current = true;

    console.log('[WebRTC] Ending call and cleaning up.');

    // 1. Close peer connection
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }

    // 2. Stop local media
    stopMedia();
    setRemoteStream(null);

    // 3. Unsubscribe all Firestore listeners
    unsubscribersRef.current.forEach((unsub) => unsub());
    unsubscribersRef.current = [];

    // 4. Set room status to 'ended', then clean up signaling docs
    setRoomStatus(consultationId, 'ended')
      .then(() => cleanupSignaling(consultationId))
      .catch((e) => console.warn('[WebRTC] Cleanup error:', e));

    // 5. Transition state
    transition('ended');
  }, [consultationId, stopMedia, transition]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (!isCleanedUpRef.current) {
        endCall();
      }
    };
  }, [endCall]);

  return {
    localStream,
    remoteStream,
    connectionState,
    error,
    startCall,
    joinCall,
    endCall,
    isAudioEnabled,
    isVideoEnabled,
    toggleAudio,
    toggleVideo,
  };
}
