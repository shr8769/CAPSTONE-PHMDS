import { useState, useEffect } from "react";
import {
  Stethoscope,
  Users,
  Sliders,
  X,
  Lock,
  Key,
  LogIn,
  LogOut,
  Phone,
  ShieldAlert,
  AlertCircle,
  Activity,
  Shield,
} from "lucide-react";

import PatientPortal from "@/components/PatientPortal";
import DoctorPortal from "@/components/Doctorportal";
import AdminPanel from "@/components/AdminPanel";

import { Card, Button, Badge } from "@/components/ui";
import type { Session } from "@/types";
import { db, isRealFirebase } from "@/utils/firebase";
import { doc, setDoc, onSnapshot } from "firebase/firestore";

type Role = "none" | "patient" | "doctor" | "admin";
type AdminView = "panel" | "dual";

export default function App() {
  // role stored in sessionStorage → each device/tab is fully independent
  const [role, setRole] = useState<Role>("none");
  const [adminView, setAdminView] = useState<AdminView>("panel");
  const [session, setSession] = useState<Session | null>(null);
  const [isAdminDrawerOpen, setIsAdminDrawerOpen] = useState(false);

  // Login form state
  const [selectedRole, setSelectedRole] = useState<"patient" | "doctor" | "admin">("patient");
  const [patientPhone, setPatientPhone] = useState("");
  const [patientOtp, setPatientOtp] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [doctorPassword, setDoctorPassword] = useState("");
  const [adminUser, setAdminUser] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  // On mount: restore role from sessionStorage (per device/tab)
  useEffect(() => {
    const savedRole = sessionStorage.getItem("phmds_role") as Role;
    if (savedRole && savedRole !== "none") setRole(savedRole);

    const savedSession = localStorage.getItem("phmds_active_session");
    if (savedSession) {
      try { setSession(JSON.parse(savedSession)); } catch {}
    }

    const handleStorage = () => {
      const current = localStorage.getItem("phmds_active_session");
      if (current) { try { setSession(JSON.parse(current)); } catch {} }
      else { setSession(null); }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // Listen to Firestore for cross-device demo session syncing (Doctor side)
  useEffect(() => {
    if (role === "doctor" && isRealFirebase) {
      const unsubscribe = onSnapshot(doc(db, "sessions", "demo_active_session"), (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data() as Session;
          setSession(data);
          localStorage.setItem("phmds_active_session", JSON.stringify(data));
        } else {
          setSession(null);
          localStorage.removeItem("phmds_active_session");
        }
      });
      return () => unsubscribe();
    }
  }, [role]);

  // Clear error when switching role tabs
  useEffect(() => { setError(null); }, [selectedRole]);

  const saveRole = (r: Role) => {
    setRole(r);
    sessionStorage.setItem("phmds_role", r);
  };

  const handleSessionCreated = async (newSession: Session) => {
    setSession(newSession);
    localStorage.setItem("phmds_active_session", JSON.stringify(newSession));
    window.dispatchEvent(new Event("storage"));
    
    if (isRealFirebase) {
      try {
        const cleanSession = JSON.parse(JSON.stringify(newSession));
        await setDoc(doc(db, "sessions", "demo_active_session"), cleanSession);
        console.log("✅ Successfully wrote session to Firestore!");
      } catch (err: any) {
        console.error("Failed to sync session to Firestore:", err);
        alert(`Failed to sync to Firebase: ${err.message}`);
      }
    }
  };

  const handleEndSession = () => {
    setSession(null);
    localStorage.removeItem("phmds_active_session");
    window.dispatchEvent(new Event("storage"));
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const bypassLogins = localStorage.getItem("phmds_override_bypass_logins") === "true";
    let lockedAccounts: Record<string, boolean> = {};
    try {
      const s = localStorage.getItem("phmds_locked_accounts");
      if (s) lockedAccounts = JSON.parse(s);
    } catch {}

    if (selectedRole === "patient") {
      const phone = patientPhone.trim();
      const otp = patientOtp.trim();
      if (lockedAccounts[phone]) {
        setError("🔒 This account has been locked by the Administrator.");
        return;
      }
      if (bypassLogins || (phone === "9876543210" && otp === "1234")) {
        saveRole("patient");
      } else {
        setError("Invalid credentials. Use phone: 9876543210 | OTP: 1234");
      }

    } else if (selectedRole === "doctor") {
      const fmtId = doctorId.trim().toUpperCase().replace(/O/g, '0');
      const pass = doctorPassword.trim();
      if (lockedAccounts[fmtId]) {
        setError("🔒 This account has been locked by the Administrator.");
        return;
      }
      if (bypassLogins || (fmtId === "DR001" && pass === "doctor123")) {
        saveRole("doctor");
      } else {
        setError("Invalid credentials. Use ID: DR001 | Password: doctor123");
      }

    } else if (selectedRole === "admin") {
      const user = adminUser.trim();
      const pass = adminPassword.trim();
      if (user === "admin" && pass === "admin123") {
        saveRole("admin");
      } else {
        setError("Invalid credentials. Use admin / admin123");
      }
    }
  };

  const handleLogout = () => {
    saveRole("none");
    setError(null);
    setPatientPhone(""); setPatientOtp("");
    setDoctorId(""); setDoctorPassword("");
    setAdminUser(""); setAdminPassword("");
  };

  // ─── SINGLE LOGIN PAGE ───────────────────────────────────────────
  if (role === "none") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 flex flex-col items-center justify-center p-4 relative overflow-hidden">
        {/* Background glows */}
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-indigo-500/8 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-emerald-500/6 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="mb-8 text-center z-10">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-indigo-500 to-indigo-700 text-white shadow-2xl shadow-indigo-500/20">
            <Stethoscope className="h-8 w-8" />
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight">PHMDS Tele-Clinic</h1>
          <p className="mt-1.5 text-xs text-slate-400 font-semibold tracking-widest uppercase">
            Primary Healthcare Medical Decision Support System
          </p>
        </div>

        {/* Login Card */}
        <Card className="w-full max-w-md bg-slate-900/60 backdrop-blur-lg border border-slate-800/80 shadow-2xl z-10 rounded-2xl overflow-hidden">

          {/* Role Selector Tabs */}
          <div className="grid grid-cols-3 border-b border-slate-800">
            {(["patient", "doctor", "admin"] as const).map((r) => {
              const icons = { patient: Users, doctor: Stethoscope, admin: ShieldAlert };
              const colors = {
                patient: selectedRole === r ? "border-b-2 border-indigo-500 text-indigo-400 bg-indigo-500/8" : "text-slate-500 hover:text-slate-300",
                doctor:  selectedRole === r ? "border-b-2 border-emerald-500 text-emerald-400 bg-emerald-500/8" : "text-slate-500 hover:text-slate-300",
                admin:   selectedRole === r ? "border-b-2 border-purple-500 text-purple-400 bg-purple-500/8" : "text-slate-500 hover:text-slate-300",
              };
              const Icon = icons[r];
              return (
                <button
                  key={r}
                  onClick={() => setSelectedRole(r)}
                  className={`flex flex-col items-center justify-center gap-1.5 py-4 text-[10px] font-extrabold uppercase tracking-widest transition-all cursor-pointer ${colors[r]}`}
                >
                  <Icon className="h-4.5 w-4.5" />
                  {r}
                </button>
              );
            })}
          </div>

          {/* Form Body */}
          <div className="p-6">
            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-200 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              {selectedRole === "patient" && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Phone className="h-3 w-3" /> Phone Number
                    </label>
                    <input type="text" required placeholder="e.g. 9876543210" value={patientPhone}
                      onChange={e => setPatientPhone(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-700 text-slate-100 rounded-xl px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none transition-colors placeholder:text-slate-600" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Key className="h-3 w-3" /> OTP Code
                    </label>
                    <input type="password" required placeholder="Enter OTP" value={patientOtp}
                      onChange={e => setPatientOtp(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-700 text-slate-100 rounded-xl px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none transition-colors placeholder:text-slate-600" />
                  </div>
                  <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 font-bold text-xs py-3 flex items-center justify-center gap-1.5">
                    <LogIn className="h-3.5 w-3.5" /> Login as Patient
                  </Button>
                  <p className="text-center text-[10px] text-slate-600">Demo → Phone: <span className="text-slate-400 font-bold">9876543210</span> | OTP: <span className="text-slate-400 font-bold">1234</span></p>
                </>
              )}

              {selectedRole === "doctor" && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Lock className="h-3 w-3" /> Doctor ID
                    </label>
                    <input type="text" required placeholder="e.g. DR001" value={doctorId}
                      onChange={e => setDoctorId(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-700 text-slate-100 rounded-xl px-4 py-3 text-sm focus:border-emerald-500 focus:outline-none transition-colors placeholder:text-slate-600" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Key className="h-3 w-3" /> Password
                    </label>
                    <input type="password" required placeholder="Enter password" value={doctorPassword}
                      onChange={e => setDoctorPassword(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-700 text-slate-100 rounded-xl px-4 py-3 text-sm focus:border-emerald-500 focus:outline-none transition-colors placeholder:text-slate-600" />
                  </div>
                  <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700 font-bold text-xs py-3 flex items-center justify-center gap-1.5">
                    <LogIn className="h-3.5 w-3.5" /> Login as Doctor
                  </Button>
                  <p className="text-center text-[10px] text-slate-600">Demo → ID: <span className="text-slate-400 font-bold">DR001</span> | Password: <span className="text-slate-400 font-bold">doctor123</span></p>
                </>
              )}

              {selectedRole === "admin" && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Shield className="h-3 w-3" /> Username
                    </label>
                    <input type="text" required placeholder="e.g. admin" value={adminUser}
                      onChange={e => setAdminUser(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-700 text-slate-100 rounded-xl px-4 py-3 text-sm focus:border-purple-500 focus:outline-none transition-colors placeholder:text-slate-600" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Key className="h-3 w-3" /> Password
                    </label>
                    <input type="password" required placeholder="Enter password" value={adminPassword}
                      onChange={e => setAdminPassword(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-700 text-slate-100 rounded-xl px-4 py-3 text-sm focus:border-purple-500 focus:outline-none transition-colors placeholder:text-slate-600" />
                  </div>
                  <Button type="submit" className="w-full bg-purple-600 hover:bg-purple-700 font-bold text-xs py-3 flex items-center justify-center gap-1.5">
                    <LogIn className="h-3.5 w-3.5" /> Login as Admin
                  </Button>
                  <p className="text-center text-[10px] text-slate-600">Demo → User: <span className="text-slate-400 font-bold">admin</span> | Password: <span className="text-slate-400 font-bold">admin123</span></p>
                </>
              )}
            </form>
          </div>
        </Card>

        <p className="mt-6 text-xs text-slate-700 z-10 text-center">
          Each device logs in independently • Sessions are device-isolated
        </p>
      </div>
    );
  }

  // ─── TOP NAVIGATION BAR ─────────────────────────────────────────
  const TopNav = () => (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white shadow-xs">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className={`flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-md ${
            role === "patient" ? "bg-gradient-to-tr from-indigo-500 to-indigo-700"
            : role === "doctor" ? "bg-gradient-to-tr from-emerald-500 to-emerald-700"
            : "bg-gradient-to-tr from-purple-500 to-purple-700"
          }`}>
            <Stethoscope className="h-4.5 w-4.5" />
          </div>
          <div>
            <span className="font-extrabold text-sm text-slate-900 tracking-tight block">PHMDS</span>
            <span className={`text-[8px] font-bold uppercase tracking-wider block mt-[-2px] ${
              role === "patient" ? "text-indigo-600"
              : role === "doctor" ? "text-emerald-600"
              : "text-purple-600"
            }`}>
              {role === "patient" ? "Patient Portal" : role === "doctor" ? "Physician Portal" : "Admin Control Panel"}
            </span>
          </div>
        </div>

        {/* Admin view switcher */}
        {role === "admin" && (
          <div className="flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200/50 gap-1">
            <button onClick={() => setAdminView("panel")}
              className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${adminView === "panel" ? "bg-white text-purple-600 shadow-xs" : "text-slate-500 hover:text-slate-800"}`}>
              Admin Panel
            </button>
            <button onClick={() => setAdminView("dual")}
              className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${adminView === "dual" ? "bg-white text-purple-600 shadow-xs" : "text-slate-500 hover:text-slate-800"}`}>
              Dual View
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          {session && (
            <Badge variant="success" className="hidden lg:inline-flex uppercase text-[9px] font-extrabold tracking-wide">
              Session Active
            </Badge>
          )}
          {role === "admin" && (
            <button onClick={() => setIsAdminDrawerOpen(!isAdminDrawerOpen)}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 text-xs font-bold text-slate-700 transition-colors shadow-xs cursor-pointer">
              <Sliders className="h-3.5 w-3.5 text-purple-600 animate-pulse" />
              <span className="hidden sm:inline">Simulate</span>
            </button>
          )}
          <Button variant="outline" onClick={handleLogout}
            className="py-1 h-8 text-xs font-bold border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-1.5">
            <LogOut className="h-3.5 w-3.5 text-slate-400" />
            <span>Log Out</span>
          </Button>
        </div>
      </div>
    </header>
  );

  // ─── PATIENT PORTAL ──────────────────────────────────────────────
  if (role === "patient") {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <TopNav />
        <main className="flex-1 p-4 lg:p-6">
          <PatientPortal onSessionCreated={handleSessionCreated} onSwitchToDoctor={() => {}} />
        </main>
      </div>
    );
  }

  // ─── DOCTOR PORTAL ───────────────────────────────────────────────
  if (role === "doctor") {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <TopNav />
        <main className="flex-1">
          {session ? (
            <DoctorPortal session={session} onEndSession={handleEndSession} />
          ) : (
            <div className="flex min-h-[70vh] items-center justify-center p-6 text-center">
              <Card className="max-w-md p-8 shadow-md border border-slate-200 bg-white rounded-2xl">
                <div className="w-14 h-14 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-emerald-100">
                  <Activity className="h-7 w-7 text-emerald-500" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">No Active Consultation</h2>
                <p className="mt-2 text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                  Waiting for a patient to complete intake registration and trigger the doctor-matching engine.
                </p>
              </Card>
            </div>
          )}
        </main>
      </div>
    );
  }

  // ─── ADMIN PANEL ─────────────────────────────────────────────────
  if (role === "admin") {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <TopNav />
        <main className="flex-1">
          {adminView === "panel" && (
            <div className="p-4 lg:p-6">
              <AdminPanel currentSessionId={session?.id || null} onResetSession={handleEndSession} />
            </div>
          )}

          {adminView === "dual" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 h-[calc(100vh-57px)] overflow-hidden">
              <div className="h-full overflow-y-auto bg-white flex flex-col">
                <div className="sticky top-0 z-10 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white text-center py-2.5 shadow-md">
                  <span className="text-[10px] font-black uppercase tracking-widest">👤 Patient Intake Panel</span>
                </div>
                <div className="flex-1 p-4">
                  <PatientPortal onSessionCreated={handleSessionCreated} onSwitchToDoctor={() => {}} />
                </div>
              </div>
              <div className="h-full overflow-y-auto bg-slate-50 flex flex-col">
                <div className="sticky top-0 z-10 bg-gradient-to-r from-emerald-600 to-emerald-700 text-white text-center py-2.5 shadow-md">
                  <span className="text-[10px] font-black uppercase tracking-widest">🩺 Physician Console</span>
                </div>
                <div className="flex-1">
                  {session ? (
                    <DoctorPortal session={session} onEndSession={handleEndSession} />
                  ) : (
                    <div className="flex h-[60vh] items-center justify-center p-6 text-center">
                      <Card className="max-w-sm p-8 border-dashed border-2 border-slate-200 bg-white shadow-inner rounded-2xl">
                        <Stethoscope className="h-8 w-8 text-emerald-500 mx-auto mb-3" />
                        <h3 className="text-sm font-bold text-slate-800">Waiting for Patient</h3>
                        <p className="mt-1.5 text-xs text-slate-400 max-w-[240px] mx-auto leading-relaxed">
                          Complete patient intake on the left and trigger matching to start here.
                        </p>
                      </Card>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Simulator Drawer */}
        {isAdminDrawerOpen && (
          <>
            <div className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs" onClick={() => setIsAdminDrawerOpen(false)} />
            <div className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-2xl bg-slate-50 shadow-2xl border-l border-slate-200 overflow-y-auto">
              <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10 shadow-xs">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <Sliders className="h-4.5 w-4.5 text-purple-600 animate-pulse" /> Live Simulator Console
                  </h2>
                  <p className="text-[10px] text-slate-400 font-semibold mt-0.5 uppercase">Firebase Vitals · Network · Outbreak Overrides</p>
                </div>
                <button onClick={() => setIsAdminDrawerOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors cursor-pointer">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="py-2">
                <AdminPanel currentSessionId={session?.id || null} onResetSession={handleEndSession} />
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  return null;
}
