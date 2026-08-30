import { useEffect, useState } from "react";
import { User, Stethoscope, Activity, PhoneOff } from "lucide-react";
import { Card } from "@/components/ui";
import { db } from "@/utils/firebase";
import { onSnapshot, doc } from "firebase/firestore";

interface WebRTCFeedProps {
  onEnd?: () => void;
  role?: "patient" | "doctor";
  sessionId?: string;
  doctorJoined?: boolean;
}

export default function WebRTCFeed({ onEnd, role = "patient", sessionId, doctorJoined }: WebRTCFeedProps) {
  const [relayFrame, setRelayFrame] = useState<string | null>(null);
  const [isFailed, setIsFailed] = useState(false);

  // ── Firebase Relay: always-on video stream via Firestore ──
  useEffect(() => {
    if (!sessionId) return;
    console.log(`[Firebase Relay] Subscribing to live_stream/${sessionId}`);
    const unsubRelay = onSnapshot(doc(db, 'live_stream', sessionId), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data?.frame) setRelayFrame(data.frame);
      }
    }, (error) => {
      console.error("[Firebase Relay] Error:", error);
      setIsFailed(true);
    });
    return () => unsubRelay();
  }, [sessionId]);

  const endCall = () => {
    setRelayFrame(null);
    onEnd?.();
  };

  const isLive = !!relayFrame;

  return (
    <Card className="relative flex w-full h-full aspect-video items-center justify-center overflow-hidden bg-slate-950 border border-slate-800 shadow-xl rounded-2xl group">
      
      {/* Firebase Relay Video Stream */}
      {relayFrame && (
        <img
          src={`data:image/jpeg;base64,${relayFrame}`}
          className="absolute inset-0 h-full w-full object-cover transition-opacity duration-300"
          alt="Live Camera Feed (Firebase Relay)"
        />
      )}

      {!relayFrame && !isFailed && (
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
                Waiting for Video Stream...
              </h3>
              <p className="text-xs text-indigo-400 font-medium tracking-wide mt-0.5">
                Connecting to Firebase Relay...
              </p>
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
              <h3 className="font-semibold text-slate-200">Stream Disconnected</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">Could not reach Firebase stream</p>
            </div>
          </div>
        </div>
      )}

      {isLive && (
        <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-emerald-950/80 border border-emerald-800/80 px-3 py-1.5 text-xs text-emerald-400 backdrop-blur shadow-lg">
          <Activity className="h-3 w-3 animate-pulse" />
          <span className="font-medium tracking-wide">Live</span>
        </div>
      )}

      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-3.5 rounded-full bg-slate-950/80 border border-slate-800 px-4 py-2.5 backdrop-blur-md shadow-2xl transition-all duration-300 opacity-90 group-hover:opacity-100">
        <button onClick={endCall}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-lg transition-transform hover:scale-105 active:scale-95">
          <PhoneOff className="h-4 w-4" />
        </button>
      </div>
    </Card>
  );
}
