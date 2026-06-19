import { useEffect, useState } from "react";
import {
  Heart,
  Thermometer,
  Wind,
  ShieldCheck,
} from "lucide-react";

import { Card, Badge } from "@/components/ui";

import type { Vitals } from "@/types";

interface VitalsPanelProps {
  initial: Vitals;
}

export default function VitalsPanel({
  initial,
}: VitalsPanelProps) {
  const [vitals, setVitals] =
    useState<Vitals>(initial);

  useEffect(() => {
    const interval = setInterval(() => {
      setVitals((prev) => ({
        ...prev,

        heartRate: Math.max(
          55,
          Math.min(
            120,
            Math.round(
              prev.heartRate +
                (Math.random() - 0.5) * 4
            )
          )
        ),

        spo2: Math.max(
          90,
          Math.min(
            100,
            Number(
              (
                prev.spo2 +
                (Math.random() - 0.5) * 0.6
              ).toFixed(1)
            )
          )
        ),

        temperature: Number(
          (
            prev.temperature +
            (Math.random() - 0.5) * 0.2
          ).toFixed(1)
        ),

        heartRateSTS: Math.max(
          0.5,
          Math.min(
            0.99,
            Number(
              (
                prev.heartRateSTS +
                (Math.random() - 0.5) * 0.02
              ).toFixed(2)
            )
          )
        ),

        spo2STS: Math.max(
          0.5,
          Math.min(
            0.99,
            Number(
              (
                prev.spo2STS +
                (Math.random() - 0.5) * 0.02
              ).toFixed(2)
            )
          )
        ),

        temperatureSTS: Math.max(
          0.5,
          Math.min(
            0.99,
            Number(
              (
                prev.temperatureSTS +
                (Math.random() - 0.5) * 0.02
              ).toFixed(2)
            )
          )
        ),

        timestamp:
          new Date().toISOString(),
      }));
    }, 2000);

    return () =>
      clearInterval(interval);
  }, []);

  const avgSTS =
    (
      vitals.heartRateSTS +
      vitals.spo2STS +
      vitals.temperatureSTS
    ) / 3;

  return (
    <Card className="p-4">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-semibold text-slate-900">
          IoT Vitals Monitor
        </h3>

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

        <div className="rounded-xl bg-rose-50 p-3">
          <Heart className="mb-2 h-5 w-5 text-rose-600" />

          <p className="text-xs text-slate-500">
            Heart Rate
          </p>

          <p className="text-xl font-bold text-slate-900">
            {vitals.heartRate}
          </p>

          <p className="text-xs text-slate-500">
            bpm
          </p>
        </div>

        {/* SPO2 */}

        <div className="rounded-xl bg-sky-50 p-3">
          <Wind className="mb-2 h-5 w-5 text-sky-600" />

          <p className="text-xs text-slate-500">
            SpO₂
          </p>

          <p className="text-xl font-bold text-slate-900">
            {vitals.spo2}%
          </p>
        </div>

        {/* TEMP */}

        <div className="rounded-xl bg-amber-50 p-3">
          <Thermometer className="mb-2 h-5 w-5 text-amber-600" />

          <p className="text-xs text-slate-500">
            Temperature
          </p>

          <p className="text-xl font-bold text-slate-900">
            {vitals.temperature}°F
          </p>
        </div>

        {/* TRUST */}

        <div className="rounded-xl bg-emerald-50 p-3">
          <ShieldCheck className="mb-2 h-5 w-5 text-emerald-600" />

          <p className="text-xs text-slate-500">
            Trust Score
          </p>

          <p className="text-xl font-bold text-slate-900">
            {avgSTS.toFixed(2)}
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-lg bg-slate-50 p-3">
        <p className="text-xs text-slate-500">
          Last Updated:
        </p>

        <p className="text-sm text-slate-700">
          {new Date(
            vitals.timestamp
          ).toLocaleString()}
        </p>
      </div>

      <p className="mt-3 text-xs italic text-slate-500">
        Sensor Trust Score (STS)
        indicates reliability of
        sensor signals and should
        not be interpreted as a
        medical diagnosis.
      </p>
    </Card>
  );
}