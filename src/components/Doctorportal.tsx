import { useState, useEffect } from "react";
import {
  User,
  Globe,
  Calendar,
  Stethoscope,
  X,
  VideoOff,
  Activity,
} from "lucide-react";

import { Card, Button, Badge } from "@/components/ui";

import WebRTCFeed from "./WebRTCFeed";
import AIStream from "./AIStream";
import ClinicalAssistant from "./ClinicalAssistant";
import VitalsPanel from "./VitalsPanel";
import PrescriptionPanel from "./PrescriptionPanel";
import PatientTimeline from "./PatientTimeline";

import type {
  Session,
  Prescription,
} from "@/types";

interface DoctorPortalProps {
  session: Session;
  onEndSession: () => void;
}

export default function DoctorPortal({
  session,
  onEndSession,
}: DoctorPortalProps) {
  const [latestPrescription, setLatestPrescription] =
    useState<Prescription | null>(null);

  const [webrtcEnabled, setWebrtcEnabled] = useState<boolean>(true);
  const [vitalsEnabled, setVitalsEnabled] = useState<boolean>(true);

  useEffect(() => {
    const handleStorageChange = () => {
      setWebrtcEnabled(localStorage.getItem("phmds_toggle_webrtc") !== "false");
      setVitalsEnabled(localStorage.getItem("phmds_toggle_vitals") !== "false");
    };

    handleStorageChange();
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  return (
    <div className="mx-auto max-w-7xl p-4 lg:p-6">
      {/* HEADER */}

      <Card className="mb-4 flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
            <User className="h-6 w-6" />
          </div>

          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {session.patient.name}
            </h1>

            <p className="text-sm text-slate-500">
              {session.patient.id}
              {" • "}
              {session.patient.age} yrs
              {" • "}
              {session.patient.gender}
              {" • "}
              <Globe className="inline h-3 w-3" />
              {" "}
              {session.patient.language}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div>
            <p className="text-xs text-slate-500">
              Consultation ID
            </p>

            <p className="font-mono text-sm font-semibold">
              {session.id}
            </p>
          </div>

          <Button
            variant="outline"
            onClick={onEndSession}
          >
            <X className="h-4 w-4" />
            End
          </Button>
        </div>
      </Card>

      {/* MAIN GRID */}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* LEFT */}

        <div className="space-y-4 lg:col-span-2">
          <Card className="p-4">
            <h2 className="font-semibold text-slate-900">
              Dual Stream Dashboard
            </h2>

            <p className="text-sm text-slate-500">
              Human video feed + AI clinical stream
            </p>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            {webrtcEnabled ? (
              <WebRTCFeed consultationId={session.id} onEnd={onEndSession} role="doctor" />
            ) : (
              <div className="aspect-video bg-slate-900 rounded-2xl border border-slate-800 flex flex-col items-center justify-center p-6 text-center text-slate-400 shadow-inner">
                <VideoOff className="h-12 w-12 text-slate-500 mb-4" />
                <h3 className="font-bold text-slate-300">WebRTC Disabled</h3>
                <p className="text-xs mt-1">Video calling is currently offline.</p>
              </div>
            )}

            {session.yolo && (
              <AIStream yolo={session.yolo} />
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <ClinicalAssistant
              patient={session.patient}
              intake={session.intake}
            />

            {vitalsEnabled ? (
              <VitalsPanel sessionId={session.id} />
            ) : (
              <Card className="p-6 bg-slate-100 border border-slate-200 shadow-sm text-center flex flex-col justify-center">
                <Activity className="h-8 w-8 text-slate-400 mx-auto mb-3" />
                <h3 className="font-bold text-slate-700">Vitals Monitor Offline</h3>
                <p className="text-xs text-slate-500 mt-1">IoT telemetry has been disabled.</p>
              </Card>
            )}
          </div>
        </div>

        {/* RIGHT */}

        <div className="space-y-4">
          {/* PATIENT SUMMARY */}

          <Card className="p-4">
            <h3 className="mb-3 font-semibold">
              Patient Summary
            </h3>

            <div className="space-y-2 text-sm">
              <p>
                <Calendar className="inline h-4 w-4 text-slate-400" />
                {" "}
                Duration:
                {" "}
                {session.intake.duration}
                {" "}
                {session.intake.durationUnit}
              </p>

              <p>
                <Stethoscope className="inline h-4 w-4 text-slate-400" />
                {" "}
                Body Parts:
              </p>

              <div className="flex flex-wrap gap-2">
                {session.intake.bodyParts.map(
                  (part) => (
                    <Badge
                      key={part}
                      variant="info"
                    >
                      {part}
                    </Badge>
                  )
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {session.intake.symptoms.map(
                  (symptom) => (
                    <Badge
                      key={symptom}
                      variant="outline"
                    >
                      {symptom}
                    </Badge>
                  )
                )}
              </div>
            </div>
          </Card>

          {/* PRESCRIPTION */}

          <PrescriptionPanel
            onPrescribed={
              setLatestPrescription
            }
          />

          {/* TIMELINE */}

          <PatientTimeline
            consultation={
              session.consultation
            }
            latestPrescription={
              latestPrescription
            }
          />
        </div>
      </div>
    </div>
  );
}