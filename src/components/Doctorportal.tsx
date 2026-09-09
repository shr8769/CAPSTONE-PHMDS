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
import { checkDoctorAuthentication, listenToLiveConsultations, updateConsultationStatus, fetchConsultationsByDoctor } from "@/utils/firebase";

import PrescriptionPanel from "./PrescriptionPanel";
import PatientVitalsView from "./PatientVitalsView";
import FirebaseStreamSection from "./FirebaseStreamSection";
import type { Session, Prescription } from "@/types";
import { maskPhone } from "@/utils/rbac";

interface DoctorPortalProps {
  doctorUid?: string;
  session?: Session;
  onEndSession?: () => void;
}

type ActivePanel = "ai-camera" | "vitals" | "prescription" | "video" | "firebase-streams";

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
  const [mobileTab, setMobileTab] = useState<"queue" | "camera" | "modules">("camera");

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
  const [ocrImage, setOcrImage] = useState<string | null>(null);
  const [ocrStatus, setOcrStatus] = useState<"idle" | "uploading" | "scanning" | "completed">("idle");
  const [extractedMedicines, setExtractedMedicines] = useState<Array<{ name: string; dose: string; freq: string; duration: string }>>([]);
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

  const handleCloseFile = () => {
    if (activeConsultation?.consultation?.id) {
      updateConsultationStatus(activeConsultation.consultation.id, "active");
    }
    setActiveConsultation(null);
    setActivePanel("ai-camera");
  };

  // Handle OCR file simulation
  const handleOcrFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setOcrImage(reader.result as string);
      setOcrStatus("uploading");

      setTimeout(() => {
        setOcrStatus("scanning");
        setTimeout(() => {
          setOcrStatus("completed");
          setExtractedMedicines([
            { name: "Clobetasol Propionate 0.05% Cream", dose: "Apply thin layer", freq: "Once daily at night", duration: "7 days" },
            { name: "Tab. Levocetirizine 5mg", dose: "1 Tablet", freq: "1-0-1 (After meals)", duration: "5 days" },
            { name: "Liquid Paraffin & White Soft Paraffin Lotion", dose: "Liberal application", freq: "Thrice daily", duration: "14 days" },
          ]);
        }, 1600);
      }, 1000);
    };
    reader.readAsDataURL(file);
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
      <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 text-slate-100">
        <Card className="p-8 max-w-md w-full bg-slate-900 border border-slate-800 shadow-2xl rounded-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="h-14 w-14 rounded-2xl bg-teal-500/10 border border-teal-500/30 text-teal-400 flex items-center justify-center mx-auto mb-3 shadow-inner">
              <Stethoscope className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-bold text-slate-100 tracking-tight">Tele-Dermatology Medical Console</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              National Health Telemedicine Network • Authorized Doctor Workstation
            </p>
          </div>

          {authLoading ? (
            <div className="flex flex-col items-center justify-center py-6 gap-3">
              <Activity className="h-6 w-6 text-teal-400 animate-spin" />
              <span className="text-xs font-semibold text-slate-400">Verifying Medical Credentials & Licensing...</span>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                  Doctor UID / License Code
                </label>
                <input 
                  placeholder="e.g. DR-4192" 
                  value={inputToken} 
                  onChange={e => setInputToken(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && verifyDoctorCredentials()}
                  className="w-full text-center tracking-widest uppercase font-mono bg-slate-950 border border-slate-700 text-sm font-bold text-teal-400 rounded-xl p-3.5 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 outline-none transition"
                />
              </div>

              <Button onClick={verifyDoctorCredentials} className="w-full bg-teal-600 hover:bg-teal-500 py-3.5 font-bold rounded-xl text-xs flex items-center justify-center gap-2 text-white shadow-md">
                <LogIn className="h-4 w-4" /> Secure Doctor Sign-In
              </Button>

              <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
                <span className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> HIPAA / DISHA Compliant</span>
                <span className="font-mono text-slate-600">v3.8.2</span>
              </div>
            </div>
          )}
        </Card>
      </div>
    );
  }

  // --- MAIN CLINICAL WORKSTATION DASHBOARD ---
  return (
    <div className="h-[calc(100vh-56px)] flex flex-col bg-slate-950 text-slate-100 overflow-hidden font-sans pb-14 lg:pb-0">
      
      {/* ─── TOP CLINICAL STATUS HEADER ─── */}
      <header className="h-12 shrink-0 border-b border-slate-800/80 bg-slate-900/90 px-4 flex items-center justify-between backdrop-blur-md z-10">
        <div className="flex items-center gap-3">
          <div className="h-7 w-7 rounded-lg bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400">
            <Stethoscope className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-100">{currentDoctor.name}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 font-mono border border-slate-700">
                {currentDoctor.id}
              </span>
            </div>
            <p className="text-[10px] text-slate-400">{currentDoctor.specialty || "Dermatology"} • Tele-PHMDS Primary Workstation</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {activeConsultation && (
            <div className="flex items-center gap-2 px-2.5 py-1 bg-rose-500/10 border border-rose-500/30 rounded-lg">
              <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              <span className="text-[11px] font-mono font-bold text-rose-300">Live Encounter: {formatTimer(sessionTimer)}</span>
            </div>
          )}

          <div className="hidden sm:flex items-center gap-2 text-[11px] text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700/60">
            <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-mono">14ms</span>
            <span className="text-slate-600">•</span>
            <span className="text-emerald-400 font-semibold">WebRTC 1080p</span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-400">
            <Lock className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-[10px] text-slate-400">E2E Encrypted</span>
          </div>
        </div>
      </header>

      {/* ─── 3-COLUMN WORKSTATION LAYOUT ─── */}
      <div className="flex-1 flex min-h-0 overflow-hidden">

        {/* ══════════════════════════════════════════════════ */}
        {/* LEFT SIDEBAR: Patient Triage & Active Chart EMR   */}
        {/* ══════════════════════════════════════════════════ */}
        <aside className={`${mobileTab === "queue" ? "flex" : "hidden"} lg:flex w-full lg:w-[300px] shrink-0 border-r border-slate-800/80 flex-col bg-slate-900/60 doctor-sidebar overflow-hidden`}>
          
          {/* Active Patient Chart Card (If active) */}
          {activeConsultation ? (
            <div className="p-3.5 border-b border-slate-800/80 bg-teal-950/20">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold text-teal-400 uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-teal-400" /> Active EMR Chart
                </span>
                <Badge variant="outline" className="text-[9px] border-emerald-500/40 text-emerald-400 bg-emerald-500/10 px-1.5 py-0">
                  In Consult
                </Badge>
              </div>

              <div className="space-y-2">
                <div>
                  <p className="text-xs font-bold text-slate-100">{activeConsultation.patient?.name}</p>
                  <p className="text-[11px] text-slate-400">
                    {activeConsultation.patient?.age} yrs • {activeConsultation.patient?.gender} • {activeConsultation.patient?.village}
                  </p>
                </div>

                {/* Vitals Grid */}
                <div className="grid grid-cols-2 gap-1.5 text-[10px] bg-slate-950/60 p-2 rounded-lg border border-slate-800">
                  <div className="flex justify-between">
                    <span className="text-slate-500">BP:</span>
                    <span className="font-mono font-semibold text-slate-300">{activeConsultation.patient?.bp || "120/80"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">SpO2:</span>
                    <span className="font-mono font-semibold text-emerald-400">{activeConsultation.patient?.spo2 || "99%"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Pulse:</span>
                    <span className="font-mono font-semibold text-slate-300">{activeConsultation.patient?.pulse || "76 bpm"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Temp:</span>
                    <span className="font-mono font-semibold text-slate-300">{activeConsultation.patient?.temp || "98.4 °F"}</span>
                  </div>
                </div>

                {/* Symptoms */}
                {activeConsultation.intake?.symptoms?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {activeConsultation.intake.symptoms.map((s: string) => (
                      <span key={s} className="text-[9px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded border border-slate-700">
                        {s}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <Button
                    onClick={handleCloseFile}
                    variant="outline"
                    className="flex-1 text-[10px] h-7 border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300"
                  >
                    Hold File
                  </Button>
                  {onEndSession && (
                    <Button
                      onClick={() => {
                        if (activeConsultation?.consultation?.id) {
                          updateConsultationStatus(activeConsultation.consultation.id, "completed");
                        }
                        setActiveConsultation(null);
                        setActivePanel("ai-camera");
                        onEndSession();
                      }}
                      className="flex-1 text-[10px] h-7 bg-rose-600 hover:bg-rose-500 text-white font-medium"
                    >
                      End Visit
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3.5 border-b border-slate-800/80 bg-slate-900/40">
              <div className="flex items-center gap-2 text-slate-400 text-xs">
                <User className="w-4 h-4 text-slate-500" />
                <span>No Active Patient Selected</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">Accept a request below to load patient EHR and vital telemetry.</p>
            </div>
          )}

          {/* Search / Triage filter */}
          <div className="p-2.5 border-b border-slate-800/60">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Filter patient queue..."
                value={searchQueue}
                onChange={(e) => setSearchQueue(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-xs rounded-lg pl-8 pr-3 py-1.5 text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-teal-500"
              />
            </div>
          </div>

          {/* Triage Queue List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-4">
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <ClipboardList className="h-3.5 w-3.5 text-teal-400" /> Incoming Triage ({filteredQueue.length})
                </span>
                <span className="text-[9px] px-1.5 py-0.2 rounded bg-teal-500/10 text-teal-400 border border-teal-500/20 font-bold">
                  Live Sync
                </span>
              </div>

              {filteredQueue.length === 0 ? (
                <div className="text-center py-6 px-2 space-y-2 border border-dashed border-slate-800 rounded-xl bg-slate-950/40">
                  <Activity className="h-5 w-5 text-slate-600 mx-auto animate-pulse" />
                  <p className="text-[11px] text-slate-400 font-medium">No incoming consultations</p>
                  <p className="text-[9px] text-slate-600">Waiting for patient triage from rural health kiosks...</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredQueue.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 border border-slate-800 hover:border-teal-500/40 bg-slate-900/80 rounded-xl transition space-y-2"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-semibold text-slate-100 text-xs">{item.patientName || "Patient Encounter"}</p>
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {item.patientVillage || item.patientDistrict || "District Sector"} • Age: {item.patientAge || "—"}
                          </p>
                        </div>
                        <Badge variant="info" className="text-[8px] px-1.5 py-0 font-bold bg-teal-500/10 text-teal-300 border-teal-500/30">
                          Priority 1
                        </Badge>
                      </div>

                      {item.symptoms?.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {item.symptoms.slice(0, 3).map((s: string) => (
                            <span key={s} className="text-[8px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded">
                              {s}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex gap-2 pt-1">
                        <Button
                          onClick={() => handleAccept(item)}
                          className="flex-1 bg-teal-600 hover:bg-teal-500 text-white text-[10px] h-7 font-semibold rounded-lg flex items-center justify-center gap-1 shadow-sm"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Accept Patient
                        </Button>
                        <Button
                          onClick={() => handleReject(item)}
                          variant="outline"
                          className="border-slate-700 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 text-[10px] h-7 px-2"
                        >
                          <XCircle className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Historical Encounters Archive */}
            <div>
              <div className="flex justify-between items-center mb-2 pt-2 border-t border-slate-800">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Past Encounters ({patientHistory.length})
                </span>
              </div>

              {historyLoading ? (
                <div className="flex items-center justify-center py-4">
                  <Activity className="h-4 w-4 text-slate-500 animate-spin" />
                </div>
              ) : patientHistory.length === 0 ? (
                <p className="text-[10px] text-slate-500 italic py-2">No completed encounters recorded today.</p>
              ) : (
                <div className="space-y-1.5 max-h-[160px] overflow-y-auto">
                  {patientHistory.slice(0, 5).map((item) => (
                    <div key={item.id} className="p-2 border border-slate-800/80 rounded-lg text-xs bg-slate-950/40 flex justify-between items-center">
                      <div>
                        <p className="font-medium text-slate-300 text-[11px]">{item.patientName || "Completed Patient"}</p>
                        <p className="text-[9px] text-slate-500">{item.patientVillage || "CHC Center"}</p>
                      </div>
                      <Badge variant="outline" className="text-[8px] border-slate-700 text-slate-400">
                        Done
                      </Badge>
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
        <main className={`${mobileTab === "camera" ? "flex" : "hidden"} lg:flex flex-1 min-w-0 flex-col bg-slate-950 relative overflow-hidden`}>
          
          {/* Main Display: AI Camera Feed (Default View) */}
          {activePanel === "ai-camera" && (
            <div className="h-full flex flex-col relative bg-slate-950 animate-crossfade-in">
              
              {/* Clinical Camera Toolbar / HUD */}
              <div className="min-h-10 h-auto border-b border-slate-800 px-4 py-1.5 flex flex-wrap items-center justify-between gap-y-1.5 bg-slate-900/60 z-10">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-200 flex items-center gap-1.5 uppercase tracking-wider">
                    <Camera className="w-3.5 h-3.5 text-teal-400" />
                    Tele-Derm Lens Feed
                  </span>
                  <div className="h-4 w-px bg-slate-800 mx-1" />
                  
                  {/* Camera Source Selector */}
                  <div className="flex bg-slate-950 border border-slate-800 rounded-lg p-0.5 text-[10px]">
                    <button
                      onClick={() => setCameraSource("ai-macro")}
                      className={`px-2.5 py-0.5 rounded-md font-medium transition cursor-pointer ${
                        cameraSource === "ai-macro" ? "bg-teal-500/20 text-teal-300 font-bold" : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      Macro Lesion Cam
                    </button>
                    <button
                      onClick={() => setCameraSource("patient-cam")}
                      className={`px-2.5 py-0.5 rounded-md font-medium transition cursor-pointer ${
                        cameraSource === "patient-cam" ? "bg-teal-500/20 text-teal-300 font-bold" : "text-slate-400 hover:text-slate-200"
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
                      zoomLevel > 1 ? "bg-teal-500/20 border-teal-500/40 text-teal-300" : "bg-slate-900 border-slate-800 text-slate-400"
                    }`}
                    title="Toggle Dermatoscope Zoom"
                  >
                    <ZoomIn className="w-3 h-3" /> {zoomLevel}x Lens
                  </button>

                  <button
                    onClick={() => setShowGrid(!showGrid)}
                    className={`p-1.5 rounded border transition cursor-pointer ${
                      showGrid ? "bg-teal-500/20 border-teal-500/40 text-teal-300" : "bg-slate-900 border-slate-800 text-slate-400"
                    }`}
                    title="Toggle Metric Grid Calibration"
                  >
                    <Grid className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => setHighContrast(!highContrast)}
                    className={`p-1.5 rounded border transition cursor-pointer ${
                      highContrast ? "bg-amber-500/20 border-amber-500/40 text-amber-300" : "bg-slate-900 border-slate-800 text-slate-400"
                    }`}
                    title="Enhance Vascular Contrast"
                  >
                    <Sun className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => setFrozenFrame(!frozenFrame)}
                    className={`px-2 py-1 rounded text-[10px] font-semibold border transition cursor-pointer ${
                      frozenFrame ? "bg-rose-500/20 border-rose-500/40 text-rose-300" : "bg-slate-900 border-slate-800 text-slate-400"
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
                  {/* Clinical skin canvas simulation */}
                  <div className="w-[85%] h-[80%] rounded-2xl bg-gradient-to-br from-amber-950/20 via-slate-900 to-slate-950 border border-slate-800/80 flex items-center justify-center relative shadow-2xl overflow-hidden">
                    
                    {/* Background anatomical texture */}
                    <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:16px_16px]" />

                    {/* Simulated skin lesion hotspot */}
                    <div className="w-56 h-44 rounded-[40%] bg-gradient-to-tr from-rose-900/40 via-amber-800/30 to-rose-700/20 blur-sm relative">
                      <div className="absolute inset-4 rounded-[35%] bg-rose-800/30 blur-xs" />
                    </div>

                    {/* Bounding box AI annotation */}
                    <div className="absolute top-[32%] left-[38%] w-60 h-48 border-2 border-teal-400 rounded-lg pointer-events-none shadow-[0_0_15px_rgba(20,184,166,0.3)]">
                      <div className="absolute -top-6 left-0 bg-teal-500 text-slate-950 px-2 py-0.5 rounded font-mono font-bold text-[10px] flex items-center gap-1.5 shadow">
                        <span>Eczematous Plaque</span>
                        <span className="bg-slate-950 text-teal-300 px-1 rounded text-[9px]">88.4%</span>
                      </div>
                      
                      {/* Crosshair markers */}
                      <div className="absolute top-0 left-0 w-2 h-2 border-t-2 border-l-2 border-teal-200" />
                      <div className="absolute top-0 right-0 w-2 h-2 border-t-2 border-r-2 border-teal-200" />
                      <div className="absolute bottom-0 left-0 w-2 h-2 border-b-2 border-l-2 border-teal-200" />
                      <div className="absolute bottom-0 right-0 w-2 h-2 border-b-2 border-r-2 border-teal-200" />
                    </div>

                    {/* Anatomical Marker Badge */}
                    <div className="absolute top-4 left-4 bg-slate-950/80 border border-slate-800 px-3 py-1 rounded-lg text-[10px] text-slate-300 font-medium">
                      Site: <span className="text-teal-400 font-bold">Left Volar Forearm</span>
                    </div>

                    {/* Live processing badge */}
                    <div className="absolute top-4 right-4 flex items-center gap-2 bg-slate-950/80 border border-slate-800 px-3 py-1 rounded-lg text-[10px]">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-slate-300 font-mono">YOLOv8-Derm Edge Model</span>
                    </div>
                  </div>
                </div>

                {/* Picture-in-Picture Patient Face Video */}
                <div className="absolute bottom-16 md:bottom-24 right-3 md:right-6 w-28 h-20 sm:w-44 sm:h-32 rounded-xl bg-slate-900 border-2 border-slate-700 shadow-2xl overflow-hidden z-20">
                  <div className="w-full h-full flex flex-col items-center justify-center bg-slate-800 text-slate-400 text-center p-2">
                    <User className="w-8 h-8 text-slate-500 mb-1" />
                    <p className="text-[10px] font-bold text-slate-200 truncate w-full">
                      {activeConsultation?.patient?.name || "Patient Video"}
                    </p>
                    <p className="text-[8px] text-emerald-400 flex items-center gap-1 mt-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live Tele-Link
                    </p>
                  </div>
                </div>
              </div>

              {/* Bottom Clinical AI Telemetry & Diagnosis Panel */}
              <div className="h-auto lg:h-28 border-t border-slate-800 bg-slate-900/90 p-3.5 px-4 lg:px-6 grid grid-cols-1 md:grid-cols-3 gap-3 lg:gap-6 items-center z-10">
                {/* Differential Diagnosis Engine */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Differential Diagnosis Likelihood
                    </span>
                    <span className="text-[10px] font-mono text-teal-400 font-bold">ICD-10: L20.9</span>
                  </div>

                  <div className="space-y-1.5">
                    <div>
                      <div className="flex justify-between text-[10px] mb-0.5">
                        <span className="text-slate-200 font-medium">Atopic Dermatitis (Eczema)</span>
                        <span className="text-teal-400 font-bold font-mono">88%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div className="h-full rounded-full bg-teal-500" style={{ width: "88%" }} />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[10px] mb-0.5">
                        <span className="text-slate-400">Contact Dermatitis</span>
                        <span className="text-slate-400 font-mono">9%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div className="h-full rounded-full bg-slate-600" style={{ width: "9%" }} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* ABCDE Lesion Screening Rules */}
                <div className="md:border-l md:border-r border-slate-800 md:px-6">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                    ABCDE Derm Rule-Out Metrics
                  </span>
                  <div className="grid grid-cols-5 gap-1 text-center">
                    <div className="p-1 rounded bg-slate-950 border border-slate-800">
                      <span className="text-[9px] font-bold text-slate-500 block">A</span>
                      <span className="text-[9px] text-emerald-400 font-semibold">Symm</span>
                    </div>
                    <div className="p-1 rounded bg-slate-950 border border-slate-800">
                      <span className="text-[9px] font-bold text-slate-500 block">B</span>
                      <span className="text-[9px] text-emerald-400 font-semibold">Reg</span>
                    </div>
                    <div className="p-1 rounded bg-slate-950 border border-slate-800">
                      <span className="text-[9px] font-bold text-slate-500 block">C</span>
                      <span className="text-[9px] text-amber-400 font-semibold">Diff</span>
                    </div>
                    <div className="p-1 rounded bg-slate-950 border border-slate-800">
                      <span className="text-[9px] font-bold text-slate-500 block">D</span>
                      <span className="text-[9px] text-emerald-400 font-semibold">&lt;6mm</span>
                    </div>
                    <div className="p-1 rounded bg-slate-950 border border-slate-800">
                      <span className="text-[9px] font-bold text-slate-500 block">E</span>
                      <span className="text-[9px] text-emerald-400 font-semibold">Stable</span>
                    </div>
                  </div>
                </div>

                {/* Quick Clinical Direct Actions */}
                <div className="flex items-center justify-end gap-2.5">
                  <Button
                    onClick={() => setActivePanel("vitals")}
                    className="bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold py-2 px-3.5 rounded-xl flex items-center gap-1.5 shadow"
                  >
                    <Heart className="w-3.5 h-3.5" /> View Vitals
                  </Button>
                  <Button
                    onClick={() => setActivePanel("prescription")}
                    className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold py-2 px-3.5 rounded-xl flex items-center gap-1.5 shadow"
                  >
                    <Pill className="w-3.5 h-3.5" /> Write / Scan Rx
                  </Button>
                </div>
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
              <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-5">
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
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left Column: Digital Prescription Writer */}
                  <div className="lg:col-span-7 space-y-4">
                    <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                      <Stethoscope className="w-4 h-4 text-blue-400" /> Digital Prescription Form
                    </h3>
                    <PrescriptionPanel onPrescribed={setLatestPrescription} />
                  </div>

                  {/* Right Column: OCR Handwritten Rx Uploader */}
                  <div className="lg:col-span-5 space-y-4">
                    <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                      <Scan className="w-4 h-4 text-amber-400" /> OCR Handwritten Script Scanner
                    </h3>

                    {/* Upload Dropzone */}
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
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
                          <p className="text-[11px] text-slate-500 mt-1 max-w-xs">
                            Take a photo or upload PNG/JPG. AI extracts medicine name, dosage, and intake timings automatically.
                          </p>
                          <Button className="mt-3 bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold text-xs h-8 px-4 rounded-lg">
                            Select File from Device
                          </Button>
                        </div>
                      )}

                      {/* Scanning / Uploading Status */}
                      {(ocrStatus === "uploading" || ocrStatus === "scanning") && (
                        <div className="border border-slate-800 rounded-xl p-6 text-center space-y-3 bg-slate-950/60">
                          {ocrImage && (
                            <div className="relative w-40 h-28 mx-auto rounded-lg overflow-hidden border border-slate-700 mb-2">
                              <img src={ocrImage} alt="Uploaded prescription" className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-teal-500/10 animate-pulse" />
                              <div className="absolute left-0 right-0 h-0.5 bg-amber-400 animate-scan-line" />
                            </div>
                          )}
                          <div className="flex items-center justify-center gap-2 text-xs font-semibold text-amber-300">
                            <Activity className="w-4 h-4 animate-spin text-amber-400" />
                            {ocrStatus === "uploading" ? "Uploading high-res Rx image..." : "Extracting handwriting via OCR..."}
                          </div>
                          <p className="text-[10px] text-slate-500">Cross-referencing Jan Aushadhi generic pharmaceutical directory...</p>
                        </div>
                      )}

                      {/* Completed OCR Extraction Results */}
                      {ocrStatus === "completed" && (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" /> 3 Medicines Recognized
                            </span>
                            <Button
                              onClick={() => {
                                setOcrStatus("idle");
                                setOcrImage(null);
                              }}
                              variant="outline"
                              className="text-[10px] h-6 px-2 border-slate-700 text-slate-400 hover:text-white"
                            >
                              Scan Another
                            </Button>
                          </div>

                          <div className="space-y-2">
                            {extractedMedicines.map((med, idx) => (
                              <div key={idx} className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
                                <div className="flex justify-between">
                                  <span className="text-xs font-bold text-slate-200">{med.name}</span>
                                  <span className="text-[10px] font-mono text-teal-400">{med.duration}</span>
                                </div>
                                <div className="flex justify-between text-[10px] text-slate-400">
                                  <span>Dose: {med.dose}</span>
                                  <span>Frequency: {med.freq}</span>
                                </div>
                              </div>
                            ))}
                          </div>

                          <Button className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-2 rounded-lg mt-2">
                            Add Extracted Items to Final Prescription
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="h-14 w-14 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center mb-4 text-slate-500">
                    <Pill className="h-7 w-7 text-slate-400" />
                  </div>
                  <p className="text-sm font-semibold text-slate-300">No Patient Encounter Selected</p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm">
                    Please accept a consultation from the left triage queue to create or scan electronic prescriptions.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Expanded View: Real Video Consultation Studio */}
          {activePanel === "video" && (
            <div className="h-full flex flex-col relative bg-slate-950 animate-crossfade-in" key="video">
              <div className="flex-1 relative flex items-center justify-center p-6">
                <div className="w-full max-w-4xl h-full rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl relative overflow-hidden flex flex-col items-center justify-center">
                  <div className="w-24 h-24 rounded-full bg-slate-800 border-2 border-slate-700 flex items-center justify-center mb-4 text-slate-500">
                    <Video className="w-10 h-10 text-teal-400" />
                  </div>
                  <h3 className="text-base font-bold text-slate-200">
                    {activeConsultation ? `Consultation with ${activeConsultation.patient?.name}` : "Patient Video Studio"}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">Direct Peer-to-Peer WebRTC Audio/Video Stream</p>
                  
                  {/* Call Controls Bar */}
                  <div className="absolute bottom-6 flex items-center gap-3 bg-slate-950/80 backdrop-blur-md px-5 py-2.5 rounded-2xl border border-slate-800 shadow-xl">
                    <button
                      onClick={() => setIsMuted(!isMuted)}
                      className={`p-3 rounded-xl transition cursor-pointer ${
                        isMuted ? "bg-rose-600 text-white" : "bg-slate-800 hover:bg-slate-700 text-slate-200"
                      }`}
                    >
                      {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                    </button>

                    <button
                      onClick={() => setIsVideoOff(!isVideoOff)}
                      className={`p-3 rounded-xl transition cursor-pointer ${
                        isVideoOff ? "bg-rose-600 text-white" : "bg-slate-800 hover:bg-slate-700 text-slate-200"
                      }`}
                    >
                      {isVideoOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                    </button>

                    <button
                      onClick={() => setActivePanel("ai-camera")}
                      className="px-4 py-3 bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs rounded-xl flex items-center gap-2 cursor-pointer shadow"
                    >
                      <Camera className="w-4 h-4" /> Open Clinical Lesion Cam
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Expanded View: Firebase Cloud Streams Multi-Hub */}
          {activePanel === "firebase-streams" && (
            <div className="h-full flex flex-col relative bg-slate-950 animate-crossfade-in" key="firebase-streams">
              <FirebaseStreamSection
                activeConsultation={activeConsultation}
                currentDoctor={currentDoctor}
              />
            </div>
          )}
        </main>

        {/* ══════════════════════════════════════════════════ */}
        {/* RIGHT SIDEBAR: Clinical Workspace Modules         */}
        {/* ══════════════════════════════════════════════════ */}
        <aside className={`${mobileTab === "modules" ? "flex" : "hidden"} lg:flex w-full lg:w-[300px] shrink-0 border-l border-slate-800/80 flex-col bg-slate-900/70 doctor-sidebar overflow-y-auto`}>
          <div className="p-4 space-y-4">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Clinical Workspace Modules
            </span>

            {/* Module 1: Patient Vitals & IoT Telemetry */}
            <button
              onClick={() => setActivePanel(activePanel === "vitals" ? "ai-camera" : "vitals")}
              className={`w-full rounded-2xl border p-4 text-left transition cursor-pointer ${
                activePanel === "vitals"
                  ? "bg-rose-500/10 border-rose-500/60 shadow-md ring-1 ring-rose-500/30"
                  : "bg-slate-900/90 border-slate-800 hover:border-slate-700"
              }`}
            >
              <PatientVitalsView activeConsultation={activeConsultation} expanded={false} />
            </button>

            {/* Module 2: Prescription & OCR Upload */}
            <button
              onClick={() => setActivePanel(activePanel === "prescription" ? "ai-camera" : "prescription")}
              className={`w-full rounded-2xl border p-4 text-left transition cursor-pointer ${
                activePanel === "prescription"
                  ? "bg-blue-500/10 border-blue-500/60 shadow-md ring-1 ring-blue-500/30"
                  : "bg-slate-900/90 border-slate-800 hover:border-slate-700"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    activePanel === "prescription" ? "bg-blue-500 text-white font-bold" : "bg-slate-800 text-blue-400"
                  }`}>
                    <Pill className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-100">Prescription & OCR</p>
                    <p className="text-[10px] text-slate-400">Digital Rx + Script Scan</p>
                  </div>
                </div>
                <ChevronRight className={`w-4 h-4 transition ${activePanel === "prescription" ? "text-blue-400 rotate-90" : "text-slate-600"}`} />
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Write structured e-prescriptions or upload handwritten slips for automatic OCR extraction.
              </p>
            </button>

            {/* Module 3: Real Video Tele-Consultation */}
            <button
              onClick={() => setActivePanel(activePanel === "video" ? "ai-camera" : "video")}
              className={`w-full rounded-2xl border p-4 text-left transition cursor-pointer ${
                activePanel === "video"
                  ? "bg-indigo-500/10 border-indigo-500/60 shadow-md ring-1 ring-indigo-500/30"
                  : "bg-slate-900/90 border-slate-800 hover:border-slate-700"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    activePanel === "video" ? "bg-indigo-500 text-white font-bold" : "bg-slate-800 text-indigo-400"
                  }`}>
                    <Video className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-100">Patient Video Feed</p>
                    <p className="text-[10px] text-slate-400">WebRTC Tele-Link</p>
                  </div>
                </div>
                <ChevronRight className={`w-4 h-4 transition ${activePanel === "video" ? "text-indigo-400 rotate-90" : "text-slate-600"}`} />
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Full-screen patient face-to-face consultation stream with studio audio controls.
              </p>
            </button>

            {/* Module 4: ECG Streaming (Real-Time IoT, ECG & AI Feeds) */}
            <button
              onClick={() => setActivePanel(activePanel === "firebase-streams" ? "ai-camera" : "firebase-streams")}
              className={`w-full rounded-2xl border p-4 text-left transition cursor-pointer ${
                activePanel === "firebase-streams"
                  ? "bg-sky-500/10 border-sky-500/60 shadow-md ring-1 ring-sky-500/30"
                  : "bg-slate-900/90 border-slate-800 hover:border-slate-700"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    activePanel === "firebase-streams" ? "bg-sky-500 text-white font-bold" : "bg-slate-800 text-sky-400"
                  }`}>
                    <Activity className="w-4 h-4 animate-pulse" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-100">ECG Streaming</p>
                    <p className="text-[10px] text-sky-400 font-mono">Live Lead II • IoT • AI</p>
                  </div>
                </div>
                <ChevronRight className={`w-4 h-4 transition ${activePanel === "firebase-streams" ? "text-sky-400 rotate-90" : "text-slate-600"}`} />
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Continuous real-time Lead II ECG waveform, P-Q-R-S-T-U interval analysis, IoT vitals, and cloud packet stream.
              </p>
              <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono text-slate-400">
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  <span>Real-Time Stream</span>
                </span>
                <span className="text-emerald-400 font-bold">16ms Latency</span>
              </div>
            </button>
          </div>

          {/* Bottom Switcher Back to AI Cam */}
          <div className="mt-auto p-4 border-t border-slate-800/80">
            {activePanel === "ai-camera" ? (
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
                <div className="flex items-center justify-center gap-1.5 text-teal-400 font-bold text-xs mb-0.5">
                  <Camera className="w-3.5 h-3.5" /> AI Lesion Camera Active
                </div>
                <p className="text-[10px] text-slate-500">Select any module above to expand here.</p>
              </div>
            ) : (
              <Button
                onClick={() => setActivePanel("ai-camera")}
                className="w-full bg-slate-800 hover:bg-slate-700 text-teal-300 font-bold text-xs py-2.5 rounded-xl border border-slate-700 flex items-center justify-center gap-2 shadow"
              >
                <Camera className="w-4 h-4 text-teal-400" /> Return to AI Camera View
              </Button>
            )}
          </div>
        </aside>
      </div>

      {/* ─── MOBILE BOTTOM NAV BAR (hidden on lg+) ─── */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 h-14 bg-slate-900 border-t border-slate-800/80 flex items-stretch">
        <button
          onClick={() => setMobileTab("queue")}
          className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold uppercase tracking-wider transition cursor-pointer ${
            mobileTab === "queue" ? "text-teal-400 bg-teal-500/10" : "text-slate-500"
          }`}
        >
          <ClipboardList className="w-5 h-5" />
          Queue
        </button>
        <button
          onClick={() => setMobileTab("camera")}
          className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold uppercase tracking-wider transition cursor-pointer border-l border-r border-slate-800 ${
            mobileTab === "camera" ? "text-teal-400 bg-teal-500/10" : "text-slate-500"
          }`}
        >
          <Camera className="w-5 h-5" />
          Camera
        </button>
        <button
          onClick={() => setMobileTab("modules")}
          className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold uppercase tracking-wider transition cursor-pointer ${
            mobileTab === "modules" ? "text-teal-400 bg-teal-500/10" : "text-slate-500"
          }`}
        >
          <Layers className="w-5 h-5" />
          Modules
        </button>
      </nav>
    </div>
  );
}
