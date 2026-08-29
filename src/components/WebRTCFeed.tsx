import { useEffect, useRef, useState, useCallback } from "react";
import {
  Mic, MicOff, Video, VideoOff, PhoneOff,
  User, Stethoscope, Activity, RefreshCw,
} from "lucide-react";

import { Card } from "@/components/ui";
import {
  createPeerConnection,
  writeOffer, writeAnswer,
  listenForOffer, listenForAnswer,
  listenForIceCandidate, addIceCandidate,
  db,
} from "@/utils/firebase";
import { onSnapshot, doc } from "firebase/firestore";

interface WebRTCFeedProps {
  onEnd?: () => void;
  role?: "patient" | "doctor";
  sessionId?: string;
  doctorJoined?: boolean;
}

const CONNECTION_TIMEOUT = 60000;

function lsKey(sessionId: string, key: string) {
  return `wrtc_${sessionId}_${key}`;
}

export default function WebRTCFeed({ onEnd, role = "patient", sessionId, doctorJoined }: WebRTCFeedProps) {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState("");
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [connectionState, setConnectionState] = useState("new");
  const [retryKey, setRetryKey] = useState(0);

  // Firebase relay frame — used when WebRTC video is not connected
  const [relayFrame, setRelayFrame] = useState<string | null>(null);

  // Get local media stream
  useEffect(() => {
    mountedRef.current = true;
    let localStream: MediaStream | null = null;

    navigator.mediaDevices
      .getUserMedia({ video: true, audio: true })
      .then((mediaStream) => {
        if (!mountedRef.current) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStream = mediaStream;
        localStreamRef.current = mediaStream;
        setStream(mediaStream);
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = mediaStream;
        }
      })
      .catch((err) => {
        console.warn("Camera access denied:", err);
        setError(err?.message || "Camera unavailable");
      });

    return () => {
      mountedRef.current = false;
      if (localStream) {
        localStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const clearConnectTimeout = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const endCall = useCallback(() => {
    clearConnectTimeout();
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
    }
    if (pcRef.current) {
      pcRef.current.close();
    }
    setStream(null);
    setRemoteStream(null);
    onEnd?.();
  }, [onEnd, clearConnectTimeout]);

  const retry = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    setRemoteStream(null);
    setConnectionState("new");
    setError("");
    setRetryKey(k => k + 1);
  }, []);

  // Setup peer connection and signaling
  useEffect(() => {
    if (!sessionId) return;
    clearConnectTimeout();

    let signalingDone = false;
    let unsubs: (() => void)[] = [];
    const pc = createPeerConnection();
    pcRef.current = pc;
    
    // Listen for WebRTC DataChannels (telemetry)
    pc.ondatachannel = (event) => {
      const channel = event.channel;
      if (channel.label === "telemetry") {
        console.log(`[WebRTC] Telemetry channel opened!`);
        channel.onmessage = (e) => {
          try {
            const val = parseFloat(e.data);
            if (!isNaN(val)) {
              console.log(`[Telemetry] Received: ${val}`);
              window.dispatchEvent(new CustomEvent("telemetry", { detail: val }));
            }
          } catch (err) {}
        };
      }
    };
    setConnectionState("connecting");
    setError("");

    // Connection timeout
    timeoutRef.current = setTimeout(() => {
      if (!signalingDone && mountedRef.current) {
        setConnectionState("failed");
        setError("Connection timed out. Ensure the other party opened this session too.");
        pc.close();
        pcRef.current = null;
      }
    }, CONNECTION_TIMEOUT);

    // ── localStorage signaling helpers ──
    const lsWrite = (key: string, val: any) => {
      try { localStorage.setItem(lsKey(sessionId, key), JSON.stringify(val)); } catch (e) {}
    };
    const lsRead = (key: string) => {
      try {
        const v = localStorage.getItem(lsKey(sessionId, key));
        return v ? JSON.parse(v) : null;
      } catch (e) { return null; }
    };
    const lsRemove = (key: string) => {
      try { localStorage.removeItem(lsKey(sessionId, key)); } catch (e) {}
    };

    // ── Firestore signaling path ──
    const remoteField = role === "patient" ? "doctor" : "patient";
    const addedIce = new Set<string>();
    const unsubIce = listenForIceCandidate(sessionId, remoteField, (candidates) => {
      if (candidates && pc.remoteDescription) {
        const candArray = Array.isArray(candidates) ? candidates : [candidates];
        candArray.forEach(candidate => {
          if (!candidate) return;
          const candStr = candidate.candidate;
          if (addedIce.has(candStr)) return;
          addedIce.add(candStr);
          pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
        });
      }
    });
    unsubs.push(unsubIce);

    // ── localStorage + Firestore storage event listener ──
    const handleStorage = (e: StorageEvent) => {
      if (!e.key || !e.key.startsWith(`wrtc_${sessionId}_`)) return;
      if (!pc) return;

      if (e.key === lsKey(sessionId, "offer") && e.newValue && role !== "patient") {
        try {
          const offer = JSON.parse(e.newValue);
          if (!pc.currentRemoteDescription && pc.signalingState === "stable") {
            pc.setRemoteDescription(new RTCSessionDescription(offer))
              .then(() => pc.createAnswer())
              .then((answer) => pc.setLocalDescription(answer))
              .then(() => {
                if (pc.localDescription) {
                  writeAnswer(sessionId, pc.localDescription).catch(() => {});
                  lsWrite("answer", pc.localDescription);
                }
              })
              .catch(console.error);
          }
        } catch (e) {}
      } else if (e.key === lsKey(sessionId, "answer") && e.newValue && role === "patient") {
        try {
          const answer = JSON.parse(e.newValue);
          if (pc.signalingState === "have-local-offer") {
            pc.setRemoteDescription(new RTCSessionDescription(answer)).catch(() => {});
          }
        } catch (e) {}
      } else if (e.key === lsKey(sessionId, `ice_${remoteField}`) && e.newValue) {
        try {
          const candidates = JSON.parse(e.newValue);
          if (candidates && pc.remoteDescription) {
            const candArray = Array.isArray(candidates) ? candidates : [candidates];
            candArray.forEach(candidate => {
              if (!candidate) return;
              pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
            });
          }
        } catch (e) {}
      }
    };
    if (role === "patient") {
      // Patient creates offer
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .then(() => {
          if (pc.localDescription) {
            writeOffer(sessionId, pc.localDescription).catch(() => {});
          }
        })
        .catch(console.error);

      const unsubAnswer = listenForAnswer(sessionId, (answer) => {
        if (pc.signalingState === "have-local-offer") {
          pc.setRemoteDescription(new RTCSessionDescription(answer)).catch(() => {});
        }
      });
      unsubs.push(unsubAnswer);
    } else {
      // Doctor listens for offer
      console.log(`[WebRTC] Listening for offer on session ${sessionId}`);
      const unsubOffer = listenForOffer(sessionId, (offer) => {
        console.log("[WebRTC] Received offer from Firestore!", offer.type);
        if (!pc.currentRemoteDescription && pc.signalingState === "stable") {
          console.log("[WebRTC] Setting remote description...");
          pc.setRemoteDescription(new RTCSessionDescription(offer))
            .then(() => {
              console.log("[WebRTC] Forcing recvonly transceivers before creating answer...");
              pc.getTransceivers().forEach(t => {
                if (t.direction === 'recvonly' || t.direction === 'sendrecv' || t.direction === 'inactive') {
                   // if we have no local stream, force it to receive
                   if (!stream) {
                     try { t.direction = 'recvonly'; } catch(e){}
                   }
                }
              });
              console.log("[WebRTC] Creating answer...");
              return pc.createAnswer();
            })
            .then((answer) => {
              console.log("[WebRTC] Setting local description (answer)...");
              return pc.setLocalDescription(answer);
            })
            .then(() => {
              if (pc.localDescription) {
                console.log("[WebRTC] Writing answer to Firestore...");
                writeAnswer(sessionId, pc.localDescription)
                  .then(() => console.log("[WebRTC] Answer written successfully!"))
                  .catch((e) => console.error("[WebRTC] Failed to write answer:", e));
              }
            })
            .catch((e) => console.error("[WebRTC] Negotiation failed:", e));
        } else {
          console.log("[WebRTC] Ignored offer. currentRemoteDescription is", !!pc.currentRemoteDescription, "signalingState is", pc.signalingState);
        }
      });
      unsubs.push(unsubOffer);
    }

    // Add local tracks
    if (stream) {
      stream.getTracks().forEach((track) => {
        try { pc.addTrack(track, stream); } catch (e) {}
      });
    }

    pc.ontrack = (event) => {
      if (event.streams && event.streams.length > 0) {
        setRemoteStream(event.streams[0]);
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = event.streams[0];
        }
      } else {
        const newStream = new MediaStream([event.track]);
        setRemoteStream(newStream);
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = newStream;
        }
      }
    };

    pc.oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;
      setConnectionState(state);
      if (state === "connected" || state === "completed") {
        signalingDone = true;
        clearConnectTimeout();
      }
      if (state === "failed" || state === "disconnected") {
        setError("Connection lost. Try reconnecting.");
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && sessionId) {
        addIceCandidate(sessionId, event.candidate.toJSON(), role).catch(() => {});
        lsWrite(`ice_${role}`, event.candidate.toJSON());
      }
    };

    return () => {
      clearConnectTimeout();
      window.removeEventListener("storage", handleStorage);
      unsubs.forEach(fn => fn());
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
    };
  }, [sessionId, stream, role, retryKey, clearConnectTimeout]);

  // Audio/video toggle
  useEffect(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => (t.enabled = audioEnabled));
    }
  }, [audioEnabled]);

  useEffect(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((t) => (t.enabled = videoEnabled));
    }
  }, [videoEnabled]);

  // ── Firebase Relay: always-on video stream via Firestore ──
  useEffect(() => {
    if (!sessionId) return;
    const unsubRelay = onSnapshot(doc(db, 'live_stream', sessionId), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data?.frame) setRelayFrame(data.frame);
      }
    });
    return () => unsubRelay();
  }, [sessionId]);

