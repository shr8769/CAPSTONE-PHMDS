import { useState, useEffect } from "react";
import { 
  Stethoscope, 
  Users, 
  Sliders, 
  X, 
  Settings, 
  Lock,
  Key,
  LogIn,
  LogOut,
  Phone,
  ShieldAlert,
  AlertCircle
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

  // Authentication states
  const [loginMode, setLoginMode] = useState<"patient" | "doctor" | "admin" | null>(null);
  
  // Patient Credentials
  const [patientPhone, setPatientPhone] = useState("");
  const [patientOtp, setPatientOtp] = useState("");
  
  // Doctor Credentials
  const [doctorId, setDoctorId] = useState("");
  const [doctorPassword, setDoctorPassword] = useState("");
  
  // Admin Credentials
  const [adminUser, setAdminUser] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  
  const [error, setError] = useState<string | null>(null);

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

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Read admin overrides from localStorage dynamically
    const bypassLogins = localStorage.getItem("phmds_override_bypass_logins") === "true";
    let lockedAccounts: Record<string, boolean> = {};
    try {
      const savedLocks = localStorage.getItem("phmds_locked_accounts");
      if (savedLocks) {
        lockedAccounts = JSON.parse(savedLocks);
      }
    } catch {}

    if (loginMode === "patient") {
      // 1. Check account lock
      if (lockedAccounts[patientPhone]) {
        setError("🔒 Access Denied: This patient account has been locked by the Administrator.");
        return;
      }

      // 2. Perform authentication with bypass check
      if (bypassLogins || (patientPhone === "9876543210" && patientOtp === "1234")) {
        setRole("patient");
        setLoginMode(null);
      } else {
        setError("Invalid phone number or OTP. Use 9876543210 / 1234");
      }
    } else if (loginMode === "doctor") {
      const formattedDocId = doctorId.toUpperCase();
      // 1. Check account lock
      if (lockedAccounts[formattedDocId]) {
        setError("🔒 Access Denied: This physician account has been locked by the Administrator.");
        return;
      }

      // 2. Perform authentication with bypass check
      if (bypassLogins || (formattedDocId === "DR001" && doctorPassword === "doctor123")) {
        setRole("doctor");
        setLoginMode(null);
      } else {
        setError("Invalid Doctor ID or password. Use DR001 / doctor123");
      }
    } else if (loginMode === "admin") {
      if (adminUser === "admin" && adminPassword === "admin123") {
        setRole("admin");
        setLoginMode(null);
      } else {
        setError("Invalid Admin credentials. Use admin / admin123");
      }
    }
  };

  const handleLogout = () => {
    setRole("none");
    setPatientPhone("");
    setPatientOtp("");
    setDoctorId("");
    setDoctorPassword("");
    setAdminUser("");
    setAdminPassword("");
    setError(null);
  };

  if (role === "none") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-6 relative overflow-hidden">
        {/* Decorative background blur objects */}
        <div className="absolute top-10 left-10 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-10 right-10 w-80 h-80 bg-emerald-500/5 rounded-full blur-3xl animate-pulse" />

        <div className="mb-8 text-center z-10">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-indigo-500 to-indigo-650 text-white shadow-xl shadow-indigo-500/10">
            <Stethoscope className="h-8 w-8 animate-pulse" />
          </div>

          <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight">
            PHMDS Tele-Clinic OS
          </h1>

          <p className="mt-2 text-xs text-slate-400 font-bold tracking-wide uppercase">
            Primary Healthcare Medical Decision Support System
          </p>
        </div>

        <Card className="w-full max-w-4xl p-8 bg-slate-900/60 backdrop-blur-lg border border-slate-800/80 shadow-2xl z-10 rounded-2xl">
          {loginMode === null ? (
            <>
              <h2 className="mb-8 text-center text-lg font-extrabold text-slate-200 tracking-wide">
                Gated Portal Entry
              </h2>

              <div className="grid gap-6 sm:grid-cols-3">
                {/* Patient Portal Card */}
                <button
                  onClick={() => setLoginMode("patient")}
                  className="flex flex-col items-center gap-4 rounded-2xl border border-slate-800 bg-slate-950/20 p-6 transition-all hover:border-indigo-500/60 hover:bg-slate-950/70 group hover:-translate-y-1 hover:shadow-lg hover:shadow-indigo-500/5 cursor-pointer text-center"
                >
                  <div className="w-12 h-12 rounded-xl bg-indigo-50/10 text-indigo-400 flex items-center justify-center group-hover:bg-indigo-500 group-hover:text-white transition-all shadow-inner">
                    <Users className="h-5 w-5" />
                  </div>
                  <span className="text-sm font-black text-slate-200">Patient Entrance</span>
                  <span className="text-[10px] text-slate-500 leading-normal">
                    Intake wizard, regional analysis, and live consultation access.
                  </span>
                </button>

                {/* Doctor Portal Card */}
                <button
                  onClick={() => setLoginMode("doctor")}
                  className="flex flex-col items-center gap-4 rounded-2xl border border-slate-800 bg-slate-950/20 p-6 transition-all hover:border-emerald-500/60 hover:bg-slate-950/70 group hover:-translate-y-1 hover:shadow-lg hover:shadow-emerald-500/5 cursor-pointer text-center"
                >
                  <div className="w-12 h-12 rounded-xl bg-emerald-50/10 text-emerald-400 flex items-center justify-center group-hover:bg-emerald-500 group-hover:text-white transition-all shadow-inner">
                    <Stethoscope className="h-5 w-5" />
                  </div>
                  <span className="text-sm font-black text-slate-200">Physician Entrance</span>
                  <span className="text-[10px] text-slate-500 leading-normal">
                    Patient records, clinical charts, and diagnostic workspace.
                  </span>
                </button>

                {/* Admin Center Card */}
                <button
                  onClick={() => setLoginMode("admin")}
                  className="flex flex-col items-center gap-4 rounded-2xl border border-slate-800 bg-slate-950/20 p-6 transition-all hover:border-purple-500/60 hover:bg-slate-950/70 group hover:-translate-y-1 hover:shadow-lg hover:shadow-purple-500/5 cursor-pointer text-center"
                >
                  <div className="w-12 h-12 rounded-xl bg-purple-50/10 text-purple-400 flex items-center justify-center group-hover:bg-purple-500 group-hover:text-white transition-all shadow-inner">
                    <Settings className="h-5 w-5" />
                  </div>
                  <span className="text-sm font-black text-slate-200">System Admin Control</span>
                  <span className="text-[10px] text-slate-500 leading-normal">
                    Disease analytics, environmental triggers, and dual-view workspace.
                  </span>
                </button>
              </div>
            </>
          ) : (
            <div className="max-w-md mx-auto animate-fade-in">
              <div className="flex items-center justify-between pb-4 mb-6 border-b border-slate-800">
                <h3 className="text-md font-extrabold text-slate-100 flex items-center gap-2 capitalize">
                  {loginMode === "patient" && <Users className="h-4.5 w-4.5 text-indigo-400" />}
                  {loginMode === "doctor" && <Stethoscope className="h-4.5 w-4.5 text-emerald-400" />}
                  {loginMode === "admin" && <ShieldAlert className="h-4.5 w-4.5 text-purple-400" />}
                  {loginMode} Portal Login
                </h3>
                <button 
                  onClick={() => { setLoginMode(null); setError(null); }}
                  className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-200 transition-colors"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>

              {error && (
                <div className="mb-4 p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 text-red-200 text-xs font-semibold flex items-start gap-2 animate-bounce">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4 text-left">
                {loginMode === "patient" && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Phone className="h-3 w-3" /> Phone Number
                      </label>
                      <input 
                        type="text" 
                        required
                        placeholder="Enter Phone Number"
                        value={patientPhone}
                        onChange={e => setPatientPhone(e.target.value)}
                        className="w-full bg-slate-950/60 border border-slate-800 text-slate-200 rounded-xl px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none transition-colors"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Key className="h-3 w-3" /> OTP Code
                      </label>
                      <input 
                        type="password" 
                        required
                        placeholder="Enter OTP Code"
                        value={patientOtp}
                        onChange={e => setPatientOtp(e.target.value)}
                        className="w-full bg-slate-950/60 border border-slate-800 text-slate-200 rounded-xl px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none transition-colors"
                      />
                    </div>
                  </>
                )}

                {loginMode === "doctor" && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Lock className="h-3 w-3" /> Doctor ID
                      </label>
                      <input 
                        type="text" 
                        required
                        placeholder="e.g. DR001"
                        value={doctorId}
                        onChange={e => setDoctorId(e.target.value)}
                        className="w-full bg-slate-950/60 border border-slate-800 text-slate-200 rounded-xl px-4 py-3 text-sm focus:border-emerald-500 focus:outline-none transition-colors"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Key className="h-3 w-3" /> Password
                      </label>
                      <input 
                        type="password" 
                        required
                        placeholder="Enter Password"
                        value={doctorPassword}
                        onChange={e => setDoctorPassword(e.target.value)}
                        className="w-full bg-slate-950/60 border border-slate-800 text-slate-200 rounded-xl px-4 py-3 text-sm focus:border-emerald-500 focus:outline-none transition-colors"
                      />
                    </div>
                  </>
                )}

                {loginMode === "admin" && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Lock className="h-3 w-3" /> Admin Username
                      </label>
                      <input 
                        type="text" 
                        required
                        placeholder="e.g. admin"
                        value={adminUser}
                        onChange={e => setAdminUser(e.target.value)}
                        className="w-full bg-slate-950/60 border border-slate-800 text-slate-200 rounded-xl px-4 py-3 text-sm focus:border-purple-500 focus:outline-none transition-colors"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Key className="h-3 w-3" /> Password
                      </label>
                      <input 
                        type="password" 
                        required
                        placeholder="Enter Password"
                        value={adminPassword}
                        onChange={e => setAdminPassword(e.target.value)}
                        className="w-full bg-slate-950/60 border border-slate-800 text-slate-200 rounded-xl px-4 py-3 text-sm focus:border-purple-500 focus:outline-none transition-colors"
                      />
                    </div>
                  </>
                )}

                <Button 
                  type="submit" 
                  className={`w-full font-bold text-xs py-3 mt-2 flex items-center justify-center gap-1.5 ${
                    loginMode === "patient" ? "bg-indigo-600 hover:bg-indigo-700" :
                    loginMode === "doctor" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-purple-650 hover:bg-purple-700"
                  }`}
                >
                  <LogIn className="h-3.5 w-3.5" /> Authenticate Entry
                </Button>
              </form>

              {/* Demo credentials hint */}
              <div className="mt-6 p-3 rounded-xl bg-slate-950/30 border border-slate-800 text-slate-500 text-[10px] leading-relaxed">
                <span className="font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Demo Credentials:</span>
                {loginMode === "patient" && "Phone: 9876543210 | OTP: 1234"}
                {loginMode === "doctor" && "Doctor ID: DR001 | Password: doctor123"}
                {loginMode === "admin" && "Username: admin | Password: admin123"}
              </div>
            </div>
          )}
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
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-500 to-indigo-650 text-white shadow-md shadow-indigo-500/25">
              <Stethoscope className="h-4.5 w-4.5" />
            </div>
            <div>
              <span className="font-extrabold text-sm text-slate-900 tracking-tight block">PHMDS</span>
              <span className="text-[8px] text-indigo-650 font-bold uppercase tracking-wider block mt-[-2px]">
                {role === "patient" ? "Patient Portal" : role === "doctor" ? "Physician Portal" : "Admin Panel"}
              </span>
            </div>
          </div>

          {/* Segmented Controller navigation - ONLY ADMIN CAN SEE THIS */}
          {role === "admin" || role === "dual" ? (
            <div className="flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200/50">
              <button
                onClick={() => setRole("admin")}
                className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                  role === "admin"
                    ? "bg-white text-indigo-650 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Admin Panel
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
          ) : null}

          {/* Right Action buttons */}
          <div className="flex items-center gap-2">
            {session && (
              <Badge variant="success" className="hidden lg:inline-flex uppercase text-[9px] font-extrabold tracking-wide">
                Synced Session Active
              </Badge>
            )}

            {/* Quick Simulator Drawer button - ONLY ADMIN CAN SEE THIS */}
            {(role === "admin" || role === "dual") && (
              <button
                onClick={() => setIsAdminDrawerOpen(!isAdminDrawerOpen)}
                className="flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 text-xs font-bold text-slate-700 transition-colors shadow-xs cursor-pointer"
              >
                <Sliders className="h-3.5 w-3.5 text-indigo-600 animate-pulse" />
                <span>Simulate</span>
              </button>
            )}

            <Button
              variant="outline"
              onClick={handleLogout}
              className="py-1 h-8 text-xs font-bold border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-1.5"
            >
              <LogOut className="h-3.5 w-3.5 text-slate-400" />
              <span>Log Out</span>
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
              onSwitchToDoctor={() => {}} // Disabled switching for raw patients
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
                <Card className="max-w-md p-8 shadow-md border border-slate-200 bg-white">
                  <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center text-slate-400 mx-auto mb-4 border border-slate-200">
                    👤
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">No Active Consultation</h2>
                  <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                    Waiting for a patient to submit an intake and initiate matching in the system.
                  </p>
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
                  onSwitchToDoctor={() => {}}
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

      {/* RIGHT SLIDING SIMULATOR DRAWER (Accessible only to Admin!) */}
      {isAdminDrawerOpen && (role === "admin" || role === "dual") && (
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