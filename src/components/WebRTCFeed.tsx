import { useEffect, useRef } from 'react';
import {
  Mic, MicOff, Video, VideoOff, PhoneOff, Activity, Wifi, WifiOff, Loader2,
} from 'lucide-react';
import { useWebRTC } from '@/webrtc/useWebRTC';
import type { ConnectionState } from '@/webrtc/types';

interface WebRTCFeedProps {
  consultationId: string;
  role: 'patient' | 'doctor';
  onEnd?: () => void;
  /** If true, auto-starts the call on mount */
  autoStart?: boolean;
}

const STATE_LABELS: Record<ConnectionState, string> = {
  idle: 'Ready',
  requesting_media: 'Accessing Camera…',
  waiting: 'Waiting for Peer…',
  connecting: 'Connecting…',
  connected: 'Connected',
  reconnecting: 'Reconnecting…',
  disconnected: 'Disconnected',
  degraded: 'Poor Connection',
  ended: 'Call Ended',
  failed: 'Connection Failed',
};

const STATE_COLORS: Record<ConnectionState, string> = {
  idle: 'bg-slate-500/20 text-slate-400',
  requesting_media: 'bg-blue-500/20 text-blue-400',
  waiting: 'bg-amber-500/20 text-amber-400',
  connecting: 'bg-blue-500/20 text-blue-400',
  connected: 'bg-emerald-500/20 text-emerald-400',
  reconnecting: 'bg-amber-500/20 text-amber-400',
  disconnected: 'bg-red-500/20 text-red-400',
  degraded: 'bg-orange-500/20 text-orange-400',
  ended: 'bg-slate-500/20 text-slate-400',
  failed: 'bg-red-500/20 text-red-400',
};

