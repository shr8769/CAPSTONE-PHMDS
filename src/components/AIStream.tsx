import { useEffect, useState } from "react";
import { Activity } from "lucide-react";
import { Card } from "@/components/ui";
import type { YoloResult } from "@/types";

interface Props {
  yolo: YoloResult;
}

export default function AIStream({ yolo }: Props) {
  const [detections, setDetections] = useState(yolo.detections);

  useEffect(() => {
    const timer = setInterval(() => {
      setDetections((prev) =>
        prev.map((d) => ({
          ...d,
          confidence: Math.min(
            0.99,
            Math.max(
              0.5,
              d.confidence + (Math.random() - 0.5) * 0.03
            )
          ),
        }))
      );
    }, 1500);

    return () => clearInterval(timer);
  }, []);

  const top = detections[0];

  return (
    <Card className="relative overflow-hidden bg-slate-900 aspect-video">
      <img
        src="https://images.unsplash.com/photo-1584515933487-779824d29309?w=1200"
        alt="AI Clinical"
        className="h-full w-full object-cover opacity-90"
      />

      <div
        className="absolute border-2 border-emerald-400"
        style={{
          left: `${yolo.boundingBox.x}%`,
          top: `${yolo.boundingBox.y}%`,
          width: `${yolo.boundingBox.width}%`,
          height: `${yolo.boundingBox.height}%`,
        }}
      >
        <span className="absolute -top-6 left-0 rounded bg-emerald-500 px-2 py-1 text-xs text-white">
          Lesion {(top?.confidence * 100).toFixed(1)}%
        </span>
      </div>

      <div className="absolute left-3 top-3 flex items-center gap-2 rounded bg-black/70 px-3 py-1 text-xs text-white">
        <Activity className="h-4 w-4 text-emerald-400" />
        AI Detection Stream
      </div>

      <div className="absolute bottom-0 left-0 right-0 bg-black/70 p-4">
        <p className="mb-2 text-xs text-slate-300">
          AI Evidence (Not Diagnosis)
        </p>

        {detections.map((d) => (
          <div key={d.label} className="mb-2">
            <div className="flex justify-between text-xs text-white">
              <span>{d.label}</span>
              <span>{(d.confidence * 100).toFixed(1)}%</span>
            </div>

            <div className="h-2 rounded bg-white/20">
              <div
                className="h-2 rounded bg-emerald-400"
                style={{
                  width: `${d.confidence * 100}%`,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}