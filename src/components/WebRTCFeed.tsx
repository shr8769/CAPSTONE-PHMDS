import { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  User,
  Stethoscope,
  Activity,
} from "lucide-react";

import { Card } from "@/components/ui";

interface WebRTCFeedProps {
  onEnd?: () => void;
  role?: "patient" | "doctor";
}

export default function WebRTCFeed({
  onEnd,
  role = "patient",
}: WebRTCFeedProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState("");
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [isSimulated, setIsSimulated] = useState(false);
  const [latency, setLatency] = useState(85);
  const [packetLoss, setPacketLoss] = useState(0.2);

  // Synchronize simulated WebRTC channel parameters with Admin Panel overrides
  useEffect(() => {
    const handleStorageChange = () => {
      const saved = localStorage.getItem("phmds_network_telemetry");
      if (saved) {
        try {
          const net = JSON.parse(saved);
          if (net.latency !== undefined) setLatency(net.latency);
          if (net.packetLoss !== undefined) setPacketLoss(net.packetLoss);
          if (net.patientVideo !== undefined) setVideoEnabled(net.patientVideo);
          if (net.patientAudio !== undefined) setAudioEnabled(net.patientAudio);
        } catch (e) {}
      }
    };
    handleStorageChange();
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  // Attempt to load the real camera stream
  useEffect(() => {
    let mounted = true;
    let localStream: MediaStream | null = null;

    navigator.mediaDevices
      .getUserMedia({
        video: true,
        audio: true,
      })
      .then((mediaStream) => {
        if (!mounted) {
          mediaStream.getTracks().forEach((track) => track.stop());
          return;
        }
        localStream = mediaStream;
        setStream(mediaStream);
      })
      .catch((err) => {
        console.warn("Camera access denied or unavailable, falling back to simulated stream:", err);
        setError(err?.message || "Unable to access camera");
        setIsSimulated(true); // Fallback to high-quality simulation
      });

    return () => {
      mounted = false;
      if (localStream) {
        localStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  // Update srcObject on the video element safely when stream changes or mounts
  useEffect(() => {
    if (videoRef.current) {
      if (stream && videoEnabled) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch((err) => {
          console.error("Error playing video:", err);
        });
      } else {
        videoRef.current.srcObject = null;
      }
    }
  }, [stream, videoEnabled]);

  // Audio track state sync
  useEffect(() => {
    if (stream) {
      stream.getAudioTracks().forEach((track) => {
        track.enabled = audioEnabled;
      });
    }
  }, [audioEnabled, stream]);

  // Video track state sync
  useEffect(() => {
    if (stream) {
      stream.getVideoTracks().forEach((track) => {
        track.enabled = videoEnabled;
      });
    }
  }, [videoEnabled, stream]);

  const endCall = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    setStream(null);
    onEnd?.();
  };

  return (
    <Card className="relative flex aspect-video items-center justify-center overflow-hidden bg-slate-950 border border-slate-800 shadow-xl rounded-2xl group">
      {/* Real Video Element (rendered unconditionally to prevent ref race condition) */}
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className={`h-full w-full object-cover transition-opacity duration-500 ${
          stream && videoEnabled ? "opacity-100 block" : "opacity-0 hidden"
        }`}
      />

      {/* Simulated Patient Video Feed Fallback (when webcam is disabled, blocked, or missing) */}
      {(!stream || !videoEnabled) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-slate-900 to-slate-950 text-slate-300 select-none">
          {isSimulated && videoEnabled ? (
            // Rich animated patient consulting silhouette representation
            <div className="relative flex flex-col items-center justify-center w-full h-full p-6 text-center">
              {/* Dynamic pulse rings behind the avatar */}
              <div className="absolute w-36 h-36 rounded-full bg-indigo-500/10 animate-ping duration-3000" />
              <div className="absolute w-28 h-28 rounded-full bg-emerald-500/5 animate-pulse duration-2000" />
              
              <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-slate-800 border-2 border-indigo-500 text-white shadow-2xl mb-4 transition-transform group-hover:scale-105 duration-300">
                {role === "patient" ? (
                  <Stethoscope className="h-12 w-12 text-indigo-400" />
                ) : (
                  <User className="h-12 w-12 text-indigo-400" />
                )}
                <span className="absolute bottom-1 right-1 flex h-4 w-4">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500"></span>
                </span>
              </div>

              <div className="z-10">
                <h3 className="font-semibold text-slate-200 text-base">
                  {role === "patient" ? "Dr. Sarah Chen (Dermatologist)" : "Ramesh Kumar (Patient)"}
                </h3>
                <p className="text-xs text-indigo-400 font-medium tracking-wide mt-0.5">SIMULATED HD SATELLITE LINK</p>
                <p className="text-[11px] text-slate-500 mt-2 max-w-[250px] mx-auto bg-slate-900/80 px-3 py-1 rounded-full border border-slate-800">
                  {audioEnabled ? "🎙️ Audio Connected" : "🔇 Audio Muted"} • 1080p @ 30fps
                </p>
              </div>

              {/* Simulated Audio Waveform Visualizer */}
              <div className="absolute bottom-16 flex items-center justify-center gap-1.5 h-6">
                {[...Array(8)].map((_, i) => (
                  <div
                    key={i}
                    className="w-1 bg-gradient-to-t from-indigo-500 to-emerald-400 rounded-full animate-pulse"
                    style={{
                      height: `${Math.floor(Math.random() * 16) + 6}px`,
                      animationDelay: `${i * 0.15}s`,
                      animationDuration: `${Math.floor(Math.random() * 600) + 400}ms`
                    }}
                  />
                ))}
              </div>
            </div>
          ) : (
            // Camera Disabled UI
            <div className="flex flex-col items-center gap-3">
              <div className="p-4 rounded-full bg-slate-900/80 border border-slate-800 text-slate-500">
                <VideoOff className="h-10 w-10 text-rose-500" />
              </div>
              <p className="text-sm font-medium text-slate-400">
                {error ? "Camera Unavailable" : "Camera Disabled"}
              </p>
              <p className="text-xs text-slate-600 max-w-[200px] text-center leading-relaxed">
                {error ? `${error}. Falling back to system simulation.` : "Click the video button below to enable camera feed."}
              </p>
            </div>
          )}
        </div>
      )}

      {/* TOP LABEL CONTAINER */}
      <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-slate-950/80 border border-slate-800/80 px-3.5 py-1.5 text-xs text-white backdrop-blur shadow-lg">
        <Activity className={`h-3 w-3 ${isSimulated ? "text-emerald-400 animate-pulse" : "text-indigo-400"}`} />
        <span className="font-medium tracking-wide">
          {isSimulated ? "Simulated Video Feed" : "Live Video Consultation"}
        </span>
      </div>

      {/* CALL STATUS FLOATING BADGE */}
      {videoEnabled && (
        <div className="absolute right-4 top-4 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 text-[10px] font-semibold text-emerald-400 tracking-wider uppercase animate-pulse">
          Connected
        </div>
      )}

      {/* NETWORK QUALITY BADGE */}
      {(latency > 120 || packetLoss > 1) && (
        <div className="absolute right-4 bottom-18 rounded-lg bg-red-950/70 border border-red-900/50 px-2.5 py-1 text-[9px] font-bold text-red-450 backdrop-blur-md shadow-md">
          ⚠️ Latency: {latency}ms | Loss: {packetLoss}%
        </div>
      )}

      {/* CONTROLS BAR */}
      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-3.5 rounded-full bg-slate-950/80 border border-slate-800 px-4 py-2.5 backdrop-blur-md shadow-2xl transition-all duration-300 opacity-90 group-hover:opacity-100 group-hover:-translate-y-0.5">
        <button
          onClick={() => setAudioEnabled((prev) => !prev)}
          className={`flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-300 shadow-sm ${
            audioEnabled
              ? "bg-slate-800 border-slate-700 text-white hover:bg-slate-700"
              : "bg-rose-500/20 border-rose-500/30 text-rose-400 hover:bg-rose-500/30"
          }`}
          title={audioEnabled ? "Mute Microphone" : "Unmute Microphone"}
        >
          {audioEnabled ? (
            <Mic className="h-4.5 w-4.5" />
          ) : (
            <MicOff className="h-4.5 w-4.5 text-rose-400" />
          )}
        </button>

        <button
          onClick={() => setVideoEnabled((prev) => !prev)}
          className={`flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-300 shadow-sm ${
            videoEnabled
              ? "bg-slate-800 border-slate-700 text-white hover:bg-slate-700"
              : "bg-rose-500/20 border-rose-500/30 text-rose-400 hover:bg-rose-500/30"
          }`}
          title={videoEnabled ? "Disable Video" : "Enable Video"}
        >
          {videoEnabled ? (
            <Video className="h-4.5 w-4.5" />
          ) : (
            <VideoOff className="h-4.5 w-4.5 text-rose-400" />
          )}
        </button>

        <div className="w-[1px] bg-slate-800 self-stretch my-1" />

        <button
          onClick={endCall}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-600 border border-rose-700 text-white hover:bg-rose-700 transition-all duration-300 hover:rotate-135 shadow-md shadow-rose-900/20"
          title="End Consultation"
        >
          <PhoneOff className="h-4.5 w-4.5" />
        </button>
      </div>
    </Card>
  );
}