import { useEffect, useState } from "react";
import {
  Heart,
  Thermometer,
  Wind,
  ShieldCheck,
  Activity,
} from "lucide-react";

import { Card, Badge } from "@/components/ui";
import type { Vitals } from "@/types";
import { listenToVitalsFromFirebase } from "@/utils/firebase";

interface VitalsPanelProps {
  sessionId: string;
}

export default function VitalsPanel({
  sessionId,
}: VitalsPanelProps) {
  const [vitals, setVitals] = useState<Vitals | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const unsubscribe = listenToVitalsFromFirebase(sessionId, (firebaseVitals) => {
      setVitals(firebaseVitals);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [sessionId]);

  if (loading) {
    return (
      <Card className="p-6 text-center flex flex-col items-center justify-center min-h-[220px]">
        <Activity className="h-8 w-8 text-indigo-500 animate-spin mb-2" />
        <p className="text-xs text-slate-500 font-medium">Fetching vitals telemetry from Firebase...</p>
      </Card>
    );
  }

  if (!vitals || vitals.heartRate === null) {
    return (
      <Card className="p-5 border-dashed border-2 border-slate-200 bg-slate-55/40 rounded-2xl flex flex-col items-center justify-center min-h-[220px] text-center shadow-inner relative overflow-hidden">
        <div className="relative w-12 h-12 flex items-center justify-center rounded-full bg-slate-100 border border-slate-200 text-slate-400 mb-3.5 shadow-sm">
          <Heart className="h-6 w-6" />
        </div>
        <h4 className="text-sm font-extrabold text-slate-500 tracking-tight">IoT Telemetry Vitals</h4>
        <p className="text-xs text-slate-400 max-w-[240px] mt-1 leading-normal font-medium">
          No live patient telemetry received. Ensure IoT sensor stream is configured.
        </p>
      </Card>
    );
  }

  const heartRate = vitals.heartRate;
  const spo2 = vitals.spo2;
  const temperature = vitals.temperature;
  const heartRateSTS = vitals.heartRateSTS || 0;
  const spo2STS = vitals.spo2STS || 0;
  const temperatureSTS = vitals.temperatureSTS || 0;

  const avgSTS = (heartRateSTS + spo2STS + temperatureSTS) / 3;

  return (
    <Card className="p-4 bg-white border border-slate-200 shadow-sm relative overflow-hidden group">
      {/* Background Pulse Accent */}
      <div className="absolute top-0 right-0 w-24 h-24 bg-rose-500/5 rounded-full filter blur-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />

      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
          <h3 className="font-bold text-slate-900 text-sm">
            IoT Vitals (Firebase)
          </h3>
        </div>

        <Badge
          variant={
            avgSTS > 0.85
              ? "success"
              : "warning"
          }
        >
          STS{" "}
          {(
            avgSTS * 100
          ).toFixed(0)}
          %
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {/* HEART RATE */}
        <div className="rounded-xl bg-rose-50/70 border border-rose-100/50 p-3 relative overflow-hidden">
          <Heart className="mb-1.5 h-5 w-5 text-rose-600 animate-pulse" />
          <p className="text-[10px] text-slate-450 font-bold uppercase tracking-wider">
            Heart Rate
          </p>
          <p className="text-xl font-black text-slate-800 mt-0.5">
            {heartRate}
            <span className="text-[10px] font-normal text-slate-450 ml-1">bpm</span>
          </p>
        </div>

        {/* SPO2 */}
        <div className="rounded-xl bg-sky-50/70 border border-sky-100/50 p-3">
          <Wind className="mb-1.5 h-5 w-5 text-sky-650" />
          <p className="text-[10px] text-slate-450 font-bold uppercase tracking-wider">
            SpO₂
          </p>
          <p className="text-xl font-black text-slate-800 mt-0.5">
            {spo2}%
          </p>
        </div>

        {/* TEMP */}
        <div className="rounded-xl bg-amber-50/70 border border-amber-100/50 p-3">
          <Thermometer className="mb-1.5 h-5 w-5 text-amber-600" />
          <p className="text-[10px] text-slate-450 font-bold uppercase tracking-wider">
            Temperature
          </p>
          <p className="text-xl font-black text-slate-800 mt-0.5">
            {temperature}°F
          </p>
        </div>

        {/* TRUST */}
        <div className="rounded-xl bg-emerald-50/75 border border-emerald-105/50 p-3">
          <ShieldCheck className="mb-1.5 h-5 w-5 text-emerald-650" />
          <p className="text-[10px] text-slate-450 font-bold uppercase tracking-wider">
            Trust Score
          </p>
          <p className="text-xl font-black text-slate-800 mt-0.5">
            {avgSTS.toFixed(2)}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 border border-slate-105 p-3 text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
        <span>Last Updated: {vitals.timestamp ? new Date(vitals.timestamp).toLocaleTimeString() : "—"}</span>
      </div>
    </Card>
  );
}