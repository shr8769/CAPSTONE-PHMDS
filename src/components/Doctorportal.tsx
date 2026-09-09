import { useState, useEffect, useRef } from "react";
import { 
  Stethoscope, 
  Activity, 
  ClipboardList, 
  LogIn,
  CheckCircle2,
  XCircle,
  Upload,
  FileText,
  Scan,
  Pill,
  Camera,
  Video,
  ShieldCheck,
  ChevronRight,
  Sparkles,
  Maximize2,
  Minimize2,
  Mic,
  MicOff,
  VideoOff,
  Layers,
  ZoomIn,
  Grid,
  Sun,
  Eye,
  Clock,
  Search,
  User,
  Heart,
  Plus,
  Trash2,
  Printer,
  Check,
  Volume2,
  Wifi,
  Lock,
} from "lucide-react";
import { Card, Button, Badge } from "@/components/ui";
import { extractMedicinesFromImage, OcrResult } from "@/utils/geminiOcr";
import { 
  checkDoctorAuthentication, 
  listenToLiveConsultations, 
  updateConsultationStatus, 
  fetchConsultationsByDoctor,
  createConsultationRequest,
  updateConsultationPrescription
} from "@/utils/firebase";

import PrescriptionPanel from "./PrescriptionPanel";
import { useWebRTC } from "@/webrtc/useWebRTC";
import PatientVitalsView from "./PatientVitalsView";
import LiveFrameFeed from "./LiveFrameFeed";
import RAGBotPopup from "./RAGBotPopup";
import type { Session, Prescription } from "@/types";
import { maskPhone } from "@/utils/rbac";

interface DoctorPortalProps {
  doctorUid?: string;
  session?: Session;
  onEndSession?: () => void;
}

