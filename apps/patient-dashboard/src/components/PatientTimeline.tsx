import React from "react";
import {
  Clock,
  Pill,
  Stethoscope,
  Camera,
} from "lucide-react";

import { Card } from "@/components/ui";

import type {
  Consultation,
  Prescription,
} from "@/types";

interface TimelineEvent {
  id: string;
  date: string;
  type: "consultation" | "prescription" | "image";
  title: string;
  detail: React.ReactNode;
}

interface PatientTimelineProps {
  consultation?: Consultation;
  latestPrescription: Prescription | null;
}

export default function PatientTimeline({
  consultation,
  latestPrescription,
}: PatientTimelineProps) {
  const events: TimelineEvent[] = [];

  if (consultation) {
    events.push({
      id: consultation.id,
      date: consultation.date,
      type: "consultation",

      title: consultation.diagnosis
        ? `Consultation — ${consultation.diagnosis}`
        : "Consultation Started",

      detail: (
        <div className="text-sm text-slate-600">
          <p>
            Status:
            {" "}
            {consultation.status}
          </p>

          {consultation.outcome && (
            <p>
              Outcome:
              {" "}
              {consultation.outcome}
            </p>
          )}

          {consultation.doctorNotes && (
            <p>
              Notes:
              {" "}
              {consultation.doctorNotes}
            </p>
          )}
        </div>
      ),
    });
  }

  if (latestPrescription) {
    events.push({
      id: latestPrescription.id,

      date: new Date()
        .toISOString()
        .split("T")[0],

      type: "prescription",

      title: "Prescription Generated",

      detail: (
        <div className="space-y-1 text-sm text-slate-600">
          {latestPrescription.medicines.map(
            (medicine, index) => (
              <div key={index}>
                • {medicine.name}
                {" "}
                ({medicine.dose})
                {" "}
                —
                {" "}
                {medicine.frequency}
                {" "}
                for
                {" "}
                {medicine.duration}
              </div>
            )
          )}

          {latestPrescription.instructions && (
            <div className="mt-2 text-xs text-slate-500">
              {latestPrescription.instructions}
            </div>
          )}
        </div>
      ),
    });
  }

  events.push({
    id: "ai-image",

    date: new Date()
      .toISOString()
      .split("T")[0],

    type: "image",

    title: "AI Clinical Image Analysis",

    detail: (
      <p className="text-sm text-slate-600">
        Clinical lesion image captured
        and processed by AI pipeline.
      </p>
    ),
  });

  const iconMap = {
    consultation: Stethoscope,
    prescription: Pill,
    image: Camera,
  };

  return (
    <Card className="max-h-[500px] overflow-y-auto p-4">
      <h3 className="mb-4 font-semibold text-slate-900">
        Patient Timeline
      </h3>

      <div className="relative space-y-6 pl-4">
        <div className="absolute bottom-0 left-6 top-0 w-px bg-slate-200" />

        {events.map((event) => {
          const Icon = iconMap[event.type];

          return (
            <div
              key={event.id}
              className="relative flex items-start gap-4"
            >
              <div className="z-10 flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
                <Icon className="h-4 w-4" />
              </div>

              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">
                    {event.title}
                  </span>

                  <span className="flex items-center gap-1 text-xs text-slate-500">
                    <Clock className="h-3 w-3" />
                    {event.date}
                  </span>
                </div>

                <div className="mt-2">
                  {event.detail}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}