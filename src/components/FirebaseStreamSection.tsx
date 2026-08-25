import { useState, useEffect } from "react";
import {
  Activity,
  Radio,
  Wifi,
  Database,
  Cpu,
  Heart,
  Video,
  Scan,
  ClipboardList,
  Terminal,
  Send,
  RefreshCw,
  Sliders,
  CheckCircle2,
  AlertCircle,
  Play,
  Pause,
  Layers,
  Sparkles,
  Zap,
  Lock,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import ECGStreamView from "./ECGStreamView";
import { 
  listenToVitalsFromFirebase, 
  listenToLiveConsultations, 
  pushVitalsToFirebase,
  isRealFirebase 
} from "@/utils/firebase";
import type { Vitals } from "@/types";

interface FirebaseStreamSectionProps {
  activeConsultation?: any;
  currentDoctor?: any;
}

interface StreamPacket {
  id: string;
  streamType: "VITALS_ECG" | "AI_INFERENCE" | "WEBRTC_SIGNAL" | "CONSULTATION_QUEUE" | "OCR_SCRIPT";
  timestamp: string;
  source: string;
  payload: any;
  latencyMs: number;
}

export default function FirebaseStreamSection({
  activeConsultation,
  currentDoctor,
}: FirebaseStreamSectionProps) {
  const sessionId = activeConsultation?.consultation?.id || "DEMO-CONSULT-9912";
  
  // Stream Source Selection: 'all' | 'ecg-vitals' | 'ai-yolo' | 'webrtc' | 'triage' | 'raw-inspector'
  const [selectedStream, setSelectedStream] = useState<"all" | "ecg-vitals" | "ai-yolo" | "webrtc" | "triage" | "raw-inspector">("all");
  
  // Stream Engine Mode: 'local-sim' | 'firebase-live'
  const [streamMode, setStreamMode] = useState<"local-sim" | "firebase-live">(isRealFirebase ? "firebase-live" : "local-sim");
  
  // Live Telemetry states from stream
  const [liveVitals, setLiveVitals] = useState<Vitals>({
    heartRate: 74,
    heartRateSTS: 0.98,
    spo2: 99,
    spo2STS: 0.99,
    temperature: 98.6,
    temperatureSTS: 0.97,
    timestamp: new Date().toISOString(),
  });

  // AI Stream state
  const [liveAiDetection, setLiveAiDetection] = useState<{
    lesionClass: string;
    confidence: number;
    bbox: { x: number; y: number; w: number; h: number };
    inferenceTimeMs: number;
    model: string;
  }>({
    lesionClass: "Eczematous Plaque",
    confidence: 0.884,
    bbox: { x: 38, y: 32, w: 24, h: 20 },
    inferenceTimeMs: 18.4,
    model: "YOLOv8-Derm-Edge",
  });

  // WebRTC Signaling Stream state
  const [signalingState, setSignalingState] = useState<{
    roomStatus: "waiting" | "active" | "connected" | "ended";
    offerPresent: boolean;
    answerPresent: boolean;
    iceCandidatesCount: number;
    bitrateKbps: number;
    fps: number;
  }>({
    roomStatus: "connected",
    offerPresent: true,
    answerPresent: true,
    iceCandidatesCount: 8,
    bitrateKbps: 2450,
    fps: 30,
  });

  // Incoming Live Packets log
  const [streamPackets, setStreamPackets] = useState<StreamPacket[]>([]);
  const [autoScrollLogs, setAutoScrollLogs] = useState(true);
  const [simRateHz, setSimRateHz] = useState<number>(1);
  const [packetCount, setPacketCount] = useState<number>(0);

  // Connect to Firebase Stream Listener
  useEffect(() => {
    const unsubscribe = listenToVitalsFromFirebase(sessionId, (v) => {
      if (v) {
        setLiveVitals(v);
        const newPacket: StreamPacket = {
          id: `PKT-${Date.now().toString().slice(-5)}`,
          streamType: "VITALS_ECG",
          timestamp: new Date().toLocaleTimeString(),
          source: isRealFirebase ? "Firestore: sessions/{id}/vitals" : "Local Simulated Firestore Channel",
          payload: v,
          latencyMs: Math.floor(8 + Math.random() * 12),
        };
        setStreamPackets((prev) => [newPacket, ...prev.slice(0, 49)]);
        setPacketCount((c) => c + 1);
      }
    });

    return () => unsubscribe();
  }, [sessionId]);

  // Local Live Telemetry Generator (when operating locally before/alongside real Firebase)
  useEffect(() => {
    if (streamMode === "local-sim") {
      const interval = setInterval(() => {
        const hrFluctuation = Math.floor(Math.random() * 5) - 2;
        const newHr = Math.min(105, Math.max(60, (liveVitals.heartRate || 72) + hrFluctuation));
        const newSpo2 = Math.min(100, Math.max(95, 99 + (Math.random() > 0.8 ? -1 : 0)));
        const newTemp = +(98.6 + (Math.random() - 0.5) * 0.3).toFixed(1);

        const updated: Vitals = {
          heartRate: newHr,
          heartRateSTS: +(0.95 + Math.random() * 0.04).toFixed(2),
          spo2: newSpo2,
          spo2STS: +(0.96 + Math.random() * 0.03).toFixed(2),
          temperature: newTemp,
          temperatureSTS: +(0.95 + Math.random() * 0.04).toFixed(2),
          timestamp: new Date().toISOString(),
        };

        setLiveVitals(updated);

        // Push to local/firebase store
        pushVitalsToFirebase(sessionId, updated).catch(() => {});

        // Emit AI detection jitter
        setLiveAiDetection((prev) => ({
          ...prev,
          confidence: Math.min(0.99, Math.max(0.75, prev.confidence + (Math.random() - 0.5) * 0.02)),
          inferenceTimeMs: +(17 + Math.random() * 3).toFixed(1),
        }));

        const newPacket: StreamPacket = {
          id: `PKT-${Date.now().toString().slice(-5)}`,
          streamType: "VITALS_ECG",
          timestamp: new Date().toLocaleTimeString(),
          source: isRealFirebase ? "Firebase Cloud Stream" : "Local Telemetry Engine",
          payload: updated,
          latencyMs: isRealFirebase ? Math.floor(14 + Math.random() * 10) : Math.floor(2 + Math.random() * 4),
        };

        setStreamPackets((prev) => [newPacket, ...prev.slice(0, 49)]);
        setPacketCount((c) => c + 1);
      }, 1000 / simRateHz);

      return () => clearInterval(interval);
    }
  }, [streamMode, simRateHz, sessionId, liveVitals.heartRate]);

  return (
    <div className="h-full flex flex-col bg-slate-950 text-slate-100 overflow-y-auto p-6 space-y-6 font-sans">
      
      {/* ─── TOP SECTION HEADER & STREAM STATUS BAR ─── */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-sky-500/20">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                ECG Streaming & Real-Time Cloud Telemetry
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Centralized Hub for Live ECG Streaming, IoT Biometrics, YOLO AI Lesion Detections & WebRTC Feeds
              </p>
            </div>
          </div>
        </div>

        {/* Global Stream Status & Mode Switcher */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Mode Switcher */}
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-xl p-1 text-xs">
            <button
              onClick={() => setStreamMode("local-sim")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                streamMode === "local-sim"
                  ? "bg-emerald-600 text-white shadow"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Cpu className="w-3.5 h-3.5" /> Local Engine (Active)
            </button>
            <button
              onClick={() => setStreamMode("firebase-live")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                streamMode === "firebase-live"
                  ? "bg-sky-600 text-white shadow"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Database className="w-3.5 h-3.5" /> Firebase Live
            </button>
          </div>

          <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 px-3 py-2 rounded-xl text-xs font-mono">
            <Wifi className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
            <span className="text-slate-400">Packets:</span>
            <span className="text-emerald-400 font-bold">{packetCount}</span>
            <span className="text-slate-600">•</span>
            <span className="text-slate-400">Latency:</span>
            <span className="text-sky-400 font-bold">{streamMode === "firebase-live" ? "16ms" : "3ms"}</span>
          </div>
        </div>
      </div>

      {/* ─── STREAM NAVIGATION TABS ─── */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800/80 pb-3">
        {[
          { id: "all", label: "All Streams Overview", icon: <Layers className="w-3.5 h-3.5" /> },
          { id: "ecg-vitals", label: "ECG Streaming", icon: <Heart className="w-3.5 h-3.5 text-rose-400" /> },
          { id: "ai-yolo", label: "YOLOv8 AI Inference Stream", icon: <Sparkles className="w-3.5 h-3.5 text-emerald-400" /> },
          { id: "webrtc", label: "WebRTC Tele-Feed & Signaling", icon: <Video className="w-3.5 h-3.5 text-sky-400" /> },
          { id: "raw-inspector", label: "Raw Packet Inspector", icon: <Terminal className="w-3.5 h-3.5 text-amber-400" /> },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSelectedStream(tab.id as any)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
              selectedStream === tab.id
                ? "bg-slate-800 text-white border border-slate-700 shadow-md"
                : "bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800/60"
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* PRIMARY STREAM VIEW 1: ECG BASICS & REAL-TIME IOT TELEMETRY     */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {(selectedStream === "all" || selectedStream === "ecg-vitals") && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Heart className="w-4 h-4 text-rose-500" />
              Stream Channel A: High-Precision ECG & IoT Biometrics Telemetry
            </h3>
            <span className="text-xs font-mono text-slate-500">
              Source: <strong className="text-teal-400">sessions/{sessionId}/vitals</strong>
            </span>
          </div>

          {/* Full ECG Basics & Real-Time Waveform Component */}
          <ECGStreamView
            heartRate={liveVitals.heartRate || 74}
            isFirebaseStream={streamMode === "firebase-live"}
            sessionId={sessionId}
          />
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* PRIMARY STREAM VIEW 2: REAL-TIME YOLO AI LESION DETECTION       */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {(selectedStream === "all" || selectedStream === "ai-yolo") && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              Stream Channel B: Edge AI YOLOv8 Continuous Lesion Inference
            </h3>
            <span className="text-xs font-mono text-slate-500">
              Protocol: <strong className="text-emerald-400">WebSocket / Firestore Sync (30 FPS)</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Visual AI Lesion Canvas */}
            <div className="md:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-4 relative overflow-hidden flex items-center justify-center min-h-[260px]">
              {/* Simulated Dermatoscope Skin Lesion Frame */}
              <div className="relative w-full h-56 rounded-xl bg-gradient-to-br from-amber-950/30 via-slate-900 to-slate-950 border border-slate-800 flex items-center justify-center overflow-hidden">
                <div className="w-44 h-36 rounded-full bg-gradient-to-tr from-rose-900/40 via-amber-800/30 to-rose-700/20 blur-sm" />

                {/* Dynamic AI Bounding Box Stream */}
                <div
                  className="absolute border-2 border-emerald-400 rounded-lg shadow-[0_0_15px_rgba(16,185,129,0.3)] transition-all duration-300 pointer-events-none"
                  style={{
                    left: `${liveAiDetection.bbox.x}%`,
                    top: `${liveAiDetection.bbox.y}%`,
                    width: `${liveAiDetection.bbox.w}%`,
                    height: `${liveAiDetection.bbox.h}%`,
                  }}
                >
                  <div className="absolute -top-6 left-0 bg-emerald-500 text-slate-950 px-2 py-0.5 rounded font-mono font-bold text-[10px] flex items-center gap-1 shadow">
                    <span>{liveAiDetection.lesionClass}</span>
                    <span className="bg-slate-950 text-emerald-300 px-1 rounded text-[9px]">
                      {(liveAiDetection.confidence * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>

                {/* Live stream tag */}
                <div className="absolute bottom-2.5 left-3 text-[10px] font-mono text-slate-400 bg-slate-950/80 px-2 py-1 rounded border border-slate-800 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Stream ID: STR-AI-9844</span>
                  <span>•</span>
                  <span>{liveAiDetection.inferenceTimeMs} ms</span>
                </div>
              </div>
            </div>

            {/* AI Stream Metadata & Classification Probabilities */}
            <div className="md:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-bold text-slate-200">Real-Time Classification Matrix</span>
                  <Badge variant="outline" className="text-[9px] font-mono text-emerald-400 border-emerald-500/30 bg-emerald-500/10">
                    {liveAiDetection.model}
                  </Badge>
                </div>

                <div className="space-y-2 text-xs">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-200 font-semibold">{liveAiDetection.lesionClass}</span>
                      <span className="text-emerald-400 font-bold font-mono">{(liveAiDetection.confidence * 100).toFixed(1)}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full transition-all duration-300" style={{ width: `${liveAiDetection.confidence * 100}%` }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-400">Contact Dermatitis</span>
                      <span className="text-slate-400 font-mono">8.4%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-slate-600 rounded-full" style={{ width: "8.4%" }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-400">Plaque Psoriasis</span>
                      <span className="text-slate-400 font-mono">3.2%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-slate-600 rounded-full" style={{ width: "3.2%" }} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 grid grid-cols-2 gap-2 text-[11px] font-mono">
                <div className="p-2 rounded bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block text-[9px]">INFERENCE TIME</span>
                  <span className="text-teal-300 font-bold">{liveAiDetection.inferenceTimeMs} ms</span>
                </div>
                <div className="p-2 rounded bg-slate-950 border border-slate-800">
                  <span className="text-slate-500 block text-[9px]">ENCRYPTED STREAM</span>
                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                    <Lock className="w-3 h-3" /> AES-256
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* PRIMARY STREAM VIEW 3: WEBRTC SIGNALING & TELE-FEED             */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {(selectedStream === "all" || selectedStream === "webrtc") && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Video className="w-4 h-4 text-sky-400" />
              Stream Channel C: WebRTC Audio/Video Signaling Stream
            </h3>
            <span className="text-xs font-mono text-slate-500">
              Firestore Doc: <strong className="text-sky-400">consultations/{sessionId}/signaling/*</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Session State</span>
              <span className="text-sm font-bold text-emerald-400 font-mono mt-1 block flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                {signalingState.roomStatus.toUpperCase()}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">SDP Handshake</span>
              <span className="text-xs font-bold text-slate-200 font-mono mt-1 block">
                Offer: <span className="text-emerald-400">SYNCED</span> • Answer: <span className="text-emerald-400">SYNCED</span>
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">ICE Candidates</span>
              <span className="text-sm font-bold text-teal-300 font-mono mt-1 block">
                {signalingState.iceCandidatesCount} Active Pairs
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Bitrate & Codec</span>
              <span className="text-xs font-bold text-sky-400 font-mono mt-1 block">
                {signalingState.bitrateKbps} Kbps (VP8 / Opus)
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* PRIMARY STREAM VIEW 4: RAW PACKET INSPECTOR & CONSOLE           */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {(selectedStream === "all" || selectedStream === "raw-inspector") && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
              <Terminal className="w-4 h-4 text-amber-400" />
              Live Stream Packet Inspector (Real-Time Firestore onSnapshot Stream)
            </h3>
            <span className="text-xs font-mono text-slate-500">
              Auto-Buffer: <strong className="text-emerald-400">50 Packets</strong>
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800/90 font-mono text-xs max-h-72 overflow-y-auto space-y-2">
            {streamPackets.length === 0 ? (
              <div className="text-center py-6 text-slate-600">
                Waiting for incoming stream packets from Firebase or Local Emitter...
              </div>
            ) : (
              streamPackets.map((pkt) => (
                <div key={pkt.id} className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800/80 flex items-start justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-sky-500/20 text-sky-300 font-bold">
                        {pkt.streamType}
                      </span>
                      <span className="text-slate-400 text-[11px]">{pkt.timestamp}</span>
                      <span className="text-slate-600">•</span>
                      <span className="text-slate-500 text-[10px]">{pkt.source}</span>
                    </div>
                    <pre className="text-[11px] text-emerald-300 overflow-x-auto mt-1">
                      {JSON.stringify(pkt.payload)}
                    </pre>
                  </div>

                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-400 shrink-0">
                    {pkt.latencyMs} ms
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

    </div>
  );
}
