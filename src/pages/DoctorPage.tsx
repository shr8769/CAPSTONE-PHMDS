import { useState, useEffect } from "react";
import { Stethoscope, Key, LogIn, LogOut, UserPlus, CheckCircle, AlertCircle, Activity, Shield } from "lucide-react";
import { registerDoctorInFirebase, verifyDoctorUid } from "@/utils/firebase";
import DoctorPortal from "@/components/Doctorportal";
import { Card, Button, Badge } from "@/components/ui";
import type { Session } from "@/types";

export default function DoctorPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [uid, setUid] = useState("");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [newName, setNewName] = useState("");
  const [newSpecialty, setNewSpecialty] = useState("Dermatologist");
  const [newExperience, setNewExperience] = useState(5);
  const [createdUid, setCreatedUid] = useState<string | null>(null);
  const [regLoading, setRegLoading] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [authenticatedUid, setAuthenticatedUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    const savedUid = sessionStorage.getItem("phmds_doctor_uid");
    if (savedUid) {
      setAuthenticatedUid(savedUid);
      setLoggedIn(true);
    }
  }, []);

  const handleLogin = async () => {
    if (!uid.trim()) { setError("Please enter your UID token."); return; }
    setError(null);
    setLoginLoading(true);
    try {
      const profile = await verifyDoctorUid(uid.trim());
      if (profile) {
        sessionStorage.setItem("phmds_doctor_uid", uid.trim().toUpperCase());
        setAuthenticatedUid(uid.trim().toUpperCase());
        setLoggedIn(true);
      } else {
        setError("Invalid UID token. No doctor found with that ID.");
      }
    } catch {
      setError("Authentication error. Check Firebase connection.");
    } finally { setLoginLoading(false); }
  };

  const handleRegister = async () => {
    if (!newName.trim()) { setError("Please enter the doctor's full name."); return; }
    setError(null);
    setRegLoading(true);
    try {
      const uid = await registerDoctorInFirebase({
        name: newName.trim(),
        specialty: newSpecialty,
        experience: newExperience,
        languages: ["Hindi", "English"],
        available: true,
        currentLoad: 0,
        maxLoad: 5,
        rating: 4.5,
      });
      setCreatedUid(uid);
      setTimeout(() => {
        sessionStorage.setItem("phmds_doctor_uid", uid);
        setAuthenticatedUid(uid);
        setLoggedIn(true);
      }, 2000);
    } catch {
      setError("Registration error. Check Firebase connection.");
    } finally { setRegLoading(false); }
  };

  const handleLogout = () => {
    setLoggedIn(false);
    setUid(""); setError(null); setCreatedUid(null); setAuthenticatedUid(null);
    setMode("login");
    sessionStorage.removeItem("phmds_doctor_uid");
    localStorage.removeItem("phmds_active_session");
  };

  useEffect(() => {
    const saved = localStorage.getItem("phmds_active_session");
    if (saved) { try { setSession(JSON.parse(saved)); } catch {} }
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "phmds_active_session") {
        if (e.newValue) { try { setSession(JSON.parse(e.newValue)); } catch {} }
        else { setSession(null); }
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  if (!loggedIn) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 flex flex-col items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-emerald-500/6 rounded-full blur-3xl pointer-events-none" />
        <div className="mb-8 text-center z-10">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-emerald-500 to-emerald-700 text-white shadow-2xl shadow-emerald-500/20">
            <Stethoscope className="h-8 w-8" />
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight">PHMDS Physician Portal</h1>
          <p className="mt-1.5 text-xs text-slate-400 font-semibold tracking-widest uppercase">Primary Healthcare Medical Decision Support System</p>
        </div>
        <Card className="w-full max-w-md bg-slate-900/60 backdrop-blur-lg border border-slate-800/80 shadow-2xl z-10 rounded-2xl overflow-hidden">
          <div className="p-6">
            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-200 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            <div className="space-y-4">
              <div className="flex rounded-lg border border-slate-700 p-0.5 bg-slate-950/40">
                <button onClick={() => { setMode("login"); setError(null); }}
                  className={`flex-1 py-2 text-[10px] font-extrabold uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                    mode === "login" ? "bg-emerald-600 text-white shadow-sm" : "text-slate-400 hover:text-slate-200"
                  }`}>
                  <LogIn className="h-3 w-3 inline mr-1" /> Login
                </button>
                <button onClick={() => { setMode("register"); setError(null); }}
                  className={`flex-1 py-2 text-[10px] font-extrabold uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                    mode === "register" ? "bg-emerald-600 text-white shadow-sm" : "text-slate-400 hover:text-slate-200"
                  }`}>
                  <UserPlus className="h-3 w-3 inline mr-1" /> Register
                </button>
              </div>
              {mode === "login" ? (
                <>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Key className="h-3 w-3" /> Doctor UID Token
                    </label>
                    <input type="text" required placeholder="e.g. DR-4192" value={uid}
                      onChange={e => setUid(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-700 text-slate-100 rounded-xl px-4 py-3 text-sm focus:border-emerald-500 focus:outline-none transition-colors placeholder:text-slate-600 text-center tracking-widest uppercase font-mono" />
                  </div>
                  <Button onClick={handleLogin} disabled={loginLoading}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 font-bold text-xs py-3 flex items-center justify-center gap-1.5">
                    {loginLoading ? <Activity className="h-3.5 w-3.5 animate-spin" /> : <LogIn className="h-3.5 w-3.5" />}
                    {loginLoading ? "Verifying..." : "Login with UID"}
                  </Button>
                </>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <UserPlus className="h-3 w-3" /> Full Name
                    </label>
                    <input type="text" required placeholder="e.g. Dr. Priya Sharma" value={newName}
                      onChange={e => setNewName(e.target.value)}
                      className="w-full bg-slate-950/60 border border-slate-700 text-slate-100 rounded-xl px-4 py-3 text-sm focus:border-emerald-500 focus:outline-none transition-colors placeholder:text-slate-600" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Specialty</label>
                      <select value={newSpecialty}
                        onChange={e => setNewSpecialty(e.target.value)}
                        className="w-full bg-slate-950/60 border border-slate-700 text-slate-100 rounded-xl px-4 py-3 text-sm focus:border-emerald-500 focus:outline-none transition-colors">
                        <option>Dermatologist</option>
                        <option>General Physician</option>
                        <option>Pediatrician</option>
                        <option>Cardiologist</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Experience (yrs)</label>
                      <input type="number" value={newExperience}
                        onChange={e => setNewExperience(Number(e.target.value))}
                        className="w-full bg-slate-950/60 border border-slate-700 text-slate-100 rounded-xl px-4 py-3 text-sm focus:border-emerald-500 focus:outline-none transition-colors" />
                    </div>
                  </div>
                  {createdUid ? (
                    <div className="p-4 bg-emerald-900/30 border border-emerald-700 rounded-xl text-emerald-300 text-xs space-y-2">
                      <div className="flex items-center gap-2 font-bold">
                        <CheckCircle className="h-4 w-4 text-emerald-400" /> Account Created!
                      </div>
                      <p>Your UID: <span className="font-mono font-black text-sm tracking-wider bg-emerald-950 px-2 py-0.5 rounded">{createdUid}</span></p>
                      <p className="text-emerald-400/70">Logging in automatically...</p>
                    </div>
                  ) : (
                    <Button onClick={handleRegister} disabled={regLoading}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 font-bold text-xs py-3 flex items-center justify-center gap-1.5">
                      {regLoading ? <Activity className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
                      {regLoading ? "Registering..." : "Register & Get UID"}
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        </Card>
        <p className="mt-6 text-xs text-slate-700 z-10 text-center">Each device logs in independently</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white shadow-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-emerald-500 to-emerald-700 text-white shadow-md">
              <Stethoscope className="h-4.5 w-4.5" />
            </div>
            <div>
              <span className="font-extrabold text-sm text-slate-900 tracking-tight block">PHMDS</span>
              <span className="text-[8px] font-bold text-emerald-600 uppercase tracking-wider block mt-[-2px]">Physician Portal</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {session && <Badge variant="success" className="hidden sm:inline uppercase text-[9px] font-extrabold tracking-wide">Session Active</Badge>}
            <Button variant="ghost" onClick={handleLogout}
              className="py-1 h-8 text-xs font-bold border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-1.5">
              <LogOut className="h-3.5 w-3.5 text-slate-400" /> Log Out
            </Button>
          </div>
        </div>
      </header>
      <main className="flex-1">
        <DoctorPortal
          doctorUid={authenticatedUid || undefined}
          session={session || undefined}
          onEndSession={() => {
            setSession(null);
            localStorage.removeItem("phmds_active_session");
            window.dispatchEvent(new Event("storage"));
          }}
        />
      </main>
    </div>
  );
}
