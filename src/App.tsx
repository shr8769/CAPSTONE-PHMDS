import { useState, useEffect } from "react";
import { 
  Stethoscope, 
  Users, 
  ArrowRightLeft, 
  Sliders, 
  X, 
  Settings, 
  Layers 
} from "lucide-react";

import PatientPortal from "@/components/PatientPortal";
import DoctorPortal from "@/components/Doctorportal";
import AdminPanel from "@/components/AdminPanel";

import { Card, Button, Badge } from "@/components/ui";
import type { Session } from "@/types";

type Role = "none" | "patient" | "doctor" | "admin" | "dual";

export default function App() {
  const [role, setRole] = useState<Role>("none");
  const [session, setSession] = useState<Session | null>(null);
  const [isAdminDrawerOpen, setIsAdminDrawerOpen] = useState(false);

  // Sync session state with localStorage for multi-pane synchronization
  useEffect(() => {
    const savedSession = localStorage.getItem("phmds_active_session");
    if (savedSession) {
      try {
        setSession(JSON.parse(savedSession));
      } catch (e) {
        console.error("Failed to parse saved session", e);
      }
    }

    const handleStorageChange = () => {
      const current = localStorage.getItem("phmds_active_session");
      if (current) {
        try {
          setSession(JSON.parse(current));
        } catch {}
      } else {
        setSession(null);
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  const handleSessionCreated = (newSession: Session) => {
    setSession(newSession);
    localStorage.setItem("phmds_active_session", JSON.stringify(newSession));
    // Dispatch storage event to keep side-by-side portals aligned
    window.dispatchEvent(new Event("storage"));
  };

  const handleEndSession = () => {
    setSession(null);
    localStorage.removeItem("phmds_active_session");
    // Clear simulated vitals in localStorage too
    const simDbKey = "phmds_simulated_firestore";
    const simData = localStorage.getItem(simDbKey);
    if (simData) {
      try {
        const parsed = JSON.parse(simData);
        if (parsed && parsed.sessions) {
          parsed.sessions = {};
          localStorage.setItem(simDbKey, JSON.stringify(parsed));
        }
      } catch {}
    }
    
    window.dispatchEvent(new Event("storage"));
    
    // Switch to patient if resetting from role
    if (role !== "admin" && role !== "dual") {
      setRole("patient");
    }
  };

  if (role === "none") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 p-6 relative overflow-hidden">
        {/* Decorative background blur objects */}
        <div className="absolute top-10 left-10 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-10 right-10 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl" />

        <div className="mb-8 text-center z-10">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-indigo-500 to-indigo-650 text-white shadow-xl">
            <Stethoscope className="h-8 w-8 animate-pulse" />
          </div>

          <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight">
            PHMDS Tele-Clinic OS
          </h1>

          <p className="mt-2 text-xs text-slate-400 font-medium tracking-wide uppercase">
            Primary Healthcare Medical Decision Support System
          </p>
        </div>

        <Card className="w-full max-w-4xl p-6 bg-slate-900/65 backdrop-blur-md border border-slate-800 shadow-2xl z-10">
          <h2 className="mb-8 text-center text-lg font-bold text-slate-200 tracking-wide">
            Select Simulation Interface
          </h2>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Patient Portal Option */}
            <button
              onClick={() => setRole("patient")}
              className="flex flex-col items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950/40 p-6 transition-all hover:border-indigo-500 hover:bg-slate-950/80 group hover:-translate-y-1 hover:shadow-lg hover:shadow-indigo-500/5 cursor-pointer text-center"
            >
              <div className="w-12 h-12 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center group-hover:bg-indigo-500 group-hover:text-white transition-all shadow-inner">
                <Users className="h-6 w-6" />
              </div>
              <span className="text-sm font-bold text-slate-250">Patient Portal</span>
              <span className="text-[10px] text-slate-500 leading-normal">
                Intake wizard, location disease analysis, matching & camera test.
              </span>
            </button>

            {/* Doctor Portal Option */}
            <button
              onClick={() => setRole("doctor")}
              className="flex flex-col items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950/40 p-6 transition-all hover:border-emerald-500 hover:bg-slate-950/80 group hover:-translate-y-1 hover:shadow-lg hover:shadow-emerald-500/5 cursor-pointer text-center"
            >
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center group-hover:bg-emerald-500 group-hover:text-white transition-all shadow-inner">
                <Stethoscope className="h-6 w-6" />
              </div>
              <span className="text-sm font-bold text-slate-250">Physician Portal</span>
              <span className="text-[10px] text-slate-500 leading-normal">
                AI clinical feed assistant, real-time vitals monitoring & prescriptions.
              </span>
            </button>

            {/* Admin Center Option */}
            <button
              onClick={() => setRole("admin")}
              className="flex flex-col items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950/40 p-6 transition-all hover:border-purple-500 hover:bg-slate-950/80 group hover:-translate-y-1 hover:shadow-lg hover:shadow-purple-500/5 cursor-pointer text-center"
            >
              <div className="w-12 h-12 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center group-hover:bg-purple-500 group-hover:text-white transition-all shadow-inner">
                <Settings className="h-6 w-6" />
              </div>
              <span className="text-sm font-bold text-slate-250">Admin Console</span>
              <span className="text-[10px] text-slate-500 leading-normal">
                Manage doctor statuses, trigger environmental alerts & view analytics.
              </span>
            </button>

            {/* Dual View Option */}
            <button
              onClick={() => setRole("dual")}
              className="flex flex-col items-center gap-3 rounded-2xl border border-slate-850 bg-indigo-950/20 p-6 transition-all hover:border-pink-500 hover:bg-slate-950/85 group hover:-translate-y-1 hover:shadow-lg hover:shadow-pink-500/10 cursor-pointer text-center"
            >
              <div className="w-12 h-12 rounded-xl bg-pink-500/10 text-pink-400 flex items-center justify-center group-hover:bg-pink-500 group-hover:text-white transition-all shadow-inner">
                <Layers className="h-6 w-6 animate-pulse" />
              </div>
              <span className="text-sm font-bold text-slate-250">Dual View</span>
              <span className="text-[10px] text-slate-500 leading-normal">
                Split screen Patient + Doctor dashboard to test live real-time synchronization.
              </span>
            </button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Dynamic Navigation Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white shadow-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          {/* Logo */}
          <div 
            onClick={() => setRole("none")} 
            className="flex items-center gap-2 cursor-pointer group hover:opacity-85 transition-opacity"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-500 to-indigo-600 text-white shadow-md shadow-indigo-500/25">
              <Stethoscope className="h-4.5 w-4.5 group-hover:scale-110 transition-transform" />
            </div>
            <div>
              <span className="font-extrabold text-sm text-slate-900 tracking-tight block">PHMDS</span>
              <span className="text-[8px] text-indigo-650 font-bold uppercase tracking-wider block mt-[-2px]">Tele-Clinic OS</span>
            </div>
          </div>

          {/* Segmented Controller navigation */}
          <div className="flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200/50">
            <button
              onClick={() => setRole("patient")}
              className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                role === "patient"
                  ? "bg-white text-indigo-650 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Patient View
            </button>
            <button
              onClick={() => setRole("doctor")}
              className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                role === "doctor"
                  ? "bg-white text-indigo-650 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Doctor View
            </button>
            <button
              onClick={() => setRole("admin")}
              className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                role === "admin"
                  ? "bg-white text-indigo-650 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Admin View
            </button>
            <button
              onClick={() => setRole("dual")}
              className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                role === "dual"
                  ? "bg-white text-indigo-650 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              Dual View
            </button>
          </div>

          {/* Right Action buttons */}
          <div className="flex items-center gap-2">
            {session && (
              <Badge variant="success" className="hidden lg:inline-flex uppercase text-[9px] font-extrabold tracking-wide">
                Synced Session Active
              </Badge>
            )}

            {/* Quick Simulator Toggle button */}
            <button
              onClick={() => setIsAdminDrawerOpen(!isAdminDrawerOpen)}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 text-xs font-bold text-slate-700 transition-colors shadow-xs cursor-pointer"
            >
              <Sliders className="h-3.5 w-3.5 text-indigo-600 animate-pulse" />
              <span>Simulate</span>
            </button>

            <Button
              variant="outline"
              onClick={() => setRole("none")}
              className="py-1 h-8 text-xs font-bold border-slate-200 rounded-lg"
            >
              <ArrowRightLeft className="h-3.5 w-3.5 text-slate-400" />
              Switch
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content Rendering Container */}
      <main className="flex-1">
        
        {/* PATIENT PORTAL ROLE */}
        {role === "patient" && (
          <div className="p-4 lg:p-6 animate-fade-in">
            <PatientPortal
              onSessionCreated={handleSessionCreated}
              onSwitchToDoctor={() => setRole("doctor")}
            />
          </div>
        )}

        {/* DOCTOR PORTAL ROLE */}
        {role === "doctor" && (
          <div className="animate-fade-in">
            {session ? (
              <DoctorPortal session={session} onEndSession={handleEndSession} />
            ) : (
              <div className="flex min-h-[70vh] items-center justify-center p-6 text-center">
                <Card className="max-w-md p-8 shadow-md border border-slate-200">
                  <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center text-slate-400 mx-auto mb-4 border border-slate-200">
                    👤
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">No Active Tele-Consultation</h2>
                  <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                    Create a consultation request in the Patient Portal or launch the Dual-View split screen simulator.
                  </p>
                  <Button className="mt-6 font-bold text-xs" onClick={() => setRole("patient")}>
                    Go To Patient Portal
                  </Button>
                </Card>
              </div>
            )}
          </div>
        )}

        {/* ADMIN PANEL ROLE */}
        {role === "admin" && (
          <div className="animate-fade-in">
            <AdminPanel 
              currentSessionId={session?.id || null} 
              onResetSession={handleEndSession} 
            />
          </div>
        )}

        {/* DUAL VIEW SPLIT SCREEN */}
        {role === "dual" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 h-[calc(100vh-57px)] overflow-hidden bg-slate-100">
            {/* Left Column: Patient Intake */}
            <div className="h-full overflow-y-auto p-4 flex flex-col">
              <div className="sticky top-0 z-10 mb-4 text-center py-2 bg-gradient-to-r from-indigo-600 to-indigo-750 text-white rounded-xl shadow-md border border-indigo-700/20">
                <span className="text-[10px] font-black uppercase tracking-widest">Clinic Helper Panel (Patient Intake & Registry)</span>
              </div>
              <div className="flex-1">
                <PatientPortal
                  onSessionCreated={handleSessionCreated}
                  onSwitchToDoctor={() => setRole("doctor")}
                />
              </div>
            </div>

            {/* Right Column: Physician Panel */}
            <div className="h-full overflow-y-auto p-4 bg-slate-50/50 flex flex-col">
              <div className="sticky top-0 z-10 mb-4 text-center py-2 bg-gradient-to-r from-emerald-600 to-emerald-750 text-white rounded-xl shadow-md border border-emerald-700/20">
                <span className="text-[10px] font-black uppercase tracking-widest">Dermatologist Dashboard (Physician Console)</span>
              </div>
              <div className="flex-1">
                {session ? (
                  <DoctorPortal session={session} onEndSession={handleEndSession} />
                ) : (
                  <div className="flex h-[60vh] items-center justify-center p-6 text-center">
                    <Card className="max-w-md p-8 border-dashed border-2 border-slate-200 bg-white shadow-inner rounded-2xl">
                      <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-650 mx-auto mb-3 shadow-inner">
                        🎙️
                      </div>
                      <h3 className="text-sm font-bold text-slate-800">Waiting for Consultation Session</h3>
                      <p className="mt-1.5 text-xs text-slate-400 max-w-[280px] mx-auto leading-relaxed">
                        Complete patient registration and trigger the Match Engine on the left panel to establish a tele-consultation link.
                      </p>
                    </Card>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* RIGHT SLIDING SIMULATOR DRAWER (Accessible from any screen!) */}
      {isAdminDrawerOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs transition-opacity animate-fade-in"
            onClick={() => setIsAdminDrawerOpen(false)}
          />
          {/* Drawer container */}
          <div className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-2xl bg-slate-50 shadow-2xl border-l border-slate-200 overflow-y-auto animate-slide-in-right">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10 shadow-xs">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Sliders className="h-4.5 w-4.5 text-indigo-600 animate-pulse" /> Live Tele-Clinic Simulator Console
                </h2>
                <p className="text-[10px] text-slate-450 font-semibold mt-0.5 uppercase">Push Firebase Vitals, Alter Channels & Outbreaks</p>
              </div>
              <button 
                onClick={() => setIsAdminDrawerOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-655 transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="py-2">
              <AdminPanel 
                currentSessionId={session?.id || null} 
                onResetSession={handleEndSession}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}