export default function WebRTCFeed({
  consultationId,
  role,
  onEnd,
  autoStart = false,
}: WebRTCFeedProps) {
  const {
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
  } = useWebRTC(consultationId, role);

  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);

  // Bind remote stream to video element
  useEffect(() => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  // Bind local stream to PiP preview
  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  // Auto-start if requested
  useEffect(() => {
    if (autoStart && localStream && connectionState === 'idle') {
      if (role === 'patient') {
        startCall();
      } else {
        joinCall();
      }
    }
  }, [autoStart, localStream, connectionState, role, startCall, joinCall]);

  const handleEnd = () => {
    endCall();
    onEnd?.();
  };

  const isActive = connectionState === 'connected';
  const isLoading = ['requesting_media', 'waiting', 'connecting', 'reconnecting'].includes(connectionState);

  return (
    <div className="relative flex aspect-video items-center justify-center overflow-hidden bg-slate-950 border border-slate-800 shadow-xl rounded-2xl group">
      {/* Remote Video (main view) */}
      <video
        ref={remoteVideoRef}
        autoPlay
        playsInline
        className={`h-full w-full object-cover transition-opacity duration-500 ${
          remoteStream && isActive ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Degraded Network Warning Overlay */}
      {connectionState === 'degraded' && (
        <div className="absolute top-4 left-4 bg-orange-500/20 border border-orange-500/50 backdrop-blur-md px-3 py-1.5 rounded-full flex items-center gap-2 z-20 shadow-lg animate-pulse">
          <Activity className="w-4 h-4 text-orange-400" />
          <span className="text-xs font-bold text-orange-300">Poor Connection</span>
        </div>
      )}

      {/* Reconnecting Overlay */}
      {connectionState === 'reconnecting' && (
        <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center z-20 backdrop-blur-sm">
          <WifiOff className="w-10 h-10 text-amber-500 animate-bounce mb-3" />
          <h3 className="text-amber-400 font-bold">Network Dropped</h3>
          <p className="text-xs text-amber-200/70 mt-1">Trying to reconnect...</p>
        </div>
      )}

      {/* Loading / Waiting State */}
      {isLoading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 z-10">
          <Loader2 className="w-10 h-10 text-blue-400 animate-spin mb-4" />
          <p className="text-sm font-medium text-slate-300">{STATE_LABELS[connectionState]}</p>
          {connectionState === 'waiting' && (
            <p className="text-xs text-slate-500 mt-2">
              {role === 'patient' ? 'Waiting for doctor to join…' : 'Waiting for patient to connect…'}
            </p>
          )}
        </div>
      )}

      {/* Disconnected / Failed State */}
      {(connectionState === 'disconnected' || connectionState === 'failed') && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 z-10">
          <WifiOff className="w-10 h-10 text-red-400 mb-4" />
          <p className="text-sm font-medium text-red-300">{STATE_LABELS[connectionState]}</p>
          {error && <p className="text-xs text-red-400/70 mt-2 max-w-[250px] text-center">{error}</p>}
        </div>
      )}

      {/* Ended State */}
      {connectionState === 'ended' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 z-10">
          <PhoneOff className="w-10 h-10 text-slate-500 mb-4" />
          <p className="text-sm font-medium text-slate-400">Consultation Ended</p>
        </div>
      )}

      {/* Idle State — Join/Start Button */}
      {connectionState === 'idle' && !autoStart && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 z-10">
          <button
            onClick={role === 'patient' ? startCall : joinCall}
            disabled={!localStream}
            className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-700 disabled:text-slate-500 text-white rounded-xl font-semibold text-sm transition-colors flex items-center gap-2"
          >
            <Video className="w-4 h-4" />
            {role === 'patient' ? 'Start Consultation' : 'Join Consultation'}
          </button>
          {!localStream && !error && (
            <p className="text-xs text-slate-500 mt-3">Initializing camera…</p>
          )}
          {error && (
            <div className="mt-4 flex flex-col items-center px-4">
              <p className="text-xs text-red-400 text-center font-medium bg-red-500/10 p-3 rounded-lg border border-red-500/20">{error}</p>
            </div>
          )}
        </div>
      )}

      {/* Local Video PiP (bottom-right) */}
      {localStream && connectionState !== 'ended' && (
        <div className="absolute bottom-16 right-4 w-36 aspect-video rounded-xl overflow-hidden border-2 border-slate-700 shadow-lg z-20 bg-slate-900">
          {!isVideoEnabled ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-800">
              <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center">
                <Mic className="w-5 h-5 text-emerald-400" />
              </div>
              <span className="text-[10px] text-slate-400 mt-2 font-semibold">Audio Only</span>
            </div>
          ) : (
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover mirror"
            />
          )}
        </div>
      )}

      {/* Connection State Badge */}
      <div className={`absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium z-20 ${STATE_COLORS[connectionState]}`}>
        {isActive ? (
          <Wifi className="w-3 h-3" />
        ) : (
          <Activity className="w-3 h-3" />
        )}
        {STATE_LABELS[connectionState]}
      </div>

      {/* Live Badge */}
      {isActive && (
        <div className="absolute top-3 right-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/90 text-white text-xs font-medium z-20">
          <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
          LIVE
        </div>
      )}

      {/* Controls Bar */}
      {connectionState !== 'ended' && connectionState !== 'idle' && (
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-3 rounded-full bg-slate-950/80 border border-slate-800 px-4 py-2.5 backdrop-blur-md shadow-2xl z-20 transition-opacity opacity-80 group-hover:opacity-100">
          <button
            onClick={toggleAudio}
            className={`flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-200 ${
              isAudioEnabled
                ? 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700'
                : 'bg-rose-500/20 border-rose-500/30 text-rose-400 hover:bg-rose-500/30'
            }`}
            title={isAudioEnabled ? 'Mute' : 'Unmute'}
          >
            {isAudioEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
          </button>

          <button
            onClick={toggleVideo}
            className={`flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-200 ${
              isVideoEnabled
                ? 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700'
                : 'bg-rose-500/20 border-rose-500/30 text-rose-400 hover:bg-rose-500/30'
            }`}
            title={isVideoEnabled ? 'Disable Video' : 'Enable Video'}
          >
            {isVideoEnabled ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
          </button>

          <div className="w-px bg-slate-800 self-stretch my-1" />

          <button
            onClick={handleEnd}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-600 border border-rose-700 text-white hover:bg-rose-700 transition-all duration-200 shadow-md"
            title="End Consultation"
          >
            <PhoneOff className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}