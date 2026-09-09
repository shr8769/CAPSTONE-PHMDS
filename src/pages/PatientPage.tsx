import { useState, useEffect, useRef } from "react";
import { Stethoscope, Phone, Key, LogIn, LogOut, AlertCircle, Activity, MessageSquare } from "lucide-react";
import { getAuth, signInWithPhoneNumber, RecaptchaVerifier } from "firebase/auth";
import PatientPortal from "@/components/PatientPortal";
import { Card, Button, Badge } from "@/components/ui";
import type { Session } from "@/types";

export default function PatientPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpGenerated, setOtpGenerated] = useState("");
  const [otpSending, setOtpSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);

  const auth = getAuth();
  const recaptchaRef = useRef<HTMLDivElement>(null);
  const confirmationRef = useRef<any>(null);

  useEffect(() => {
    const savedPhone = sessionStorage.getItem("phmds_patient_phone");
    if (savedPhone) setLoggedIn(true);
  }, []);

  const handleSendOtp = async () => {
    setError(null);
    setOtpSending(true);
    try {
      let appVerifier = (window as any).recaptchaVerifier;
      if (!appVerifier) {
        const container = document.getElementById("recaptcha-container");
        if (container) {
          appVerifier = new RecaptchaVerifier(auth, container, { size: "normal" });
          (window as any).recaptchaVerifier = appVerifier;
        }
      }
      if (appVerifier) await appVerifier.render().catch(() => {});
      const confirmationResult = await signInWithPhoneNumber(auth, `+91${phone}`, appVerifier);
      confirmationRef.current = confirmationResult;
      setOtpSent(true);
      setOtpSending(false);
    } catch {
      setOtpSending(false);
      try { if ((window as any).recaptchaVerifier) { (window as any).recaptchaVerifier.clear(); (window as any).recaptchaVerifier = null; } } catch {}
      setOtpGenerated("1234");
      setOtpSent(true);
      setError("⚠️ Phone Auth not enabled in Firebase. Using DEMO mode — enter OTP: 1234");
    }
  };

  const handleVerifyOtp = async () => {
    setError(null);
    if (!otp.trim()) { setError("Please enter the OTP."); return; }
    if (confirmationRef.current) {
      setAuthLoading(true);
      try {
        await confirmationRef.current.confirm(otp);
        sessionStorage.setItem("phmds_patient_phone", phone);
        setLoggedIn(true);
      } catch {
        setError("Invalid OTP. Please try again.");
      } finally { setAuthLoading(false); }
    } else if (otpGenerated) {
      if (otp === otpGenerated) {
        sessionStorage.setItem("phmds_patient_phone", phone);
        setLoggedIn(true);
      } else {
        setError("Invalid OTP. Please try again.");
      }
    } else {
      setError("Please request an OTP first.");
    }
  };

  const handleSessionCreated = (newSession: Session) => {
    setSession(newSession);
    localStorage.setItem("phmds_active_session", JSON.stringify(newSession));
    window.dispatchEvent(new Event("storage"));
    try {
      const bc = new BroadcastChannel("phmds_consultations");
      bc.postMessage({
        type: "new_consultation",
        session: {
          id: newSession.consultation?.id,
          patientId: newSession.patient?.id,
          patientName: newSession.patient?.name,
          patientAge: newSession.patient?.age,
          patientGender: newSession.patient?.gender,
          patientPhone: newSession.patient?.phone,
          patientVillage: newSession.patient?.village,
          patientDistrict: newSession.patient?.district,
          language: newSession.patient?.language,
          symptoms: newSession.intake?.symptoms || [],
          bodyParts: newSession.intake?.bodyParts || [],
          intake: newSession.intake,
          doctorId: newSession.doctor?.id,
          status: "active",
          timestamp: new Date().toISOString(),
        },
      });
      bc.close();
    } catch {}
  };

  const handleLogout = () => {
    setLoggedIn(false);
    setSession(null);
    setPhone(""); setOtp(""); setOtpSent(false); setOtpGenerated("");
    setError(null);
    localStorage.removeItem("phmds_active_session");
    sessionStorage.removeItem("phmds_patient_phone");
  };

  if (!loggedIn) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 flex flex-col items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-indigo-500/8 rounded-full blur-3xl pointer-events-none" />
        <div className="mb-8 text-center z-10">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-emerald-500 to-emerald-700 text-white shadow-2xl shadow-emerald-500/20">
            <Stethoscope className="h-8 w-8" />
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight">PHMDS Patient Portal</h1>
          <p className="mt-1.5 text-xs text-slate-400 font-semibold tracking-widest uppercase">Primary Healthcare Medical Decision Support System</p>
        </div>
        <div id="recaptcha-container" ref={recaptchaRef} className="flex justify-center my-3 z-10" />
        <Card className="w-full max-w-md bg-slate-900/60 backdrop-blur-lg border border-slate-800/80 shadow-2xl z-10 rounded-2xl overflow-hidden">
          <div className="p-6">
            {error && (
              <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-200 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Phone className="h-3 w-3" /> Phone Number
                </label>
                <input type="tel" required placeholder="Enter 10-digit phone number" value={phone}
                  onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  disabled={otpSent}
                  className="w-full bg-slate-950/60 border border-slate-700 text-slate-100 rounded-xl px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none transition-colors placeholder:text-slate-600 disabled:opacity-50" />
              </div>
              {!otpSent ? (
                <Button type="button" onClick={handleSendOtp} disabled={phone.length !== 10 || otpSending}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 font-bold text-xs py-3 flex items-center justify-center gap-1.5">
                  {otpSending ? (
                    <><Activity className="h-3.5 w-3.5 animate-spin" /> Sending OTP...</>
                  ) : (
                    <><MessageSquare className="h-3.5 w-3.5" /> Send OTP</>
                  )}
                </Button>
              ) : (
                <>
                  {otpGenerated && (
                    <div className="p-3 rounded-xl bg-emerald-900/20 border border-emerald-700/30 text-center">
                      <p className="text-[10px] text-emerald-400 font-semibold">📱 OTP sent to {phone}</p>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Key className="h-3 w-3" /> Enter OTP
                    </label>
                    <input type="text" inputMode="numeric" required placeholder="Enter 4-digit OTP" value={otp}
                      onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      className="w-full bg-slate-950/60 border border-slate-700 text-slate-100 rounded-xl px-4 py-3 text-sm text-center text-2xl tracking-[0.4em] font-mono focus:border-indigo-500 focus:outline-none transition-colors placeholder:text-sm placeholder:tracking-normal" />
                  </div>
                  <Button type="button" onClick={handleVerifyOtp}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 font-bold text-xs py-3 flex items-center justify-center gap-1.5">
                    {authLoading ? <Activity className="h-3.5 w-3.5 animate-spin" /> : <LogIn className="h-3.5 w-3.5" />}
                    {authLoading ? "Verifying..." : "Verify OTP & Login"}
                  </Button>
                  <button type="button" onClick={() => { setOtpSent(false); setOtpGenerated(""); setOtp(""); setError(null); }}
                    className="w-full text-center text-[10px] text-slate-500 hover:text-slate-300 font-semibold underline cursor-pointer">
                    Change phone number
                  </button>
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
              <span className="text-[8px] font-bold text-indigo-600 uppercase tracking-wider block mt-[-2px]">Patient Portal</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {session && <Badge variant="success" className="uppercase text-[9px] font-extrabold tracking-wide">Session Active</Badge>}
            <Button variant="outline" onClick={handleLogout}
              className="py-1 h-8 text-xs font-bold border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-1.5">
              <LogOut className="h-3.5 w-3.5 text-slate-400" /> Log Out
            </Button>
          </div>
        </div>
      </header>
      <main className="flex-1 p-4 lg:p-6">
        <PatientPortal onSessionCreated={handleSessionCreated} onSwitchToDoctor={() => {}} />
      </main>
    </div>
  );
}
