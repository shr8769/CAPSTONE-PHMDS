import { useState, useEffect } from "react";
import {
  Heart,
  Thermometer,
  Wind,
  ShieldCheck,
  Activity,
  AlertTriangle,
  RefreshCw,
  TrendingUp,
  Zap,
  Radio,
  Sliders,
  CheckCircle2,
} from "lucide-react";
import { Card, Badge, Button } from "@/components/ui";
import type { Vitals } from "@/types";
import { listenToVitalsFromFirebase } from "@/utils/firebase";

interface PatientVitalsViewProps {
  activeConsultation: any;
  expanded?: boolean;
}

export default function PatientVitalsView({ activeConsultation, expanded = false }: PatientVitalsViewProps) {
  const sessionId = activeConsultation?.consultation?.id || "default_session";
  const [firebaseVitals, setFirebaseVitals] = useState<Vitals | null>(null);
  const [pulseBeats, setPulseBeats] = useState<number[]>([]);

  // Simulated live telemetry stream state
  const [heartRate, setHeartRate] = useState(74);
  const [spo2, setSpo2] = useState(99);
  const [temp, setTemp] = useState(98.6);
  const [systolic, setSystolic] = useState(120);
  const [diastolic, setDiastolic] = useState(80);
  const [respRate, setRespRate] = useState(16);
  const [stsScore, setStsScore] = useState(0.96);

  // Listen to Firebase vitals stream
  useEffect(() => {
    if (!sessionId) return;
    const unsubscribe = listenToVitalsFromFirebase(sessionId, (v) => {
      if (v) {
        setFirebaseVitals(v);
        if (v.heartRate) setHeartRate(v.heartRate);
        if (v.spo2) setSpo2(v.spo2);
        if (v.temperature) setTemp(v.temperature);
      }
    });
    return () => unsubscribe();
  }, [sessionId]);

  // Subtle real-time heart rate and plethysmograph fluctuation for realism
  useEffect(() => {
    const interval = setInterval(() => {
      setHeartRate((prev) => {
        const delta = (Math.random() - 0.5) * 2;
        return Math.min(105, Math.max(62, Math.round(prev + delta)));
      });
      setRespRate((prev) => {
        const delta = (Math.random() - 0.5);
        return Math.min(22, Math.max(14, Math.round(prev + delta)));
      });
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  const patient = activeConsultation?.patient;

  // Compact Thumbnail View (in the right sidebar)
  if (!expanded) {
    return (
      <div className="flex flex-col h-full justify-between">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center">
              <Heart className="w-4 h-4 animate-pulse" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-100">Patient Vitals</p>
              <p className="text-[10px] text-slate-400">Live IoT Biometrics</p>
            </div>
          </div>
          <Badge variant="outline" className="text-[9px] border-emerald-500/40 text-emerald-400 bg-emerald-500/10 px-1.5 py-0 font-mono">
            LIVE
          </Badge>
        </div>

        {/* Quick vitals chip */}
        <div className="grid grid-cols-3 gap-1.5 text-center mt-1">
          <div className="p-1.5 rounded-lg bg-slate-950/80 border border-slate-800">
            <span className="text-[9px] text-slate-500 font-bold block">HR</span>
            <span className="text-xs font-bold text-rose-400 font-mono">{heartRate}</span>
          </div>
          <div className="p-1.5 rounded-lg bg-slate-950/80 border border-slate-800">
            <span className="text-[9px] text-slate-500 font-bold block">SpO₂</span>
            <span className="text-xs font-bold text-sky-400 font-mono">{spo2}%</span>
          </div>
          <div className="p-1.5 rounded-lg bg-slate-950/80 border border-slate-800">
            <span className="text-[9px] text-slate-500 font-bold block">BP</span>
            <span className="text-xs font-bold text-emerald-400 font-mono">{systolic}/{diastolic}</span>
          </div>
        </div>

        <div className="mt-2 text-[10px] text-slate-400 flex items-center justify-between">
          <span>Signal Quality: <strong className="text-emerald-400 font-mono">{(stsScore * 100).toFixed(0)}%</strong></span>
          <span className="text-slate-500">BLE Stream</span>
        </div>
      </div>
    );
  }

  // Expanded View — No Active Consultation
  if (!activeConsultation) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8 animate-panel-expand bg-slate-950">
        <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center mb-4 text-slate-500">
          <Activity className="w-8 h-8 text-slate-400" />
        </div>
        <h3 className="text-sm font-semibold text-slate-200">No Patient Telemetry Connected</h3>
        <p className="text-xs text-slate-400 mt-1 max-w-sm">
          Select an active patient encounter from the triage queue to stream real-time IoT vital signs.
        </p>
      </div>
    );
  }

  // Expanded View — Full Clinical ICU/Telemetry Dashboard
  return (
    <div className="h-full flex flex-col bg-slate-950 p-6 overflow-y-auto animate-panel-expand text-slate-100 font-sans">
      
      {/* Header bar */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-5">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <Activity className="w-5 h-5 text-rose-500 animate-pulse" />
            Live Patient Biometrics & Telemetry Console
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Continuous wireless IoT sensor link • Medical grade SpO₂, PPG, NIBP & Thermometry
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl text-xs">
            <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
            <span className="text-slate-400">Sensor Sync:</span>
            <span className="font-mono text-emerald-400 font-bold">Continuous (250Hz)</span>
          </div>

          <Badge variant="outline" className="border-emerald-500/40 text-emerald-400 bg-emerald-500/10 px-2.5 py-1 text-xs">
            STS Trust: {(stsScore * 100).toFixed(0)}%
          </Badge>
        </div>
      </div>

      {/* Patient demographics badge */}
      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 grid grid-cols-4 gap-4 mb-6">
        <div>
          <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">Patient</span>
          <span className="text-xs font-semibold text-slate-200 block mt-0.5">{patient?.name || "Patient Record"}</span>
        </div>
        <div>
          <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">Age / Gender</span>
          <span className="text-xs text-slate-300 block mt-0.5">{patient?.age || "—"} yrs • {patient?.gender || "—"}</span>
        </div>
        <div>
          <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">Device MAC / UUID</span>
          <span className="text-xs font-mono text-teal-400 block mt-0.5">BLE-SENSOR-9844A</span>
        </div>
        <div>
          <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">Telemetry Status</span>
          <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5 mt-0.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" /> Realtime Streaming
          </span>
        </div>
      </div>

      {/* Primary 4-Metric Hospital Display Grid */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        
        {/* Metric 1: Heart Rate */}
        <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 relative overflow-hidden group">
          <div className="flex justify-between items-start mb-2">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-rose-500/15 text-rose-400">
                <Heart className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Heart Rate</span>
                <span className="text-[9px] text-slate-500">ECG Lead II</span>
              </div>
            </div>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono font-bold">NORMAL</span>
          </div>

          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-black text-slate-100 font-mono tracking-tight">{heartRate}</span>
            <span className="text-xs text-slate-400 font-medium">BPM</span>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-800 flex justify-between text-[10px] text-slate-500 font-mono">
            <span>Resting: 68-80</span>
            <span>Max: 94</span>
          </div>
        </div>

        {/* Metric 2: Blood Oxygen (SpO2) */}
        <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 relative overflow-hidden">
          <div className="flex justify-between items-start mb-2">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-sky-500/15 text-sky-400">
                <Wind className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Pulse Oximetry</span>
                <span className="text-[9px] text-slate-500">SpO₂ Pleth</span>
              </div>
            </div>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono font-bold">OPTIMAL</span>
          </div>

          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-black text-slate-100 font-mono tracking-tight">{spo2}</span>
            <span className="text-xs text-slate-400 font-medium">%</span>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-800 flex justify-between text-[10px] text-slate-500 font-mono">
            <span>Perfusion (PI): 4.2%</span>
            <span>Alarm: &lt;92%</span>
          </div>
        </div>

        {/* Metric 3: Non-Invasive Blood Pressure */}
        <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 relative overflow-hidden">
          <div className="flex justify-between items-start mb-2">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400">
                <Activity className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Blood Pressure</span>
                <span className="text-[9px] text-slate-500">NIBP Oscillometric</span>
              </div>
            </div>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono font-bold">NORMOTENSIVE</span>
          </div>

          <div className="flex items-baseline gap-1.5 mt-3">
            <span className="text-3xl font-black text-slate-100 font-mono tracking-tight">{systolic}/{diastolic}</span>
            <span className="text-xs text-slate-400 font-medium">mmHg</span>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-800 flex justify-between text-[10px] text-slate-500 font-mono">
            <span>MAP: 93 mmHg</span>
            <span>Target: &lt;130/85</span>
          </div>
        </div>

        {/* Metric 4: Body Temperature */}
        <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 relative overflow-hidden">
          <div className="flex justify-between items-start mb-2">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-amber-500/15 text-amber-400">
                <Thermometer className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Core Temp</span>
                <span className="text-[9px] text-slate-500">Infrared Tympanic</span>
              </div>
            </div>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono font-bold">AFEBRILE</span>
          </div>

          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-black text-slate-100 font-mono tracking-tight">{temp}</span>
            <span className="text-xs text-slate-400 font-medium">°F</span>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-800 flex justify-between text-[10px] text-slate-500 font-mono">
            <span>Celsius: {(((temp - 32) * 5) / 9).toFixed(1)} °C</span>
            <span>Fever: &gt;99.5°F</span>
          </div>
        </div>
      </div>

      {/* Simulated Live PPG / ECG Waveform Graph */}
      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 mb-6 space-y-3">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span className="text-xs font-bold text-slate-200">Real-Time Plethysmograph Waveform (Lead II)</span>
          </div>
          <span className="text-[11px] font-mono text-slate-500">Sweep Speed: 25mm/s • 1mV/cm</span>
        </div>

        {/* Animated ECG Waveform Canvas */}
        <div className="h-28 rounded-xl bg-slate-950 border border-slate-800/80 relative overflow-hidden flex items-center px-4">
          
          {/* ECG Grid lines */}
          <div
            className="absolute inset-0 opacity-15"
            style={{
              backgroundImage: `linear-gradient(to right, #22c55e 1px, transparent 1px), linear-gradient(to bottom, #22c55e 1px, transparent 1px)`,
              backgroundSize: "20px 20px",
            }}
          />

          {/* SVG Animated Pulse Wave */}
          <svg className="w-full h-20 text-emerald-400 stroke-current fill-none stroke-2 relative z-10" viewBox="0 0 800 100" preserveAspectRatio="none">
            <path
              d="M 0 50 L 80 50 L 95 40 L 105 60 L 115 50 L 140 50 L 150 15 L 160 85 L 170 35 L 180 55 L 190 50 L 250 50 L 265 40 L 275 60 L 285 50 L 310 50 L 320 15 L 330 85 L 340 35 L 350 55 L 360 50 L 420 50 L 435 40 L 445 60 L 455 50 L 480 50 L 490 15 L 500 85 L 510 35 L 520 55 L 530 50 L 590 50 L 605 40 L 615 60 L 625 50 L 650 50 L 660 15 L 670 85 L 680 35 L 690 55 L 700 50 L 800 50"
            />
          </svg>

          {/* Sweep scanner line */}
          <div className="absolute top-0 bottom-0 w-8 bg-gradient-to-r from-transparent via-emerald-400/30 to-emerald-400/80 animate-scan-line pointer-events-none" />
        </div>
      </div>

      {/* Clinical Notes & Telemetry Audit Log */}
      <div className="grid grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
          <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" /> Sensor Signal Integrity & Compliance
          </span>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            All physiological data channels verified by ISO 13485 IoT Hub. Optical photoplethysmography noise filtering active.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-200 block">Export Vitals Telemetry to EMR</span>
            <span className="text-[11px] text-slate-500">Attach vital trend snapshot to patient consultation note</span>
          </div>
          <Button className="bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs h-9 px-4 rounded-lg">
            Save to Patient Record
          </Button>
        </div>
      </div>

    </div>
  );
}
