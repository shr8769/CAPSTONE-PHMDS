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
      <div
        className="min-h-screen flex flex-col lg:flex-row"
        style={{ backgroundColor: 'var(--color-bg)', fontFamily: 'var(--font-body)' }}
      >
        {/* ── Left panel — branding + context ──────────────────────────────── */}
        <div
          className="hidden lg:flex flex-col justify-between p-12 flex-1"
          style={{
            backgroundColor: 'var(--color-text-primary)',
            color: 'var(--color-bg)',
          }}
        >
          {/* Top: wordmark */}
          <div className="flex items-center gap-3">
            <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect x="14" y="2" width="4" height="28" rx="2" fill="var(--color-bg)" />
              <rect x="2" y="14" width="28" height="4" rx="2" fill="var(--color-bg)" />
              <circle cx="16" cy="16" r="5" fill="var(--color-accent)" />
            </svg>
            <span
              className="text-lg font-semibold tracking-tight"
              style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-bg)' }}
            >
              PHMDS
            </span>
          </div>

          {/* Middle: headline + descriptor */}
          <div className="flex flex-col gap-6">
            <div
              className="w-8 h-0.5"
              style={{ backgroundColor: 'var(--color-accent)' }}
              aria-hidden="true"
            />
            <h1
              className="text-3xl lg:text-4xl font-semibold leading-snug"
              style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-bg)' }}
            >
              Physician Portal
            </h1>
            <p
              className="text-base leading-relaxed max-w-xs"
              style={{ color: 'rgba(247,244,238,0.65)' }}
            >
              Access dual-stream consultations, live IoT vitals, AI-assisted intake summaries, and digital prescriptions — all in one panel.
            </p>

            {/* Capability chips — quiet, no neon */}
            <div className="flex flex-col gap-3 mt-4">
              {[
                { icon: <Shield className="w-4 h-4 shrink-0" />, label: 'Secure UID-based access' },
                { icon: <Activity className="w-4 h-4 shrink-0" />, label: 'Live vitals from IoT edge device' },
                { icon: <Stethoscope className="w-4 h-4 shrink-0" />, label: 'Dual-stream WebRTC consultation' },
              ].map(({ icon, label }) => (
                <div
                  key={label}
                  className="flex items-center gap-3 text-sm"
                  style={{ color: 'rgba(247,244,238,0.75)' }}
                >
                  <span style={{ color: 'var(--color-accent)' }}>{icon}</span>
                  {label}
                </div>
              ))}
            </div>
          </div>

          {/* Bottom: footnote */}
          <p className="text-xs" style={{ color: 'rgba(247,244,238,0.35)' }}>
            Each device authenticates independently via UID token.
          </p>
        </div>

        {/* ── Right panel — login / register form ──────────────────────────── */}
        <div
          className="flex flex-1 flex-col items-center justify-center p-6 lg:p-16"
          style={{ backgroundColor: 'var(--color-bg)' }}
        >
          {/* Mobile wordmark */}
          <div className="flex lg:hidden items-center gap-3 mb-10">
            <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect x="14" y="2" width="4" height="28" rx="2" fill="var(--color-text-primary)" />
              <rect x="2" y="14" width="28" height="4" rx="2" fill="var(--color-text-primary)" />
              <circle cx="16" cy="16" r="5" fill="var(--color-accent)" />
            </svg>
            <span
              className="text-xl font-semibold"
              style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-text-primary)' }}
            >
              PHMDS
            </span>
          </div>

          <div className="w-full max-w-sm flex flex-col gap-8">
            {/* Form header */}
            <div className="flex flex-col gap-2">
              <h2
                className="text-2xl font-semibold"
                style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-text-primary)' }}
              >
                {mode === 'login' ? 'Sign in to your account' : 'Register as a physician'}
              </h2>
              <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
                {mode === 'login'
                  ? 'Enter your Doctor UID token to continue.'
                  : 'Create an account and receive your UID token.'}
              </p>
            </div>

            {/* Mode toggle — plain underline tabs, not pill buttons */}
            <div
              className="flex gap-0"
              style={{ borderBottom: '1px solid var(--color-border)' }}
              role="tablist"
            >
              {(['login', 'register'] as const).map((m) => (
                <button
                  key={m}
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => { setMode(m); setError(null); }}
                  className="pb-3 pr-6 text-sm font-medium transition-colors"
                  style={{
                    color: mode === m ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                    borderBottom: mode === m ? '2px solid var(--color-accent)' : '2px solid transparent',
                    marginBottom: '-1px',
                    background: 'none',
                    border: 'none',
                    borderBottomStyle: 'solid',
                    borderBottomWidth: '2px',
                    borderBottomColor: mode === m ? 'var(--color-accent)' : 'transparent',
                    cursor: 'pointer',
                    fontFamily: 'var(--font-body)',
                  }}
                >
                  {m === 'login' ? 'Log in' : 'Register'}
                </button>
              ))}
            </div>

            {/* Error state */}
            {error && (
              <div
                className="flex items-start gap-2.5 p-3 text-sm rounded-lg"
                style={{
                  backgroundColor: 'rgba(196,98,45,0.08)',
                  border: '1px solid rgba(196,98,45,0.25)',
                  color: 'var(--color-accent)',
                }}
                role="alert"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* ── Login form ── */}
            {mode === 'login' ? (
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                  <label
                    className="text-sm font-medium flex items-center gap-1.5"
                    style={{ color: 'var(--color-text-body)' }}
                  >
                    <Key className="h-3.5 w-3.5" style={{ color: 'var(--color-text-muted)' }} />
                    Doctor UID Token
                  </label>
                  <input
                    id="doctor-uid-input"
                    type="text"
                    required
                    placeholder="e.g. DR-4192"
                    value={uid}
                    onChange={e => setUid(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleLogin()}
                    className="w-full font-mono text-center tracking-widest uppercase text-base transition-colors"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      border: '1px solid var(--color-border)',
                      borderRadius: '8px',
                      padding: '12px 16px',
                      color: 'var(--color-text-primary)',
                      outline: 'none',
                      fontFamily: 'monospace',
                    }}
                    onFocus={e => (e.currentTarget.style.borderColor = 'var(--color-text-primary)')}
                    onBlur={e => (e.currentTarget.style.borderColor = 'var(--color-border)')}
                  />
                </div>

                <button
                  id="doctor-login-btn"
                  onClick={handleLogin}
                  disabled={loginLoading}
                  className="w-full flex items-center justify-center gap-2 font-semibold text-sm transition-all"
                  style={{
                    backgroundColor: loginLoading ? 'var(--color-accent-hover)' : 'var(--color-accent)',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '13px 24px',
                    cursor: loginLoading ? 'not-allowed' : 'pointer',
                    opacity: loginLoading ? 0.8 : 1,
                    fontFamily: 'var(--font-body)',
                  }}
                  onMouseEnter={e => { if (!loginLoading) e.currentTarget.style.backgroundColor = 'var(--color-accent-hover)'; }}
                  onMouseLeave={e => { if (!loginLoading) e.currentTarget.style.backgroundColor = 'var(--color-accent)'; }}
                >
                  {loginLoading ? <Activity className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                  {loginLoading ? 'Verifying…' : 'Sign in'}
                </button>
              </div>

            ) : (
              /* ── Register form ── */
              <div className="flex flex-col gap-5">
                {/* Full name */}
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-medium" style={{ color: 'var(--color-text-body)' }}>
                    Full name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dr. Priya Sharma"
                    value={newName}
                    onChange={e => setNewName(e.target.value)}
                    className="w-full text-sm transition-colors"
                    style={{
                      backgroundColor: 'var(--color-surface)',
                      border: '1px solid var(--color-border)',
                      borderRadius: '8px',
                      padding: '12px 16px',
                      color: 'var(--color-text-primary)',
                      outline: 'none',
                      fontFamily: 'var(--font-body)',
                    }}
                    onFocus={e => (e.currentTarget.style.borderColor = 'var(--color-text-primary)')}
                    onBlur={e => (e.currentTarget.style.borderColor = 'var(--color-border)')}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Specialty */}
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium" style={{ color: 'var(--color-text-body)' }}>
                      Specialty
                    </label>
                    <select
                      value={newSpecialty}
                      onChange={e => setNewSpecialty(e.target.value)}
                      className="text-sm transition-colors"
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        border: '1px solid var(--color-border)',
                        borderRadius: '8px',
                        padding: '12px 16px',
                        color: 'var(--color-text-primary)',
                        outline: 'none',
                        fontFamily: 'var(--font-body)',
                        width: '100%',
                      }}
                      onFocus={e => (e.currentTarget.style.borderColor = 'var(--color-text-primary)')}
                      onBlur={e => (e.currentTarget.style.borderColor = 'var(--color-border)')}
                    >
                      <option>Dermatologist</option>
                      <option>General Physician</option>
                      <option>Pediatrician</option>
                      <option>Cardiologist</option>
                    </select>
                  </div>

                  {/* Experience */}
                  <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium" style={{ color: 'var(--color-text-body)' }}>
                      Experience (yrs)
                    </label>
                    <input
                      type="number"
                      value={newExperience}
                      onChange={e => setNewExperience(Number(e.target.value))}
                      className="text-sm transition-colors"
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        border: '1px solid var(--color-border)',
                        borderRadius: '8px',
                        padding: '12px 16px',
                        color: 'var(--color-text-primary)',
                        outline: 'none',
                        fontFamily: 'var(--font-body)',
                        width: '100%',
                      }}
                      onFocus={e => (e.currentTarget.style.borderColor = 'var(--color-text-primary)')}
                      onBlur={e => (e.currentTarget.style.borderColor = 'var(--color-border)')}
                    />
                  </div>
                </div>

                {/* Success state */}
                {createdUid ? (
                  <div
                    className="flex flex-col gap-2 p-4 rounded-lg text-sm"
                    style={{
                      backgroundColor: 'rgba(27,58,52,0.07)',
                      border: '1px solid var(--color-border)',
                      color: 'var(--color-text-primary)',
                    }}
                    role="status"
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      <CheckCircle className="h-4 w-4" style={{ color: 'var(--color-accent)' }} />
                      Account created
                    </div>
                    <p style={{ color: 'var(--color-text-muted)' }}>
                      Your UID:{' '}
                      <span
                        className="font-mono font-bold tracking-widest"
                        style={{ color: 'var(--color-text-primary)' }}
                      >
                        {createdUid}
                      </span>
                    </p>
                    <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                      Signing you in automatically…
                    </p>
                  </div>
                ) : (
                  <button
                    id="doctor-register-btn"
                    onClick={handleRegister}
                    disabled={regLoading}
                    className="w-full flex items-center justify-center gap-2 font-semibold text-sm transition-all"
                    style={{
                      backgroundColor: regLoading ? 'var(--color-accent-hover)' : 'var(--color-accent)',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '8px',
                      padding: '13px 24px',
                      cursor: regLoading ? 'not-allowed' : 'pointer',
                      opacity: regLoading ? 0.8 : 1,
                      fontFamily: 'var(--font-body)',
                    }}
                    onMouseEnter={e => { if (!regLoading) e.currentTarget.style.backgroundColor = 'var(--color-accent-hover)'; }}
                    onMouseLeave={e => { if (!regLoading) e.currentTarget.style.backgroundColor = 'var(--color-accent)'; }}
                  >
                    {regLoading ? <Activity className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                    {regLoading ? 'Registering…' : 'Register & get UID'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--color-bg)' }}>
      {/* Post-login portal header — aligned to master design system */}
      <header
        className="sticky top-0 z-40 flex items-center justify-between px-6 py-4 backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--color-bg) 92%, transparent)',
          borderBottom: '1px solid var(--color-border)',
        }}
      >
        <div className="flex items-center gap-3">
          <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <rect x="14" y="2" width="4" height="28" rx="2" fill="var(--color-text-primary)" />
            <rect x="2" y="14" width="28" height="4" rx="2" fill="var(--color-text-primary)" />
            <circle cx="16" cy="16" r="5" fill="var(--color-accent)" />
          </svg>
          <div>
            <span
              className="font-semibold text-sm tracking-tight block"
              style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-text-primary)' }}
            >
              PHMDS
            </span>
            <span
              className="text-xs block"
              style={{ color: 'var(--color-text-muted)', fontFamily: 'var(--font-body)' }}
            >
              Physician Portal
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {session && (
            <span
              className="hidden sm:inline text-xs font-medium px-2.5 py-1 rounded-full"
              style={{
                backgroundColor: 'rgba(27,58,52,0.08)',
                color: 'var(--color-text-primary)',
                border: '1px solid var(--color-border)',
                fontFamily: 'var(--font-body)',
              }}
            >
              Session active
            </span>
          )}
          <button
            id="doctor-logout-btn"
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-sm font-medium transition-colors"
            style={{
              color: 'var(--color-text-muted)',
              backgroundColor: 'transparent',
              border: '1px solid var(--color-border)',
              borderRadius: '6px',
              padding: '6px 14px',
              cursor: 'pointer',
              fontFamily: 'var(--font-body)',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.color = 'var(--color-text-primary)';
              e.currentTarget.style.backgroundColor = 'var(--color-surface-muted)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.color = 'var(--color-text-muted)';
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            <LogOut className="h-3.5 w-3.5" />
            Log out
          </button>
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