// Hook for WebRTC Remote Video (Doctor viewing Patient's Camera)
function RemoteWebcamView({ patientName, consultationId }: { patientName: string, consultationId: string }) {
  const { remoteStream, connectionState, joinCall, endCall } = useWebRTC(consultationId, "doctor");
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    // Automatically attempt to join the call when the view mounts
    if (connectionState === "disconnected") {
      joinCall();
    }
    return () => {
      endCall();
    };
  }, [joinCall, endCall, connectionState]);

  useEffect(() => {
    if (videoRef.current && remoteStream) {
      videoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  return (
    <>
      {remoteStream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center justify-center w-full h-full bg-slate-900 z-0">
          <Activity className="h-10 w-10 text-slate-500 mb-4 animate-pulse" />
          <p className="text-sm font-medium text-slate-400">Waiting for Patient WebRTC connection...</p>
          <p className="text-xs text-slate-500 mt-1 uppercase tracking-widest">{connectionState}</p>
        </div>
      )}
      <div className="absolute bottom-4 left-4 bg-slate-900/80 backdrop-blur border border-slate-700 px-3 py-1.5 rounded-lg z-10">
        <span className="text-xs font-bold text-slate-200">{patientName}</span>
      </div>
      <div className="absolute top-4 left-4 bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-1.5 z-10">
        <div className={`w-1.5 h-1.5 rounded-full ${connectionState === 'connected' ? 'bg-emerald-400' : 'bg-amber-400'} animate-pulse`} />
        WebRTC Patient Cam
      </div>
    </>
  );
}

export default function DoctorPortal({ doctorUid, session: propSession, onEndSession }: DoctorPortalProps) {
  const [inputToken, setInputToken] = useState("");
  const [currentDoctor, setCurrentDoctor] = useState<any>(null);
  const [liveConsultationQueue, setLiveConsultationQueue] = useState<any[]>([]);
  const [activeConsultation, setActiveConsultation] = useState<any | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [latestPrescription, setLatestPrescription] = useState<Prescription | null>(null);
  const [patientHistory, setPatientHistory] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [activePanel, setActivePanel] = useState<ActivePanel>("ai-camera");
  const [searchQueue, setSearchQueue] = useState("");
  const [isSystemLocked, setIsSystemLocked] = useState(true);

  // Clinical HUD interactive states
  const [zoomLevel, setZoomLevel] = useState<1 | 2 | 4>(1);
  const [showGrid, setShowGrid] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [frozenFrame, setFrozenFrame] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [cameraSource, setCameraSource] = useState<"ai-macro" | "patient-cam">("ai-macro");
  const [sessionTimer, setSessionTimer] = useState(0);

  // OCR Upload States
  const [ocrJobId, setOcrJobId] = useState<string | null>(null);
  const [ocrImage, setOcrImage] = useState<string | null>(null);
  const [ocrStatus, setOcrStatus] = useState<"idle" | "uploading" | "scanning" | "completed" | "failed">("idle");
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
  const [confirmedOcrResult, setConfirmedOcrResult] = useState<OcrResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Consultation Session Timer
  useEffect(() => {
    let interval: any;
    if (activeConsultation) {
      interval = setInterval(() => {
        setSessionTimer((prev) => prev + 1);
      }, 1000);
    } else {
      setSessionTimer(0);
    }
    return () => clearInterval(interval);
  }, [activeConsultation]);

  // Auto-authenticate when doctorUid is provided
  useEffect(() => {
    if (doctorUid && !currentDoctor) {
      setAuthLoading(true);
      checkDoctorAuthentication(doctorUid, (profile) => {
        if (profile) setCurrentDoctor(profile);
        setAuthLoading(false);
      });
    }
  }, [doctorUid]);

  // Restore from sessionStorage on page refresh
  useEffect(() => {
    if (!doctorUid && !currentDoctor) {
      const savedUid = sessionStorage.getItem("phmds_doctor_uid");
      if (savedUid) {
        setAuthLoading(true);
        checkDoctorAuthentication(savedUid, (profile) => {
          if (profile) setCurrentDoctor(profile);
          setAuthLoading(false);
        });
      }
    }
  }, []);

  // Listen for live consultations from Firebase
  useEffect(() => {
    if (!currentDoctor) return;
    const disconnectStream = listenToLiveConsultations(currentDoctor.id, (incomingQueue) => {
      setLiveConsultationQueue(incomingQueue);
    });
    return () => disconnectStream();
  }, [currentDoctor]);

  // Load patient history from Firebase
  useEffect(() => {
    if (!currentDoctor) return;
    setHistoryLoading(true);
    fetchConsultationsByDoctor(currentDoctor.id)
      .then(data => setPatientHistory(data))
      .catch(() => {})
      .finally(() => setHistoryLoading(false));
  }, [currentDoctor]);

  const verifyDoctorCredentials = () => {
    if (!inputToken.trim()) return alert("Please enter your medical provider UID / Token.");
    setAuthLoading(true);
    checkDoctorAuthentication(inputToken, (profile) => {
      if (profile) {
        setCurrentDoctor(profile);
        sessionStorage.setItem("phmds_doctor_uid", inputToken.trim().toUpperCase());
      } else {
        alert("Authentication failed. Invalid Doctor UID.");
      }
      setAuthLoading(false);
    });
  };

  const handleAccept = (item: any) => {
    updateConsultationStatus(item.id, "in-progress");
    const loaded: any = {
      consultation: { 
        id: item.id, 
        date: new Date().toLocaleDateString(), 
        patientId: item.patientId || `PAT-${Math.floor(1000 + Math.random() * 9000)}`, 
        doctorId: currentDoctor.id, 
        status: "Active" 
      },
      patient: { 
        id: item.patientId || "PAT-8812", 
        name: item.patientName || "Sunita Devi", 
        age: item.patientAge || 34, 
        gender: item.patientGender || "Female", 
        phone: maskPhone(item.patientPhone || "9876543210"),
        language: item.language || "Hindi",
        village: item.patientVillage || "Chandanpur CHC",
        district: item.patientDistrict || "Varanasi",
        registeredDate: new Date().toISOString(),
        bloodGroup: "B+",
        allergies: "Sulfa drugs, Penicillin",
        pulse: "76 bpm",
        bp: "120/80 mmHg",
        spo2: "99%",
        temp: "98.4 °F"
      },
      intake: item.intake || { 
        bodyParts: item.bodyParts || ["Forearm", "Left Dorsal Hand"], 
        symptoms: item.symptoms || ["Severe Itching", "Erythematous rash", "Scaling"] 
      },
      doctor: currentDoctor,
      aiAnalysis: null,
      yolo: null,
      vitals: null,
    };
    setActiveConsultation(loaded);
    setActivePanel("ai-camera");
  };

  const handleReject = (item: any) => {
    updateConsultationStatus(item.id, "completed");
  };

  const handleSimulatePatient = async () => {
    if (!currentDoctor) {
      alert("Please authenticate first by entering a Doctor UID in the top right (e.g. DR-1234).");
      return;
    }
    const dummyPatient = {
      patientId: `PAT-TEST-${Math.floor(Math.random() * 9999)}`,
      patientName: "Test Patient (OCR Demo)",
      patientAge: 45,
      patientGender: "Male",
      patientPhone: "9999999999",
      doctorId: currentDoctor.id,
      intake: {
        symptoms: ["Skin rash", "Itching"],
        bodyParts: ["Arm"]
      },
      status: "active"
    };
    try {
      await createConsultationRequest(dummyPatient);
    } catch (e) {
      console.error(e);
      alert("Failed to create simulated patient.");
    }
  };


  const handleCloseFile = () => {
    if (activeConsultation?.consultation?.id) {
      updateConsultationStatus(activeConsultation.consultation.id, "active");
    }
    setActiveConsultation(null);
    setActivePanel("ai-camera");
  };

  // Handle OCR file upload — calls Gemini directly from browser (no Python worker needed)
  const handleOcrFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setOcrStatus("uploading");
      setOcrError(null);
      setOcrResult(null);

      // Show image preview immediately
      const reader = new FileReader();
      reader.onload = () => setOcrImage(reader.result as string);
      reader.readAsDataURL(file);

      // Switch to scanning state
      setOcrStatus("scanning");

      // Call Gemini Vision directly — results in 3-5 seconds
      const result = await extractMedicinesFromImage(file);

      setOcrResult(result);
      setOcrStatus("completed");

    } catch (err: any) {
      setOcrStatus("failed");
      setOcrError(err.message || "OCR failed. Please try a clearer image.");
    }
  };

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const filteredQueue = liveConsultationQueue.filter((item) =>
    (item.patientName || "").toLowerCase().includes(searchQueue.toLowerCase()) ||
    (item.patientVillage || "").toLowerCase().includes(searchQueue.toLowerCase())
  );

  // --- AUTHENTICATION SCREEN ---
  if (!currentDoctor) {
    return (
      <div
        className="min-h-screen flex items-center justify-center px-4"
        style={{ backgroundColor: 'var(--color-bg)', fontFamily: 'var(--font-body)' }}
      >
        <div
          className="p-8 max-w-md w-full rounded-2xl"
          style={{
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            boxShadow: '0 4px 24px 0 rgba(27,58,52,0.08)',
          }}
        >
          <div className="text-center mb-6">
            <svg width="40" height="40" viewBox="0 0 32 32" fill="none" className="mx-auto mb-4" aria-hidden="true">
              <rect x="14" y="2" width="4" height="28" rx="2" fill="var(--color-text-primary)" />
              <rect x="2" y="14" width="28" height="4" rx="2" fill="var(--color-text-primary)" />
              <circle cx="16" cy="16" r="5" fill="var(--color-accent)" />
            </svg>
            <h2
              className="text-lg font-semibold"
              style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-text-primary)' }}
            >
              Physician Workstation
            </h2>
            <p className="text-xs mt-1" style={{ color: 'var(--color-text-muted)' }}>
              Enter your Doctor UID to access the clinical console.
            </p>
          </div>

          {authLoading ? (
            <div className="flex flex-col items-center justify-center py-6 gap-3">
              <Activity className="h-5 w-5 animate-spin" style={{ color: 'var(--color-accent)' }} />
              <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>Verifying credentials…</span>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div>
                <label
                  className="text-sm font-medium block mb-1.5"
                  style={{ color: 'var(--color-text-body)' }}
                >
                  Doctor UID
                </label>
                <input
                  placeholder="e.g. DR-4192"
                  value={inputToken}
                  onChange={e => setInputToken(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && verifyDoctorCredentials()}
                  className="w-full text-center tracking-widest uppercase font-mono text-sm"
                  style={{
                    backgroundColor: 'var(--color-surface-muted)',
                    border: '1px solid var(--color-border)',
                    borderRadius: '8px',
                    padding: '12px 16px',
                    color: 'var(--color-text-primary)',
                    outline: 'none',
                  }}
                  onFocus={e => (e.currentTarget.style.borderColor = 'var(--color-text-primary)')}
                  onBlur={e => (e.currentTarget.style.borderColor = 'var(--color-border)')}
                />
              </div>

              <button
                onClick={verifyDoctorCredentials}
                className="w-full flex items-center justify-center gap-2 font-semibold text-sm"
                style={{
                  backgroundColor: 'var(--color-accent)',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '13px 24px',
                  cursor: 'pointer',
                  fontFamily: 'var(--font-body)',
                }}
                onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--color-accent-hover)')}
                onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'var(--color-accent)')}
              >
                <LogIn className="h-4 w-4" /> Sign in
              </button>

              <div
                className="pt-3 flex items-center justify-between text-xs"
                style={{ borderTop: '1px solid var(--color-border)', color: 'var(--color-text-muted)' }}
              >
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--color-accent)' }} />
                  HIPAA / DISHA Compliant
                </span>
                <span className="font-mono">v3.8.2</span>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- MAIN CLINICAL WORKSTATION DASHBOARD ---
  return (
    <div
      className="h-[calc(100vh-56px)] flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--color-bg)', color: 'var(--color-text-body)', fontFamily: 'var(--font-body)' }}
    >

      {/* ─── TOP CLINICAL STATUS HEADER ─── */}
      <header
        className="h-12 shrink-0 px-4 flex items-center justify-between z-10"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderBottom: '1px solid var(--color-border)',
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="h-7 w-7 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: 'var(--color-surface-muted)', border: '1px solid var(--color-border)' }}
          >
            <Stethoscope className="w-4 h-4" style={{ color: 'var(--color-text-primary)' }} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold" style={{ color: 'var(--color-text-primary)', fontFamily: 'var(--font-heading)' }}>
                {currentDoctor.name}
              </span>
              <span
                className="text-[10px] px-1.5 rounded font-mono"
                style={{ backgroundColor: 'var(--color-surface-muted)', color: 'var(--color-text-muted)', border: '1px solid var(--color-border)' }}
              >
                {currentDoctor.id}
              </span>
            </div>
            <p className="text-[10px]" style={{ color: 'var(--color-text-muted)' }}>
              {currentDoctor.specialty || "Dermatology"} • Tele-PHMDS Primary Workstation
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {activeConsultation && (
            <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200">
              <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              <span className="text-[11px] font-mono font-semibold text-rose-600">Session: {formatTimer(sessionTimer)}</span>
            </div>
          )}
        </div>
      </header>

      {/* ─── 3-COLUMN WORKSTATION LAYOUT ─── */}
      <div className="flex-1 flex min-h-0 overflow-hidden">

        {/* ══════════════════════════════════════════════════ */}
        {/* LEFT SIDEBAR: Patient Triage & Active Chart EMR   */}
        {/* ══════════════════════════════════════════════════ */}
        <aside
          className="w-[300px] shrink-0 flex flex-col doctor-sidebar overflow-hidden"
          style={{ backgroundColor: 'var(--color-surface)', borderRight: '1px solid var(--color-border)' }}
        >
          
          {/* Active Patient Chart Card (If active) */}
          {activeConsultation ? (
            <div
              className="p-3.5"
              style={{ borderBottom: '1px solid var(--color-border)', backgroundColor: 'var(--color-surface-muted)' }}
            >
              <div className="flex items-center justify-between mb-2">
                <span
                  className="text-[10px] font-semibold flex items-center gap-1.5"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  <User className="w-3.5 h-3.5" style={{ color: 'var(--color-accent)' }} /> Active EMR Chart
                </span>
                <span
                  className="text-[9px] px-1.5 py-0.5 rounded font-medium"
                  style={{ backgroundColor: 'rgba(196,98,45,0.1)', color: 'var(--color-accent)', border: '1px solid rgba(196,98,45,0.25)' }}
                >
                  In Consult
                </span>
              </div>

              <div className="space-y-2">
                <div>
                  <p className="text-xs font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                    {activeConsultation.patient?.name || activeConsultation.patientName || "Test Patient (OCR Demo)"}
                  </p>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                    {activeConsultation.patient?.age || activeConsultation.patientAge || 45} yrs • {activeConsultation.patient?.gender || activeConsultation.patientGender || "Male"} • Chandanpur CHC
                  </p>
                  <p className="text-[10px] font-mono mt-1" style={{ color: 'var(--color-text-muted)' }}>
                    ID: {activeConsultation.consultation?.id || activeConsultation.id || "N/A"}
                  </p>
                </div>

                {/* Vitals Grid */}
                <div
                  className="grid grid-cols-2 gap-1.5 text-[10px] p-2 rounded-lg"
                  style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
                >
                  {[
                    { label: 'BP', value: activeConsultation.patient?.bp || '120/80' },
                    { label: 'SpO2', value: activeConsultation.patient?.spo2 || '99%' },
                    { label: 'Pulse', value: activeConsultation.patient?.pulse || '76 bpm' },
                    { label: 'Temp', value: activeConsultation.patient?.temp || '98.4 °F' },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex justify-between">
                      <span style={{ color: 'var(--color-text-muted)' }}>{label}:</span>
                      <span className="font-mono font-semibold" style={{ color: 'var(--color-text-primary)' }}>{value}</span>
                    </div>
                  ))}
                </div>

                {/* Symptoms */}
                {activeConsultation.intake?.symptoms?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {activeConsultation.intake.symptoms.map((s: string) => (
                      <span
                        key={s}
                        className="text-[9px] px-2 py-0.5 rounded"
                        style={{ backgroundColor: 'var(--color-surface)', color: 'var(--color-text-body)', border: '1px solid var(--color-border)' }}
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  {isSystemLocked ? (
                    <button
                      onClick={() => setIsSystemLocked(false)}
                      className="flex-1 text-[10px] h-7 flex items-center justify-center gap-1.5 font-medium rounded"
                      style={{ backgroundColor: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d', cursor: 'pointer' }}
                    >
                      <Lock className="w-3 h-3" /> Locked — unlock to end
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => { setIsSystemLocked(true); handleCloseFile(); }}
                        className="flex-1 text-[10px] h-7 font-medium rounded transition"
                        style={{ backgroundColor: 'var(--color-surface-muted)', color: 'var(--color-text-body)', border: '1px solid var(--color-border)', cursor: 'pointer' }}
                      >
                        Hold file
                      </button>
                      {onEndSession && (
                        <button
                          onClick={() => {
                            if (activeConsultation?.consultation?.id) {
                              updateConsultationStatus(activeConsultation.consultation.id, "completed");
                            }
                            setActiveConsultation(null);
                            setActivePanel("ai-camera");
                            setIsSystemLocked(true);
                            onEndSession();
                          }}
                          className="flex-1 text-[10px] h-7 text-white font-semibold rounded"
                          style={{ backgroundColor: '#dc2626', border: 'none', cursor: 'pointer' }}
                        >
                          End visit
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3.5" style={{ borderBottom: '1px solid var(--color-border)' }}>
              <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--color-text-muted)' }}>
                <User className="w-4 h-4" />
                <span>No active patient selected</span>
              </div>
              <p className="text-[11px] mt-1" style={{ color: 'var(--color-text-muted)' }}>
                Accept a request below to load patient EHR and vital telemetry.
              </p>
            </div>
          )}

          {/* Search / Triage filter */}
          <div className="p-2.5" style={{ borderBottom: '1px solid var(--color-border)' }}>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5" style={{ color: 'var(--color-text-muted)' }} />
              <input
                type="text"
                placeholder="Filter patient queue…"
                value={searchQueue}
                onChange={(e) => setSearchQueue(e.target.value)}
                className="w-full text-xs rounded-lg pl-8 pr-3 py-1.5 focus:outline-none"
                style={{
                  backgroundColor: 'var(--color-surface-muted)',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-text-body)',
                }}
                onFocus={e => (e.currentTarget.style.borderColor = 'var(--color-text-primary)')}
                onBlur={e => (e.currentTarget.style.borderColor = 'var(--color-border)')}
              />
            </div>
          </div>

          {/* Triage Queue List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-4">
            <div>
              <div className="flex justify-between items-center mb-2">
                <span
                  className="text-[10px] font-semibold flex items-center gap-1.5"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  <ClipboardList className="h-3.5 w-3.5" style={{ color: 'var(--color-accent)' }} />
                  Incoming triage ({filteredQueue.length})
                </span>
                {/* Live Sync badge: signal indicator, keep emerald */}
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                  Live Sync
                </span>
              </div>

              {filteredQueue.length === 0 ? (
                <div
                  className="text-center py-6 px-2 space-y-2 rounded-xl"
                  style={{ border: '1px dashed var(--color-border)', backgroundColor: 'var(--color-surface-muted)' }}
                >
                  <Activity className="h-5 w-5 mx-auto animate-pulse" style={{ color: 'var(--color-text-muted)' }} />
                  <p className="text-[11px] font-medium" style={{ color: 'var(--color-text-body)' }}>No incoming consultations</p>
                  <p className="text-[9px]" style={{ color: 'var(--color-text-muted)' }}>Waiting for patient triage from rural health kiosks…</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredQueue.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl transition space-y-2"
                      style={{ border: '1px solid var(--color-border)', backgroundColor: 'var(--color-surface)' }}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-semibold text-xs" style={{ color: 'var(--color-text-primary)' }}>
                            {item.patientName || "Patient Encounter"}
                          </p>
                          <p className="text-[10px] mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                            {item.patientVillage || item.patientDistrict || "District Sector"} • Age: {item.patientAge || "—"}
                          </p>
                        </div>
                        <span
                          className="text-[8px] px-1.5 py-0.5 rounded font-medium"
                          style={{ backgroundColor: 'rgba(27,58,52,0.07)', color: 'var(--color-text-primary)', border: '1px solid var(--color-border)' }}
                        >
                          Priority 1
                        </span>
                      </div>

                      {item.symptoms?.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {item.symptoms.slice(0, 3).map((s: string) => (
                            <span
                              key={s}
                              className="text-[8px] px-1.5 py-0.5 rounded"
                              style={{ backgroundColor: 'var(--color-surface-muted)', color: 'var(--color-text-body)', border: '1px solid var(--color-border)' }}
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex gap-2 pt-1">
                        <button
                          onClick={() => handleAccept(item)}
                          className="flex-1 text-[10px] h-7 font-semibold rounded flex items-center justify-center gap-1"
                          style={{ backgroundColor: 'var(--color-accent)', color: '#FFF', border: 'none', cursor: 'pointer' }}
                          onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--color-accent-hover)')}
                          onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'var(--color-accent)')}
                        >
                          <CheckCircle2 className="h-3 w-3" /> Accept
                        </button>
                        <button
                          onClick={() => handleReject(item)}
                          className="text-[10px] h-7 px-2 rounded flex items-center justify-center"
                          style={{ backgroundColor: 'var(--color-surface-muted)', color: '#dc2626', border: '1px solid #fecaca', cursor: 'pointer' }}
                        >
                          <XCircle className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Historical Encounters Archive */}
            <div>
              <div
                className="flex justify-between items-center mb-2 pt-2"
                style={{ borderTop: '1px solid var(--color-border)' }}
              >
                <span className="text-[10px] font-semibold" style={{ color: 'var(--color-text-muted)' }}>
                  Past encounters ({patientHistory.length})
                </span>
              </div>

              {historyLoading ? (
                <div className="flex items-center justify-center py-4">
                  <Activity className="h-4 w-4 animate-spin" style={{ color: 'var(--color-text-muted)' }} />
                </div>
              ) : patientHistory.length === 0 ? (
                <p className="text-[10px] italic py-2" style={{ color: 'var(--color-text-muted)' }}>No completed encounters recorded today.</p>
              ) : (
                <div className="space-y-1.5 max-h-[160px] overflow-y-auto">
                  {patientHistory.slice(0, 5).map((item) => (
                    <div
                      key={item.id}
                      className="p-2 rounded-lg text-xs flex justify-between items-center"
                      style={{ border: '1px solid var(--color-border)', backgroundColor: 'var(--color-surface)' }}
                    >
                      <div>
                        <p className="font-medium text-[11px]" style={{ color: 'var(--color-text-body)' }}>{item.patientName || "Completed Patient"}</p>
                        <p className="text-[9px]" style={{ color: 'var(--color-text-muted)' }}>{item.patientVillage || "CHC Center"}</p>
                      </div>
                      <span
                        className="text-[8px] px-1.5 py-0.5 rounded"
                        style={{ border: '1px solid var(--color-border)', color: 'var(--color-text-muted)' }}
                      >
                        Done
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* ══════════════════════════════════════════════════ */}
        {/* CENTER MAIN: Clinical Camera & AI Stream Console  */}
        {/* ══════════════════════════════════════════════════ */}
        <main className="flex-1 min-w-0 flex flex-col relative overflow-hidden" style={{ backgroundColor: '#0f172a' }}>
          
          {/* Main Display: AI Camera Feed (Default View) */}
          {activePanel === "ai-camera" && (
            <div className="h-full flex flex-col relative bg-slate-950 animate-crossfade-in">
              
              {/* Clinical Camera Toolbar / HUD — dark stripe, lives inside dark viewport */}
              <div className="h-10 border-b border-slate-700 px-4 flex items-center justify-between bg-slate-900/80 z-10">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5" style={{ color: 'var(--color-accent)' }} />
                    Tele-Derm Lens Feed
                  </span>
                  <div className="h-4 w-px bg-slate-700 mx-1" />

                  {/* Camera Source Selector */}
                  <div className="flex bg-slate-950 border border-slate-700 rounded-lg p-0.5 text-[10px]">
                    <button
                      onClick={() => setCameraSource("ai-macro")}
                      className={`px-2.5 py-0.5 rounded-md font-medium transition cursor-pointer ${
                        cameraSource === "ai-macro" ? "bg-slate-700 text-slate-100 font-bold" : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      Macro Lesion Cam
                    </button>
                    <button
                      onClick={() => setCameraSource("patient-cam")}
                      className={`px-2.5 py-0.5 rounded-md font-medium transition cursor-pointer ${
                        cameraSource === "patient-cam" ? "bg-slate-700 text-slate-100 font-bold" : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      Patient Video
                    </button>
                  </div>
                </div>

                {/* HUD Inspection Controls */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setZoomLevel(zoomLevel === 1 ? 2 : zoomLevel === 2 ? 4 : 1)}
                    className={`px-2 py-1 rounded text-[10px] font-mono border transition flex items-center gap-1 cursor-pointer ${
                      zoomLevel > 1 ? "bg-emerald-500/20 border-emerald-500/40 text-teal-300" : "bg-slate-900 border-slate-700 text-slate-400"
                    }`}
                    title="Toggle Dermatoscope Zoom"
                  >
                    <ZoomIn className="w-3 h-3" /> {zoomLevel}x Lens
                  </button>

                  <button
                    onClick={() => setShowGrid(!showGrid)}
                    className={`p-1.5 rounded border transition cursor-pointer ${
                      showGrid ? "bg-emerald-500/20 border-emerald-500/40 text-teal-300" : "bg-slate-900 border-slate-700 text-slate-400"
                    }`}
                    title="Toggle Metric Grid Calibration"
                  >
                    <Grid className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => setHighContrast(!highContrast)}
                    className={`p-1.5 rounded border transition cursor-pointer ${
                      highContrast ? "bg-amber-500/20 border-amber-500/40 text-amber-300" : "bg-slate-900 border-slate-700 text-slate-400"
                    }`}
                    title="Enhance Vascular Contrast"
                  >
                    <Sun className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => setFrozenFrame(!frozenFrame)}
                    className={`px-2 py-1 rounded text-[10px] font-semibold border transition cursor-pointer ${
                      frozenFrame ? "bg-rose-500/20 border-rose-500/40 text-rose-300" : "bg-slate-900 border-slate-700 text-slate-400"
                    }`}
                  >
                    {frozenFrame ? "Unfreeze" : "Freeze Frame"}
                  </button>
                </div>
              </div>

              {/* Viewport Camera Display */}
              <div className="flex-1 relative bg-slate-950 overflow-hidden flex items-center justify-center">
                
                {/* Calibration Grid Overlay */}
                {showGrid && (
                  <div
                    className="absolute inset-0 pointer-events-none z-10 opacity-20"
                    style={{
                      backgroundImage: `linear-gradient(to right, #14b8a6 1px, transparent 1px), linear-gradient(to bottom, #14b8a6 1px, transparent 1px)`,
                      backgroundSize: "40px 40px",
                    }}
                  />
                )}

                {/* Simulated Skin Lesion Image / Video Stream */}
                <div
                  className={`relative w-full h-full flex items-center justify-center transition-all duration-300 ${
                    zoomLevel === 2 ? "scale-150" : zoomLevel === 4 ? "scale-200" : "scale-100"
                  } ${highContrast ? "contrast-125 brightness-110 saturate-150" : ""}`}
                >
                  {cameraSource === "ai-macro" ? (
                    <div className="w-[85%] h-[80%] rounded-2xl bg-slate-900 border border-slate-700/80 flex flex-col items-center justify-center relative shadow-2xl overflow-hidden">
                      {activeConsultation?.consultation?.id ? (
                        <LiveFrameFeed
                          onEnd={() => setCameraSource("ai-macro")}
                          role="doctor"
                          sessionId="default_session"
                          doctorJoined={true}
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center text-slate-400">
                          <Video className="w-10 h-10 text-emerald-400 mb-4" />
                          <h3 className="text-base font-bold text-slate-200">No Consultation Selected</h3>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="w-[85%] h-[80%] rounded-2xl bg-slate-900 border border-slate-700/80 flex flex-col items-center justify-center relative shadow-2xl overflow-hidden text-center">
                      <RemoteWebcamView 
                        patientName={activeConsultation?.patient?.name || "Patient Video"} 
                        consultationId={activeConsultation?.consultation?.id || "default_session"}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom bar — stays dark (in the viewport zone) */}
              <div className="h-14 border-t border-slate-700 bg-slate-900/90 px-6 flex justify-end items-center z-10 shrink-0">
                <button
                  onClick={() => setActivePanel("vitals")}
                  className="text-xs font-semibold py-2 px-3.5 rounded-xl flex items-center gap-1.5 shadow cursor-pointer transition-all"
                  style={{ backgroundColor: '#dc2626', color: '#fff', border: 'none' }}
                  onMouseEnter={e => (e.currentTarget.style.backgroundColor = '#b91c1c')}
                  onMouseLeave={e => (e.currentTarget.style.backgroundColor = '#dc2626')}
                >
                  <Heart className="w-3.5 h-3.5" /> View Vitals
                </button>
              </div>
            </div>
          )}

          {/* Expanded View: Patient Vitals & IoT Telemetry Module */}
          {activePanel === "vitals" && (
            <div className="h-full bg-slate-950 overflow-hidden" key="vitals">
              <PatientVitalsView activeConsultation={activeConsultation} expanded={true} />
            </div>
          )}

          {/* Expanded View: Prescription & OCR Upload Module */}
          {activePanel === "prescription" && (
            <div className="h-full flex flex-col bg-slate-950 p-6 overflow-y-auto animate-panel-expand" key="prescription">
              <div className="flex items-center justify-between pb-4 border-b border-slate-700 mb-5">
                <div>
                  <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                    <Pill className="w-5 h-5 text-blue-400" />
                    Electronic Prescription & Optical Character Recognition (OCR) Scanner
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Digitally prescribe medication or upload physical prescription scripts for AI text-to-structured Rx extraction.
                  </p>
                </div>
                <Badge variant="outline" className="border-blue-500/40 text-blue-400 bg-blue-500/10 px-2.5 py-1 text-xs">
                  ABDM E-Rx Certified
                </Badge>
              </div>

              {activeConsultation ? (
                <div className="grid grid-cols-12 gap-6">
                  {/* Left Column: Digital Prescription Writer */}
                  <div className="col-span-7 space-y-4">
                    <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                      <Stethoscope className="w-4 h-4 text-blue-400" /> Digital Prescription Form
                    </h3>
                    <PrescriptionPanel 
                      onPrescribed={(prescription) => {
                        setLatestPrescription(prescription);
                        if (activeConsultation?.consultation?.id) {
                          updateConsultationPrescription(activeConsultation.consultation.id, prescription).catch(console.error);
                        }
                      }} 
                      externalOcrResult={confirmedOcrResult} 
                    />
                  </div>

                  {/* Right Column: OCR Handwritten Rx Uploader */}
                  <div className="col-span-5 space-y-4">
                    <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                      <Scan className="w-4 h-4 text-amber-400" /> OCR Handwritten Script Scanner
                    </h3>

                    {/* Upload Dropzone */}
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-700 space-y-3">
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleOcrFileUpload}
                        accept="image/*"
                        className="hidden"
                      />

                      {ocrStatus === "idle" && (
                        <div
                          onClick={() => fileInputRef.current?.click()}
                          className="border-2 border-dashed border-slate-700 hover:border-amber-500/60 rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition bg-slate-950/40"
                        >
                          <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mb-3">
                            <Upload className="w-6 h-6" />
                          </div>
                          <p className="text-xs font-bold text-slate-200">Upload Handwritten Prescription</p>
                          <p className="text-[11px] text-slate-400 mt-1 max-w-xs">
                            Take a photo or upload PNG/JPG. AI extracts medicine name, dosage, and intake timings automatically.
                          </p>
                          <Button className="mt-3 bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs h-8 px-4 rounded-lg">
                            Select File from Device
                          </Button>
                        </div>
                      )}
                    {/* Scanning / Uploading Status */}
                      {(ocrStatus === "uploading" || ocrStatus === "scanning") && (
                        <div className="border border-slate-700 rounded-xl p-6 text-center space-y-3 bg-slate-950/60">
                          {ocrImage && (
                            <div className="relative w-40 h-28 mx-auto rounded-lg overflow-hidden border border-slate-700 mb-2">
                              <img src={ocrImage} alt="Uploaded prescription" className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-emerald-500/10 animate-pulse" />
                              <div className="absolute left-0 right-0 h-0.5 bg-amber-400 animate-scan-line" />
                            </div>
                          )}
                          <div className="flex items-center justify-center gap-2 text-xs font-semibold text-amber-300">
                            <Activity className="w-4 h-4 animate-spin text-amber-400" />
                            {ocrStatus === "uploading" ? "Uploading high-res Rx image..." : "Extracting handwriting via OCR..."}
                          </div>
                          <p className="text-[10px] text-slate-400">Cross-referencing Jan Aushadhi generic pharmaceutical directory...</p>
                        </div>
                      )}

                      {/* Failed Status */}
                      {ocrStatus === "failed" && (
                        <div className="border border-red-800 rounded-xl p-6 text-center space-y-3 bg-red-950/20">
                          <div className="w-10 h-10 rounded-full bg-rose-500/20 border border-red-500/40 text-red-400 flex items-center justify-center mx-auto">
                            <XCircle className="w-5 h-5" />
                          </div>
                          <p className="text-xs font-bold text-red-400">OCR Extraction Failed</p>
                          <p className="text-[11px] text-red-300/80 max-w-xs mx-auto">
                            {ocrError || "An error occurred while processing the prescription image."}
                          </p>
                          <Button 
                            onClick={() => { setOcrStatus("idle"); setOcrError(null); }}
                            className="mt-3 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs h-8 px-4 rounded-lg"
                          >
                            Try Again
                          </Button>
                        </div>
                      )}

                      {/* Completed OCR Extraction Results */}
                      {ocrStatus === "completed" && ocrResult && (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" /> {ocrResult.medicines.length} Medicine{ocrResult.medicines.length !== 1 ? "s" : ""} Recognized
                            </span>
                            <Button
                              onClick={() => {
                                setOcrStatus("idle");
                                setOcrImage(null);
                                setOcrResult(null);
                              }}
                              variant="outline"
                              className="text-[10px] h-6 px-2 border-slate-700 text-slate-400 hover:text-white"
                            >
                              Scan Another
                            </Button>
                          </div>

                          {/* Render Extracted Context */}
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div className="p-2 rounded bg-slate-900 border border-slate-700">
                              <span className="text-slate-400 block text-[9px] uppercase tracking-wide">Diagnosis</span>
                              <span className="text-slate-200 font-semibold">{ocrResult.diagnosis}</span>
                            </div>
                            <div className="p-2 rounded bg-slate-900 border border-slate-700">
                              <span className="text-slate-400 block text-[9px] uppercase tracking-wide">Advice</span>
                              <span className="text-slate-200 font-semibold truncate block" title={ocrResult.advice}>{ocrResult.advice}</span>
                            </div>
                          </div>

                          <div className="space-y-2">
                            {ocrResult.medicines.map((med, idx) => (
                              <div key={idx} className="p-2.5 rounded-lg bg-slate-950 border border-slate-700 space-y-1">
                                <div className="flex justify-between">
                                  <span className="text-xs font-bold text-slate-200">{med.name}</span>
                                  <span className="text-[10px] font-mono text-emerald-400">{med.duration}</span>
                                </div>
                                <div className="flex justify-between text-[10px] text-slate-400">
                                  <span>Dose: {med.dose}</span>
                                  <span>Frequency: {med.freq}</span>
                                </div>
                              </div>
                            ))}
                          </div>

                          <Button 
                            onClick={() => setConfirmedOcrResult(ocrResult)}
                            className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-2 rounded-lg mt-2"
                          >
                            Add Extracted Items to Final Prescription
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="h-14 w-14 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center mb-4 text-slate-400">
                    <Pill className="h-7 w-7 text-slate-400" />
                  </div>
                  <p className="text-sm font-semibold text-slate-300">No Patient Encounter Selected</p>
                  <p className="text-xs text-slate-400 mt-1 max-w-sm mb-6">
                    Please accept a consultation from the left triage queue to create or scan electronic prescriptions.
                  </p>
                  <Button 
                    onClick={handleSimulatePatient}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs h-8 px-4 rounded-lg"
                  >
                    Generate Test Patient (Demo)
                  </Button>
                </div>
              )}
            </div>
          )}


        </main>

        {/* ══════════════════════════════════════════════════ */}
        {/* RIGHT SIDEBAR: Clinical Workspace Modules         */}
        {/* ══════════════════════════════════════════════════ */}
        <aside
          className="w-[300px] shrink-0 flex flex-col doctor-sidebar overflow-y-auto"
          style={{ backgroundColor: 'var(--color-surface)', borderLeft: '1px solid var(--color-border)' }}
        >
          <div className="p-4 space-y-3">
            <span
              className="text-[10px] font-semibold block mb-1"
              style={{ color: 'var(--color-text-muted)' }}
            >
              Clinical Workspace Modules
            </span>

            {/* Module 1: Patient Vitals & IoT Telemetry */}
            <button
              onClick={() => setActivePanel(activePanel === "vitals" ? "ai-camera" : "vitals")}
              className="w-full rounded-xl p-4 text-left transition cursor-pointer"
              style={{
                border: activePanel === "vitals"
                  ? '1px solid var(--color-accent)'
                  : '1px solid var(--color-border)',
                backgroundColor: activePanel === "vitals"
                  ? 'rgba(196,98,45,0.05)'
                  : 'var(--color-surface)',
                borderLeft: activePanel === "vitals"
                  ? '3px solid var(--color-accent)'
                  : '1px solid var(--color-border)',
              }}
            >
              <PatientVitalsView activeConsultation={activeConsultation} expanded={false} />
            </button>

            {/* Module 2: Prescription & OCR Upload */}
            <button
              onClick={() => setActivePanel(activePanel === "prescription" ? "ai-camera" : "prescription")}
              className="w-full rounded-xl p-4 text-left transition cursor-pointer"
              style={{
                border: activePanel === "prescription"
                  ? '1px solid var(--color-accent)'
                  : '1px solid var(--color-border)',
                backgroundColor: activePanel === "prescription"
                  ? 'rgba(196,98,45,0.05)'
                  : 'var(--color-surface)',
                borderLeft: activePanel === "prescription"
                  ? '3px solid var(--color-accent)'
                  : '1px solid var(--color-border)',
              }}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center"
                    style={{
                      backgroundColor: activePanel === "prescription" ? 'var(--color-accent)' : 'var(--color-surface-muted)',
                      color: activePanel === "prescription" ? '#FFF' : 'var(--color-text-primary)',
                    }}
                  >
                    <Pill className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold" style={{ color: 'var(--color-text-primary)' }}>Prescription & OCR</p>
                    <p className="text-[10px]" style={{ color: 'var(--color-text-muted)' }}>Digital Rx + Script Scan</p>
                  </div>
                </div>
                <ChevronRight
                  className={`w-4 h-4 transition ${activePanel === "prescription" ? "rotate-90" : ""}`}
                  style={{ color: 'var(--color-text-muted)' }}
                />
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--color-text-muted)' }}>
                Write structured e-prescriptions or upload handwritten slips for automatic OCR extraction.
              </p>
            </button>
          </div>
        </aside>
      </div>

      {/* Floating RAG Clinical AI Assistant Chatbot Pop-Up */}
      <RAGBotPopup activePatient={activeConsultation?.patient} />
    </div>
  );
}
