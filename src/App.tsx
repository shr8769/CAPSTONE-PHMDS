import { useState, useEffect } from "react";
import { Routes, Route, useNavigate, useLocation, Navigate } from "react-router-dom";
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

function ProtectedPortal({ 
  role, 
  requiredRole, 
  children 
}: { 
  role: Role; 
  requiredRole: Role | Role[]; 
  children: React.ReactNode 
}) {
  const isAllowed = Array.isArray(requiredRole) ? requiredRole.includes(role) : role === requiredRole;
  if (!isAllowed) {
    if (role === "none") {
      // Redirect to login if not authenticated
      const path = Array.isArray(requiredRole) ? requiredRole[0] : requiredRole;
      return <Navigate to={`/${path === 'dual' ? 'admin' : path}`} replace />;
    }
    // If authenticated but wrong role, redirect to their role's home
    return <Navigate to={`/${role === 'dual' ? 'admin' : role}`} replace />;
  }
  return <>{children}</>;
}

export default function App() {
  const [role, setRole] = useState<Role>("none");
  const [session, setSession] = useState<Session | null>(null);
  const [isAdminDrawerOpen, setIsAdminDrawerOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // Authentication states
  const [patientPhone, setPatientPhone] = useState("");
  const [patientOtp, setPatientOtp] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [doctorPassword, setDoctorPassword] = useState("");
  const [adminUser, setAdminUser] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Clear error on route change
    setError(null);
  }, [location.pathname]);

  // Sync session state with localStorage
  useEffect(() => {
    const savedSession = localStorage.getItem("phmds_active_session");
    if (savedSession) {
      try {
        setSession(JSON.parse(savedSession));
      } catch (e) {}
    }

    const savedRole = localStorage.getItem("phmds_active_role") as Role;
    if (savedRole && savedRole !== "none") {
      setRole(savedRole);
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

  const handleRoleSet = (newRole: Role) => {
    setRole(newRole);
    localStorage.setItem("phmds_active_role", newRole);
  };

  const handleSessionCreated = (newSession: Session) => {
    setSession(newSession);
    localStorage.setItem("phmds_active_session", JSON.stringify(newSession));
    window.dispatchEvent(new Event("storage"));
  };

  const handleEndSession = () => {
    setSession(null);
    localStorage.removeItem("phmds_active_session");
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
    
    if (role !== "admin" && role !== "dual") {
      // Just keep them in their portal, session is ended
    }
  };

  const handleLogin = (e: React.FormEvent, mode: "patient" | "doctor" | "admin") => {
    e.preventDefault();
    setError(null);

    const bypassLogins = localStorage.getItem("phmds_override_bypass_logins") === "true";
    let lockedAccounts: Record<string, boolean> = {};
    try {
      const savedLocks = localStorage.getItem("phmds_locked_accounts");
      if (savedLocks) {
        lockedAccounts = JSON.parse(savedLocks);
      }
    } catch {}

    if (mode === "patient") {
      if (lockedAccounts[patientPhone]) {
        setError("🔒 Access Denied: This patient account has been locked by the Administrator.");
        return;
      }
      if (bypassLogins || (patientPhone === "9876543210" && patientOtp === "1234")) {
        handleRoleSet("patient");
        navigate("/patient-portal");
      } else {
        setError("Invalid phone number or OTP. Use 9876543210 / 1234");
      }
    } else if (mode === "doctor") {
      const formattedDocId = doctorId.toUpperCase();
      if (lockedAccounts[formattedDocId]) {
        setError("🔒 Access Denied: This physician account has been locked by the Administrator.");
        return;
      }
      if (bypassLogins || (formattedDocId === "DR001" && doctorPassword === "doctor123")) {
        handleRoleSet("doctor");
        navigate("/doctor-portal");
      } else {
        setError("Invalid Doctor ID or password. Use DR001 / doctor123");
      }
    } else if (mode === "admin") {
      if (adminUser === "admin" && adminPassword === "admin123") {
        handleRoleSet("admin");
        navigate("/admin-dashboard");
      } else {
        setError("Invalid Admin credentials. Use admin / admin123");
      }
    }
  };

  const handleLogout = () => {
    handleRoleSet("none");
    setPatientPhone("");
    setPatientOtp("");
    setDoctorId("");
    setDoctorPassword("");
    setAdminUser("");
    setAdminPassword("");
    setError(null);
    navigate("/");
  };

  const renderLoginForm = (mode: "patient" | "doctor" | "admin") => (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-6 relative overflow-hidden">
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

      <Card className="w-full max-w-md p-8 bg-slate-900/60 backdrop-blur-lg border border-slate-800/80 shadow-2xl z-10 rounded-2xl">
        <div className="animate-fade-in">
          <div className="flex items-center justify-between pb-4 mb-6 border-b border-slate-800">
            <h3 className="text-md font-extrabold text-slate-100 flex items-center gap-2 capitalize">
              {mode === "patient" && <Users className="h-4.5 w-4.5 text-indigo-400" />}
              {mode === "doctor" && <Stethoscope className="h-4.5 w-4.5 text-emerald-400" />}
              {mode === "admin" && <ShieldAlert className="h-4.5 w-4.5 text-purple-400" />}
              {mode} Portal Login
            </h3>
          </div>

          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 text-red-200 text-xs font-semibold flex items-start gap-2 animate-bounce">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={(e) => handleLogin(e, mode)} className="space-y-4 text-left">
            {mode === "patient" && (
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

            {mode === "doctor" && (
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

            {mode === "admin" && (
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
                mode === "patient" ? "bg-indigo-600 hover:bg-indigo-700" :
                mode === "doctor" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-purple-650 hover:bg-purple-700"
              }`}
            >
              <LogIn className="h-3.5 w-3.5" /> Authenticate Entry
            </Button>
          </form>

          {/* Demo credentials hint */}
          <div className="mt-6 p-3 rounded-xl bg-slate-950/30 border border-slate-800 text-slate-500 text-[10px] leading-relaxed">
            <span className="font-extrabold text-slate-400 uppercase tracking-wider block mb-1">Demo Credentials:</span>
            {mode === "patient" && "Phone: 9876543210 | OTP: 1234"}
            {mode === "doctor" && "Doctor ID: DR001 | Password: doctor123"}
            {mode === "admin" && "Username: admin | Password: admin123"}
          </div>
        </div>
      </Card>
    </div>
  );

  const MainLayout = ({ children }: { children: React.ReactNode }) => (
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
                onClick={() => { handleRoleSet("admin"); navigate("/admin-dashboard"); }}
                className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                  role === "admin"
                    ? "bg-white text-indigo-650 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Admin Panel
              </button>
              <button
                onClick={() => { handleRoleSet("dual"); navigate("/admin-dashboard/dual"); }}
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
        {children}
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

  return (
    <Routes>
      {/* Root redirects to patient login */}
      <Route path="/" element={<Navigate to="/patient" replace />} />
      
      {/* Independent Login Routes */}
      <Route path="/patient" element={
        role === "patient" ? <Navigate to="/patient-portal" replace /> : renderLoginForm("patient")
      } />
      <Route path="/doctor" element={
        role === "doctor" ? <Navigate to="/doctor-portal" replace /> : renderLoginForm("doctor")
      } />
      <Route path="/admin" element={
        (role === "admin" || role === "dual") ? <Navigate to="/admin-dashboard" replace /> : renderLoginForm("admin")
      } />

      {/* Protected Portal Routes */}
      <Route path="/patient-portal" element={
        <ProtectedPortal role={role} requiredRole="patient">
          <MainLayout>
            <div className="p-4 lg:p-6 animate-fade-in">
              <PatientPortal
                onSessionCreated={handleSessionCreated}
                onSwitchToDoctor={() => {}}
              />
            </div>
          </MainLayout>
        </ProtectedPortal>
      } />

      <Route path="/doctor-portal" element={
        <ProtectedPortal role={role} requiredRole="doctor">
          <MainLayout>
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
          </MainLayout>
        </ProtectedPortal>
      } />

      <Route path="/admin-dashboard" element={
        <ProtectedPortal role={role} requiredRole={["admin", "dual"]}>
          <MainLayout>
            <div className="animate-fade-in">
              <AdminPanel 
                currentSessionId={session?.id || null} 
                onResetSession={handleEndSession} 
              />
            </div>
          </MainLayout>
        </ProtectedPortal>
      } />

      <Route path="/admin-dashboard/dual" element={
        <ProtectedPortal role={role} requiredRole={["admin", "dual"]}>
          <MainLayout>
            <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 h-[calc(100vh-57px)] overflow-hidden bg-slate-100">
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
          </MainLayout>
        </ProtectedPortal>
      } />
    </Routes>
  );
}