// Retry when doctor joins (patient side) — only if connection actually failed
  useEffect(() => {
    if (doctorJoined && connectionState === "failed") {
      retry();
    } else if (doctorJoined && connectionState !== "connected") {
      clearConnectTimeout();
      setError("");
      setConnectionState("connecting");
    }
  }, [doctorJoined, connectionState, clearConnectTimeout, retry]);

  const isLive = connectionState === "connected";
  const isConnecting = connectionState === "connecting" || connectionState === "checking";
  const isFailed = connectionState === "failed";

  return (
    <Card className="relative flex w-full h-full aspect-video items-center justify-center overflow-hidden bg-slate-950 border border-slate-800 shadow-xl rounded-2xl group">
      {/* WebRTC remote video — preferred when connected */}
      <video
        ref={remoteVideoRef}
        autoPlay playsInline
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
          remoteStream ? "opacity-100" : "opacity-0"
        }`}
      />
      {/* Firebase Relay — fallback video stream for cross-network via Firestore */}
      {!remoteStream && relayFrame && (
        <img
          src={`data:image/jpeg;base64,${relayFrame}`}
          className="absolute inset-0 h-full w-full object-cover"
          alt="Live Camera Feed (Firebase Relay)"
        />
      )}
      <video
        ref={localVideoRef}
        autoPlay muted playsInline
        className={`absolute bottom-4 right-4 h-1/4 w-1/4 rounded-xl object-cover border-2 border-slate-700 shadow-xl transition-opacity duration-500 ${
          stream && videoEnabled ? "opacity-100" : "opacity-0"
        }`}
      />

      {error && !isFailed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-slate-900 to-slate-950 text-slate-300 select-none p-6">
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="h-16 w-16 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
              <VideoOff className="h-8 w-8 text-amber-400" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-200">Camera Unavailable</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">{error}</p>
            </div>
            <button onClick={retry}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg transition-colors">
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        </div>
      )}

      {!error && !remoteStream && !isFailed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-slate-900 to-slate-950 text-slate-300 select-none">
          <div className="relative flex flex-col items-center justify-center w-full h-full p-6 text-center">
            <div className="absolute w-36 h-36 rounded-full bg-indigo-500/10 animate-ping duration-3000" />
            <div className="absolute w-28 h-28 rounded-full bg-emerald-500/5 animate-pulse duration-2000" />
            <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-slate-800 border-2 border-indigo-500 text-white shadow-2xl mb-4">
              {role === "patient" ? <Stethoscope className="h-12 w-12 text-indigo-400" /> : <User className="h-12 w-12 text-indigo-400" />}
              <span className="absolute bottom-1 right-1 flex h-4 w-4">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500" />
              </span>
            </div>
            <div className="z-10">
              <h3 className="font-semibold text-slate-200 text-base">
                {role === "patient" ? "Connecting to Doctor..." : "Waiting for Patient..."}
              </h3>
              <p className="text-xs text-indigo-400 font-medium tracking-wide mt-0.5">
                {isConnecting ? "Establishing secure channel..." : "Initializing..."}
              </p>
              {isConnecting && (
                <div className="flex items-center justify-center gap-1 mt-3">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce"
                      style={{ animationDelay: `${i * 0.2}s` }} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {isFailed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-slate-900 to-slate-950 text-slate-300 select-none p-6">
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="h-16 w-16 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center">
              <PhoneOff className="h-8 w-8 text-rose-400" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-200">Connection Failed</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">{error || "Could not establish connection"}</p>
            </div>
            <button onClick={retry}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg transition-colors">
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        </div>
      )}

      {isLive && (
        <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-emerald-950/80 border border-emerald-800/80 px-3 py-1.5 text-xs text-emerald-400 backdrop-blur shadow-lg">
          <Activity className="h-3 w-3 animate-pulse" />
          <span className="font-medium tracking-wide">Live</span>
        </div>
      )}
      {isConnecting && (
        <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-indigo-950/80 border border-indigo-800/80 px-3 py-1.5 text-xs text-indigo-400 backdrop-blur shadow-lg">
          <Activity className="h-3 w-3 animate-spin" />
          <span className="font-medium tracking-wide">Connecting...</span>
        </div>
      )}

      {!isFailed && (
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-3.5 rounded-full bg-slate-950/80 border border-slate-800 px-4 py-2.5 backdrop-blur-md shadow-2xl transition-all duration-300 opacity-90 group-hover:opacity-100">
          <button onClick={() => setAudioEnabled(p => !p)}
            className={`flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-300 shadow-sm ${
              audioEnabled
                ? "bg-slate-800 border-slate-700 text-white hover:bg-slate-700"
                : "bg-rose-500/20 border-rose-500/30 text-rose-400 hover:bg-rose-500/30"
            }`}>
            {audioEnabled ? <Mic className="h-4.5 w-4.5" /> : <MicOff className="h-4.5 w-4.5 text-rose-400" />}
          </button>
          <button onClick={() => setVideoEnabled(p => !p)}
            className={`flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-300 shadow-sm ${
              videoEnabled
                ? "bg-slate-800 border-slate-700 text-white hover:bg-slate-700"
                : "bg-rose-500/20 border-rose-500/30 text-rose-400 hover:bg-rose-500/30"
            }`}>
            {videoEnabled ? <Video className="h-4.5 w-4.5" /> : <VideoOff className="h-4.5 w-4.5 text-rose-400" />}
          </button>
          <div className="w-[1px] bg-slate-800 self-stretch my-1" />
          <button onClick={endCall}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-600 border border-rose-700 text-white hover:bg-rose-700 transition-all duration-300 shadow-md shadow-rose-900/20">
            <PhoneOff className="h-4.5 w-4.5" />
          </button>
        </div>
      )}
    </Card>
  );
}
