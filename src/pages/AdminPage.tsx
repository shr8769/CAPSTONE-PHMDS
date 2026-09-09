import { useState } from "react";
import { Stethoscope, Shield, Key, LogIn, LogOut, AlertCircle, Sliders, X } from "lucide-react";
import AdminPanel from "@/components/AdminPanel";
import { Card, Button, Badge } from "@/components/ui";
import type { Session } from "@/types";

const ADMIN_CREDS = { user: "admin", password: "admin123" };

export default function AdminPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const [adminView, setAdminView] = useState<"panel" | "dual">("panel");
  const [session, setSession] = useState<Session | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (username === ADMIN_CREDS.user && password === ADMIN_CREDS.password) {
      setLoggedIn(true);
    } else {
      setError("Invalid admin credentials.");
    }
  };

  const handleLogout = () => {
    setLoggedIn(false);
    setUsername(""); setPassword(""); setError(null);
    localStorage.removeItem("phmds_active_session");
  };

  if (!loggedIn) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-purple-950 flex flex-col items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-purple-500/6 rounded-full blur-3xl pointer-events-none" />
        <div className="mb-8 text-center z-10">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-purple-500 to-purple-700 text-white shadow-2xl shadow-purple-500/20">
            <Shield className="h-8 w-8" />
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight">PHMDS Admin</h1>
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
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Shield className="h-3 w-3" /> Username
                </label>
                <input type="text" required placeholder="e.g. admin" value={username}
                  onChange={e => setUsername(e.target.value)}
                  className="w-full bg-slate-950/60 border border-slate-700 text-slate-100 rounded-xl px-4 py-3 text-sm focus:border-purple-500 focus:outline-none transition-colors placeholder:text-slate-600" />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Key className="h-3 w-3" /> Password
                </label>
                <input type="password" required placeholder="Enter password" value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full bg-slate-950/60 border border-slate-700 text-slate-100 rounded-xl px-4 py-3 text-sm focus:border-purple-500 focus:outline-none transition-colors placeholder:text-slate-600" />
              </div>
              <Button type="submit" className="w-full bg-purple-600 hover:bg-purple-700 font-bold text-xs py-3 flex items-center justify-center gap-1.5">
                <LogIn className="h-3.5 w-3.5" /> Login as Admin
              </Button>
            </form>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white shadow-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-purple-500 to-purple-700 text-white shadow-md">
              <Stethoscope className="h-4.5 w-4.5" />
            </div>
            <div>
              <span className="font-extrabold text-sm text-slate-900 tracking-tight block">PHMDS</span>
              <span className="text-[8px] font-bold text-purple-600 uppercase tracking-wider block mt-[-2px]">Admin Control Panel</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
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
            <button onClick={() => setIsDrawerOpen(!isDrawerOpen)}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 text-xs font-bold text-slate-700 transition-colors shadow-xs cursor-pointer">
              <Sliders className="h-3.5 w-3.5 text-purple-600 animate-pulse" />
              <span className="hidden sm:inline">Simulate</span>
            </button>
            <Button variant="ghost" onClick={handleLogout}
              className="py-1 h-8 text-xs font-bold border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-1.5">
              <LogOut className="h-3.5 w-3.5 text-slate-400" /> Log Out
            </Button>
          </div>
        </div>
      </header>
      <main className="flex-1">
        {adminView === "panel" && (
          <div className="p-4 lg:p-6">
            <AdminPanel currentSessionId={session?.id || null} onResetSession={() => {
              setSession(null);
              localStorage.removeItem("phmds_active_session");
            }} />
          </div>
        )}
        {adminView === "dual" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 h-[calc(100vh-57px)] overflow-hidden">
            <div className="h-full overflow-y-auto bg-white flex flex-col">
              <div className="sticky top-0 z-10 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white text-center py-2.5 shadow-md">
                <span className="text-[10px] font-black uppercase tracking-widest"> Patient Intake Panel</span>
              </div>
              <div className="flex-1 p-4">
                {/* PatientPortal rendered via AdminPanel or directly */}
                <p className="text-xs text-slate-400 text-center mt-8">Dual view is available when both panels are active.</p>
              </div>
            </div>
            <div className="h-full overflow-y-auto bg-slate-50 flex flex-col">
              <div className="sticky top-0 z-10 bg-gradient-to-r from-emerald-600 to-emerald-700 text-white text-center py-2.5 shadow-md">
                <span className="text-[10px] font-black uppercase tracking-widest">🩺 Physician Console</span>
              </div>
              <div className="flex-1 p-4">
                <p className="text-xs text-slate-400 text-center mt-8">Dual view is available when both panels are active.</p>
              </div>
            </div>
          </div>
        )}
      </main>
      {isDrawerOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs" onClick={() => setIsDrawerOpen(false)} />
          <div className="fixed top-0 right-0 bottom-0 z-50 w-full sm:max-w-2xl bg-slate-50 shadow-2xl border-l border-slate-200 overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10 shadow-xs">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Sliders className="h-4.5 w-4.5 text-purple-600 animate-pulse" /> Live Simulator Console
                </h2>
                <p className="text-[10px] text-slate-400 font-semibold mt-0.5 uppercase">Firebase Vitals · Network · Outbreak Overrides</p>
              </div>
              <button onClick={() => setIsDrawerOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="py-2">
              <AdminPanel currentSessionId={session?.id || null} onResetSession={() => {
                setSession(null);
                localStorage.removeItem("phmds_active_session");
              }} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
