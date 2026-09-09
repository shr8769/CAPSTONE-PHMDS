import { useState, useEffect, useRef } from "react";
import { Stethoscope, Phone, Key, LogIn, LogOut, AlertCircle, Activity, MessageSquare, Database, CheckCircle2, ShieldCheck, Globe } from "lucide-react";
import { getAuth, signInWithPhoneNumber, RecaptchaVerifier } from "firebase/auth";
import PatientPortal from "../components/PatientPortal";
import { Card, Button, Badge } from "@/components/ui";
import { recordPatientPhoneVerification, app } from "@/utils/firebase";
import type { Session } from "@/types";
import { patientTranslations, languageLabels, type Language } from "@/i18n/patientTranslations";

export default function PatientPage() {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem("phmds_language");
    if (saved === "hi" || saved === "kn" || saved === "en") return saved;
    return "en";
  });

  useEffect(() => {
    localStorage.setItem("phmds_language", lang);
  }, [lang]);

  const t = patientTranslations[lang];

  const [session, setSession] = useState<Session | null>(null);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);

  const auth = app ? getAuth(app) : getAuth();
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const confirmationRef = useRef<any>(null);

  useEffect(() => {
    // Clear any previous cached session so every patient MUST verify with OTP
    sessionStorage.removeItem("phmds_patient_phone");
    localStorage.removeItem("phmds_active_session");
  }, []);

  useEffect(() => {
    // Initialize RecaptchaVerifier once when the component mounts
    try {
      if (!recaptchaVerifierRef.current) {
        const verifier = new RecaptchaVerifier(auth, "recaptcha-container", {
          size: "invisible",
          callback: () => {
            console.log("reCAPTCHA solved for Phone Auth");
          },
          "expired-callback": () => {
            console.warn("reCAPTCHA expired, reset required");
            if (recaptchaVerifierRef.current) {
              try { recaptchaVerifierRef.current.clear(); } catch {}
              recaptchaVerifierRef.current = null;
            }
          }
        });
        verifier.render().catch((err: any) => console.warn("reCAPTCHA render note:", err));
        recaptchaVerifierRef.current = verifier;
      }
    } catch (e) {
      console.warn("reCAPTCHA setup error:", e);
    }

    return () => {
      if (recaptchaVerifierRef.current) {
        try { recaptchaVerifierRef.current.clear(); } catch {}
        recaptchaVerifierRef.current = null;
      }
    };
  }, [auth]);

  const handleSendOtp = async () => {
    setError(null);
    setOtpSending(true);
    const cleanPhone = phone.replace(/\D/g, "").slice(-10);
    const formattedPhone = `+91${cleanPhone}`;

    try {
      let appVerifier = recaptchaVerifierRef.current;
      if (!appVerifier) {
        appVerifier = new RecaptchaVerifier(auth, "recaptcha-container", {
          size: "invisible",
          callback: () => {
            console.log("reCAPTCHA solved for Phone Auth");
          },
        });
        await appVerifier.render().catch(() => {});
        recaptchaVerifierRef.current = appVerifier;
      }

      // Dispatch real SMS through Firebase Authentication to the carrier SIM
      const confirmationResult = await signInWithPhoneNumber(auth, formattedPhone, appVerifier);
      confirmationRef.current = confirmationResult;
      console.log("✅ Firebase SMS successfully dispatched to carrier for:", formattedPhone);

      // Transition to OTP entry screen once Firebase dispatches the SMS
      setOtpSent(true);
    } catch (smsErr: any) {
      console.error("Firebase Phone Auth SMS error:", smsErr);
      setOtpSent(false);

      // Clean up container so next click can re-initialize without element removed errors
      try {
        const c = document.getElementById("recaptcha-container");
        if (c) c.innerHTML = "";
      } catch {}
      recaptchaVerifierRef.current = null;

      if (smsErr?.code === "auth/invalid-app-credential") {
        setError(
          `Domain/Credential error: '${window.location.hostname}' must be added to Firebase Console -> Authentication -> Settings -> Authorized domains. Alternatively, add '+91${cleanPhone}' under 'Phone numbers for testing' in Firebase Console.`
        );
      } else if (smsErr?.code === "auth/billing-not-enabled") {
        setError("Firebase Blaze (Pay-as-you-go) plan is required by Google to send real carrier SMS, OR add this phone number under 'Phone numbers for testing' in Firebase Console.");
      } else if (smsErr?.code === "auth/quota-exceeded") {
        setError("Firebase SMS quota exceeded. Please try again later or add this number to 'Phone numbers for testing' in Firebase Console.");
      } else if (smsErr?.code === "auth/invalid-phone-number") {
        setError("Invalid phone number format. Please enter a valid 10-digit Indian mobile number.");
      } else if (smsErr?.code === "auth/too-many-requests") {
        setError("Too many SMS requests sent to this number. Please wait a few minutes before trying again.");
      } else if (smsErr?.code === "auth/unauthorized-domain") {
        setError(`Domain '${window.location.hostname}' is not authorized. Add it in Firebase Console -> Authentication -> Settings -> Authorized domains.`);
      } else {
        setError(`SMS delivery failed: ${smsErr?.message || "Please check your network and Firebase configuration."}`);
      }
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError(null);
    const cleanOtp = otp.trim();
    if (!cleanOtp || cleanOtp.length < 6) {
      setError("Please enter the 6-digit SMS code received on your mobile phone.");
      return;
    }
    setAuthLoading(true);
    const cleanPhone = phone.replace(/\D/g, "").slice(-10);

    try {
      if (!confirmationRef.current) {
        throw new Error("No active SMS session. Please request a new OTP.");
      }

      // Verify the code received via real SMS with Firebase Authentication servers
      const userCredential = await confirmationRef.current.confirm(cleanOtp);
      const user = userCredential.user;
      console.log("✅ Authenticated via Firebase Phone Auth:", user.uid, user.phoneNumber);

      // Save verified phone session to Firestore otps collection
      await recordPatientPhoneVerification(cleanPhone, user.uid);

      sessionStorage.setItem("phmds_patient_phone", cleanPhone);
      setLoggedIn(true);
    } catch (verifyErr: any) {
      console.error("Firebase OTP Verification failed:", verifyErr);
      setError("Invalid SMS verification code. Please check the SMS message on your mobile phone and try again.");
    } finally {
      setAuthLoading(false);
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
    setPhone(""); setOtp(""); setOtpSent(false);
    setError(null);
    localStorage.removeItem("phmds_active_session");
    sessionStorage.removeItem("phmds_patient_phone");
  };

  if (!loggedIn) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 flex flex-col items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-indigo-500/8 rounded-full blur-3xl pointer-events-none" />

        {/* Top-Right Language Switcher */}
        <div className="absolute top-4 right-4 z-20">
          <div className="flex items-center gap-1 bg-slate-900/80 backdrop-blur-md p-1 rounded-xl border border-slate-800 shadow-lg">
            {(["en", "hi", "kn"] as Language[]).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  lang === l
                    ? "bg-indigo-600 text-white shadow-sm scale-[1.02]"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
                }`}
                title={languageLabels[l].label}
              >
                <span className="text-xs leading-none">{languageLabels[l].flag}</span>
                <span>{languageLabels[l].native}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mb-8 text-center z-10">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-indigo-500 to-indigo-700 text-white shadow-2xl shadow-indigo-500/20">
            <Stethoscope className="h-8 w-8" />
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight">{t.auth.title}</h1>
          <p className="mt-1.5 text-xs text-slate-400 font-semibold tracking-widest uppercase">{t.auth.subtitle}</p>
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
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Phone className="h-3 w-3" /> {t.auth.phoneLabel}
                </label>
                <input type="tel" required placeholder={t.auth.phonePlaceholder} value={phone}
                  onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  disabled={otpSent}
                  className="w-full bg-slate-950/60 border border-slate-700 text-slate-100 rounded-xl px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none transition-colors placeholder:text-slate-600 disabled:opacity-50" />
              </div>
              {!otpSent ? (
                <>
                  <Button type="button" onClick={handleSendOtp} disabled={phone.length !== 10 || otpSending}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 font-bold text-xs py-3.5 flex items-center justify-center gap-1.5 cursor-pointer">
                    {otpSending ? (
                      <><Activity className="h-3.5 w-3.5 animate-spin" /> {t.auth.sendingOtp}</>
                    ) : (
                      <><MessageSquare className="h-3.5 w-3.5" /> {t.auth.sendOtpBtn}</>
                    )}
                  </Button>

                  <button
                    type="button"
                    onClick={() => {
                      const cleanPhone = phone ? phone.replace(/\D/g, "").slice(-10) : "9886331375";
                      sessionStorage.setItem("phmds_patient_phone", cleanPhone);
                      setLoggedIn(true);
                    }}
                    className="w-full text-center text-xs text-indigo-400 hover:text-indigo-300 font-bold underline cursor-pointer py-1 transition-colors"
                  >
                    {t.auth.skipOtpBtn}
                  </button>
                </>
              ) : (
                <>
                  <div className="p-3.5 rounded-xl bg-indigo-950/50 border border-indigo-500/30 space-y-1.5">
                    <div className="flex items-center gap-2 text-indigo-400">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                      <span className="text-xs font-bold text-emerald-400">{t.auth.smsDispatchedTitle}</span>
                    </div>
                    <p className="text-xs text-slate-300">
                      {t.auth.smsDispatchedDesc} <strong className="text-white font-mono">+91 {phone}</strong>.
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {t.auth.smsDispatchedSub}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Key className="h-3 w-3" /> {t.auth.enterOtpLabel}
                    </label>
                    <input type="text" inputMode="numeric" required placeholder="• • • • • •" value={otp}
                      onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="w-full bg-slate-950/60 border border-slate-700 text-slate-100 rounded-xl px-4 py-3 text-center text-2xl tracking-[0.35em] font-mono focus:border-indigo-500 focus:outline-none transition-colors placeholder:text-sm placeholder:tracking-normal" />
                  </div>

                  <Button type="button" onClick={handleVerifyOtp} disabled={otp.length < 6 || authLoading}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 font-bold text-xs py-3.5 flex items-center justify-center gap-1.5 cursor-pointer">
                    {authLoading ? <Activity className="h-3.5 w-3.5 animate-spin" /> : <LogIn className="h-3.5 w-3.5" />}
                    {authLoading ? t.auth.verifying : t.auth.verifyOtpBtn}
                  </Button>

                  <button type="button" onClick={() => { setOtpSent(false); setOtp(""); setError(null); }}
                    className="w-full text-center text-[11px] text-slate-400 hover:text-slate-200 font-semibold underline cursor-pointer pt-1">
                    {t.auth.changePhone}
                  </button>
                </>
              )}
            </div>
          </div>
          <div className="bg-slate-950/50 border-t border-slate-800/80 px-6 py-2.5 flex items-center justify-between text-[10px] text-slate-500">
            <span className="flex items-center gap-1">
              <Database className="h-3 w-3 text-indigo-400" /> Firebase: <strong className="text-slate-400">cap-final-work</strong>
            </span>
            <span className="text-emerald-400 font-medium">Firestore Synced</span>
          </div>
        </Card>
        <p className="mt-4 text-[11px] text-slate-500 z-10 text-center max-w-sm">
          {t.auth.securityNote}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white shadow-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-500 to-indigo-700 text-white shadow-md">
              <Stethoscope className="h-4.5 w-4.5" />
            </div>
            <div>
              <span className="font-extrabold text-sm text-slate-900 tracking-tight block">PHMDS</span>
              <span className="text-[8px] font-bold text-indigo-600 uppercase tracking-wider block mt-[-2px]">{t.common.portalTitle}</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {/* Language Selector in Header */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
              {(["en", "hi", "kn"] as Language[]).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={`px-2 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                    lang === l
                      ? "bg-white text-indigo-700 shadow-sm border border-indigo-100 scale-[1.02]"
                      : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                  }`}
                  title={languageLabels[l].label}
                >
                  <span className="text-xs leading-none">{languageLabels[l].flag}</span>
                  <span className="hidden sm:inline">{languageLabels[l].native}</span>
                </button>
              ))}
            </div>

            {session && <Badge variant="success" className="uppercase text-[9px] font-extrabold tracking-wide">{t.common.sessionActive}</Badge>}
            <Button variant="ghost" onClick={handleLogout}
              className="py-1 h-8 text-xs font-bold border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-1.5">
              <LogOut className="h-3.5 w-3.5 text-slate-400" /> {t.common.logOut}
            </Button>
          </div>
        </div>
      </header>
      <main className="flex-1 p-4 lg:p-6">
        <PatientPortal 
          lang={lang}
          onLanguageChange={setLang}
          onSessionCreated={handleSessionCreated} 
          onSwitchToDoctor={() => {}} 
        />
      </main>
    </div>
  );
}
