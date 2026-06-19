import { useState } from "react";
import { Stethoscope, Users, ArrowRightLeft } from "lucide-react";

import PatientPortal from "@/components/PatientPortal";
import DoctorPortal from "@/components/DoctorPortal";

import { Card, Button } from "@/components/ui";

import type { Session } from "@/types";

type Role = "none" | "patient" | "doctor";

export default function App() {
  const [role, setRole] = useState<Role>("none");
  const [session, setSession] = useState<Session | null>(null);

  const handleSessionCreated = (newSession: Session) => {
    setSession(newSession);
  };

  const handleEndSession = () => {
    setSession(null);
    setRole("patient");
  };

  if (role === "none") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-white to-indigo-50 p-6">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg">
            <Stethoscope className="h-8 w-8" />
          </div>

          <h1 className="text-4xl font-bold text-slate-900">
            PHMDS
          </h1>

          <p className="mt-2 text-slate-500">
            Rural Dermatology Tele-Clinic Operating System
          </p>
        </div>

        <Card className="w-full max-w-xl p-8">
          <h2 className="mb-6 text-center text-xl font-semibold">
            Choose Your Role
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <button
              onClick={() => setRole("patient")}
              className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-8 transition hover:border-indigo-400 hover:bg-indigo-50"
            >
              <Users className="h-10 w-10 text-indigo-600" />

              <span className="text-lg font-semibold">
                Patient
              </span>

              <span className="text-center text-xs text-slate-500">
                Registration, Intake & Doctor Matching
              </span>
            </button>

            <button
              onClick={() => setRole("doctor")}
              className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white p-8 transition hover:border-emerald-400 hover:bg-emerald-50"
            >
              <Stethoscope className="h-10 w-10 text-emerald-600" />

              <span className="text-lg font-semibold">
                Doctor
              </span>

              <span className="text-center text-xs text-slate-500">
                Consultation Dashboard
              </span>
            </button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Stethoscope className="h-4 w-4" />
            </div>

            <span className="font-bold text-slate-900">
              PHMDS
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-500 md:block">
              Current Role
            </span>

            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase">
              {role}
            </span>

            <Button
              variant="outline"
              onClick={() => setRole("none")}
            >
              <ArrowRightLeft className="h-4 w-4" />
              Switch
            </Button>
          </div>
        </div>
      </header>

      {/* PATIENT SIDE */}

      {role === "patient" && (
        <PatientPortal
          onSessionCreated={handleSessionCreated}
          onSwitchToDoctor={() => setRole("doctor")}
        />
      )}

      {/* DOCTOR SIDE */}

      {role === "doctor" &&
        (session ? (
          <DoctorPortal
            session={session}
            onEndSession={handleEndSession}
          />
        ) : (
          <div className="flex min-h-[70vh] items-center justify-center p-6">
            <Card className="max-w-md p-8 text-center">
              <h2 className="text-xl font-semibold text-slate-900">
                No Active Session
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                Create a consultation from the Patient Portal
                before opening the Doctor Dashboard.
              </p>

              <Button
                className="mt-6"
                onClick={() => setRole("patient")}
              >
                Go To Patient Portal
              </Button>
            </Card>
          </div>
        ))}
    </div>
  );
}