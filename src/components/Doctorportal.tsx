import { useState, useEffect } from "react";
import { 
  Stethoscope, 
  Activity, 
  ClipboardList, 
  LogIn,
  CheckCircle,
  XCircle,
  Upload,
  FileText,
  Bot,
  Scan,
  Pill,
  Search,
  Book,
  MessageCircle,
  RefreshCcw,
  Camera,
} from "lucide-react";
import { Card, Button, Badge } from "@/components/ui";
import { 
  checkDoctorAuthentication, 
  listenToLiveConsultations, 
  updateConsultationStatus, 
  fetchConsultationsByDoctor,
  uploadPrescriptionImage,
  createOcrJob,
  listenToOcrJob
} from "@/utils/firebase";

import WebRTCFeed from "./WebRTCFeed";
import PrescriptionPanel from "./PrescriptionPanel";
import type { Session, Prescription } from "@/types";
import { maskPhone } from "@/utils/rbac";

function dataURLtoBlob(dataurl: string) {
  const arr = dataurl.split(',');
  const mimeMatch = arr[0].match(/:(.*?);/);
  if (!mimeMatch) return new Blob();
  const mime = mimeMatch[1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while(n--){
      u8arr[n] = bstr.charCodeAt(n);
  }
  return new Blob([u8arr], {type:mime});
}

interface DoctorPortalProps {
  doctorUid?: string;
  session?: Session;
  onEndSession?: () => void;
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
  const [isQueueRefreshing, setIsQueueRefreshing] = useState(false);

  // OCR State
  const [ocrJobId, setOcrJobId] = useState<string | null>(null);
  const [ocrStatus, setOcrStatus] = useState<'idle' | 'uploading' | 'processing' | 'completed' | 'failed'>('idle');
  const [ocrResult, setOcrResult] = useState<any>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);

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
    if (!inputToken.trim()) return alert("Please enter your provider verification token string.");
    setAuthLoading(true);
    checkDoctorAuthentication(inputToken, (profile) => {
      if (profile) {
        setCurrentDoctor(profile);
        sessionStorage.setItem("phmds_doctor_uid", inputToken.trim().toUpperCase());
      } else {
        alert("Authentication failed. Invalid UID Token Key.");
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
        patientId: item.patientId, 
        doctorId: currentDoctor.id, 
        status: "Active" 
      },
      patient: { 
        id: item.patientId, 
        name: item.patientName || "", 
        age: item.patientAge, 
        gender: item.patientGender || "", 
        phone: maskPhone(item.patientPhone || ""),
        language: item.language || "",
        village: item.patientVillage || "",
        district: item.patientDistrict || "",
        registeredDate: new Date().toISOString(),
      },
      intake: item.intake || { bodyParts: item.bodyParts || [], symptoms: item.symptoms || [] },
      doctor: currentDoctor,
      aiAnalysis: null,
      yolo: null,
      vitals: null,
    };
    setActiveConsultation(loaded);
  };

  const handleReject = (item: any) => {
    updateConsultationStatus(item.id, "completed");
  };

  const handleCloseFile = () => {
    if (activeConsultation?.consultation?.id) {
      updateConsultationStatus(activeConsultation.consultation.id, "active");
    }
    setLatestPrescription(null);
    setOcrStatus('idle');
    setOcrResult(null);
    setActiveConsultation(null);
  };

  const handlePrescriptionSave = async (prescription: Prescription) => {
    setLatestPrescription(prescription);

    if (prescription.uploadedFile && prescription.uploadedFile.dataUrl) {
      if (!activeConsultation) return;
      
      try {
        setOcrStatus('uploading');
        setOcrError(null);
        setOcrResult(null);
        
        const jobId = `job_${Date.now()}`;
        setOcrJobId(jobId);
        
        // Convert to blob and upload
        const blob = dataURLtoBlob(prescription.uploadedFile.dataUrl);
        const file = new File([blob], prescription.uploadedFile.name || "prescription.jpg", { type: blob.type });
        
        const consultationId = activeConsultation.consultation.id;
        const patientId = activeConsultation.patient.id;
        
        let imagePath = "";
        try {
          imagePath = await uploadPrescriptionImage(consultationId, jobId, file);
        } catch (uploadErr) {
          console.warn("Storage upload failed, falling back to base64 embedded image", uploadErr);
        }
        
        setOcrStatus('processing');
        await createOcrJob(jobId, patientId, consultationId, imagePath, !imagePath ? prescription.uploadedFile.dataUrl : undefined);
        
        // Listen to job
        listenToOcrJob(jobId, (data) => {
          if (data.status === 'completed') {
            setOcrStatus('completed');
            setOcrResult(data);
          } else if (data.status === 'failed') {
            setOcrStatus('failed');
            setOcrError(data.error || "Unknown error occurred during OCR.");
          }
        });
        
      } catch (err: any) {
        console.error(err);
        setOcrStatus('failed');
        setOcrError(err.message || "Failed to initiate OCR job.");
      }
    }
  };

  // --- AUTHENTICATION SCREEN ---
  if (!currentDoctor) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <Card className="p-6 max-w-md w-full bg-white border border-slate-200 shadow-xl space-y-4">
          <div className="text-center space-y-1">
            <div className="h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-2">
              <Stethoscope className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">Physician Access Terminal</h2>
            <p className="text-xs text-slate-400">Provide your system admin token key to connect to your active workspace.</p>
          </div>
          {authLoading && (
            <div className="flex items-center justify-center gap-2 text-xs text-indigo-600 font-semibold">
              <Activity className="h-4 w-4 animate-spin" /> Authenticating...
            </div>
          )}
          {!authLoading && (
            <div className="space-y-3 text-xs">
              <input 
                placeholder="e.g. DR-4192" 
                value={inputToken} 
                onChange={e => setInputToken(e.target.value)}
                onKeyDown={e => e.key === "Enter" && verifyDoctorCredentials()}
                className="w-full text-center tracking-widest uppercase font-mono border text-sm rounded-xl p-3.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
              <Button onClick={verifyDoctorCredentials} className="w-full bg-indigo-600 hover:bg-indigo-700 py-3.5 font-bold rounded-xl text-xs flex items-center justify-center gap-2">
                <LogIn className="h-4 w-4" /> Verify Credentials & Open Streams
              </Button>
            </div>
          )}
        </Card>
      </div>
    );
  }

  // --- MAIN DOCTOR DASHBOARD ---
  return (
    <div className="mx-auto max-w-7xl p-4 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-slate-900 text-white p-5 rounded-2xl gap-4 shadow-md">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-sm text-white">
            <Stethoscope className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold">Welcome, {currentDoctor.name}</h2>
            <p className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider">{currentDoctor.specialty} &bull; ID: {currentDoctor.id}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <Badge variant="success" className="bg-emerald-950 text-emerald-400 border border-emerald-900 font-bold">Connected</Badge>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* LEFT COLUMN */}
        <div className="space-y-6">
          {/* SECTION 1: Accept/Reject Consultation Queue */}
          <Card className="p-4 bg-white border border-slate-200 space-y-4">
            <div className="border-b pb-2 flex justify-between items-center">
              <h3 className="font-bold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-slate-500" /> Incoming Consultations
              </h3>
              <Badge className={`text-[9px] font-bold ${liveConsultationQueue.length > 0 ? "bg-emerald-100 text-emerald-700 border border-emerald-200" : "bg-slate-100 text-slate-500 border border-slate-200"}`}>
                {liveConsultationQueue.length} Pending
              </Badge>
            </div>
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {liveConsultationQueue.length === 0 ? (
                <div className="text-center py-12 px-4 space-y-3">
                  <Activity className="h-6 w-6 text-slate-300 mx-auto animate-pulse" />
                  <p className="text-xs text-slate-400 font-medium">No incoming consultations.</p>
                  <Button variant="outline" className="h-auto py-1.5 px-3 text-[10px] text-slate-500 gap-1.5 rounded-full" onClick={() => {
                    setLiveConsultationQueue([{
                      id: 'mock_session_123',
                      patientId: 'patient_789',
                      patientName: 'Jane Doe',
                      patientAge: 34,
                      patientGender: 'Female',
                      patientVillage: 'Rural Clinic A',
                      language: 'English',
                      symptoms: ['Skin Lesion', 'Itching', 'Discoloration']
                    }]);
                  }}>
                    <RefreshCcw className="h-3 w-3" /> Load Mock Patient
                  </Button>
                </div>
              ) : (
                liveConsultationQueue.map((item) => (
                  <div key={item.id} className="p-3.5 border border-slate-100 hover:border-indigo-300 bg-slate-50/50 rounded-xl transition text-xs space-y-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-bold text-slate-800">{item.patientName || "Patient"}</p>
                        <p className="text-[10px] text-slate-400">{item.patientVillage || item.patientDistrict || "—"} &bull; {item.language || "—"}</p>
                      </div>
                      <Badge variant="info" className="text-[9px] font-bold px-1.5 py-0">New</Badge>
                    </div>
                    {item.symptoms?.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {item.symptoms.slice(0, 4).map((s: string) => (
                          <span key={s} className="text-[9px] bg-slate-100 px-1.5 py-0.5 rounded font-medium">{s}</span>
                        ))}
                      </div>
                    )}
                    <div className="flex gap-2 pt-1">
                      <Button onClick={() => handleAccept(item)}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-[10px] py-2 h-auto font-bold rounded-lg flex items-center justify-center gap-1">
                        <CheckCircle className="h-3 w-3" /> Accept
                      </Button>
                      <Button onClick={() => handleReject(item)}
                        variant="ghost"
                        className="flex-1 border-rose-200 text-rose-600 hover:bg-rose-50 text-[10px] py-2 h-auto font-bold rounded-lg flex items-center justify-center gap-1">
                        <XCircle className="h-3 w-3" /> Reject
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* SECTION 2: OCR Section */}
          <Card className={`p-4 ${ocrStatus === 'idle' ? 'bg-slate-50/50 border-dashed opacity-75' : 'bg-white shadow-md border-emerald-100'} border border-slate-200 space-y-3 relative overflow-hidden transition-all duration-500`}>
            {ocrStatus === 'idle' && <div className="absolute inset-0 bg-[repeating-linear-gradient(45deg,transparent,transparent_10px,rgba(0,0,0,0.02)_10px,rgba(0,0,0,0.02)_20px)]" />}
            
            <div className="relative border-b border-slate-200 pb-2 flex items-center gap-2">
              <Scan className={`h-4 w-4 ${ocrStatus === 'completed' ? 'text-emerald-500' : 'text-slate-400'}`} />
              <h3 className="font-bold text-xs text-slate-600 uppercase tracking-wider">OCR Prescription Intelligence</h3>
              
              {ocrStatus === 'idle' && <Badge variant="outline" className="text-[8px] font-bold ml-auto bg-slate-100 text-slate-500 border-slate-200">Awaiting Upload</Badge>}
              {ocrStatus === 'uploading' && <Badge variant="outline" className="text-[8px] font-bold ml-auto bg-indigo-50 text-indigo-600 border-indigo-200">Uploading Image...</Badge>}
              {ocrStatus === 'processing' && <Badge variant="outline" className="text-[8px] font-bold ml-auto bg-amber-50 text-amber-600 border-amber-200 animate-pulse">AI Analyzing...</Badge>}
              {ocrStatus === 'completed' && <Badge variant="outline" className="text-[8px] font-bold ml-auto bg-emerald-50 text-emerald-600 border-emerald-200">Extraction Complete</Badge>}
              {ocrStatus === 'failed' && <Badge variant="outline" className="text-[8px] font-bold ml-auto bg-rose-50 text-rose-600 border-rose-200">Failed</Badge>}
            </div>

            <div className="relative min-h-[120px]">
              {ocrStatus === 'idle' && (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div className="h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center mb-3">
                    <FileText className="h-5 w-5 text-slate-400" />
                  </div>
                  <p className="text-xs text-slate-500 font-medium max-w-sm">
                    Upload a handwritten prescription to automatically extract medicines and dosages.
                  </p>
                </div>
              )}

              {(ocrStatus === 'uploading' || ocrStatus === 'processing') && (
                <div className="flex flex-col items-center justify-center py-8 text-center space-y-4">
                  <Activity className="h-8 w-8 text-indigo-500 animate-spin" />
                  <div>
                    <p className="text-xs font-bold text-slate-700">
                      {ocrStatus === 'uploading' ? 'Sending image to secure storage...' : 'Running Google Gemini OCR Vision Pipeline...'}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-1">This usually takes about 5-10 seconds</p>
                  </div>
                </div>
              )}

              {ocrStatus === 'failed' && (
                <div className="flex flex-col items-center justify-center py-6 text-center">
                  <XCircle className="h-8 w-8 text-rose-400 mb-2" />
                  <p className="text-xs font-bold text-rose-700">OCR Pipeline Failed</p>
                  <p className="text-[10px] text-rose-500 mt-1 max-w-xs">{ocrError || "An unknown error occurred"}</p>
                </div>
              )}

              {ocrStatus === 'completed' && ocrResult && (
                <div className="space-y-3 py-2">
                  <div className="flex justify-between items-center bg-slate-50 p-2 rounded-md border border-slate-100">
                    <span className="text-[10px] font-bold text-slate-500 uppercase">Confidence Score</span>
                    <span className={`text-xs font-bold ${ocrResult.overallConfidence > 0.8 ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {Math.round((ocrResult.overallConfidence || 1.0) * 100)}%
                    </span>
                  </div>
                  
                  <div className="space-y-2">
                    {ocrResult.medications?.map((med: any, idx: number) => (
                      <div key={idx} className="bg-white border border-slate-200 rounded-lg p-3 shadow-sm hover:border-indigo-300 transition-colors">
                        <div className="flex justify-between items-start mb-1">
                          <span className="font-bold text-sm text-slate-800">{med.name}</span>
                          {med.frequency && <Badge className="bg-indigo-50 text-indigo-700 border-indigo-100 text-[9px] px-1.5 py-0 rounded">{med.frequency}</Badge>}
                        </div>
                        <div className="flex gap-2 text-[10px] text-slate-500 font-medium">
                          {med.strength && <span><span className="text-slate-400">Dose:</span> {med.strength}</span>}
                          {med.duration && <span>&bull; <span className="text-slate-400">Duration:</span> {med.duration}</span>}
                        </div>
                      </div>
                    ))}
                  </div>

                  {ocrResult.warnings && ocrResult.warnings.length > 0 && (
                    <div className="mt-3 p-2 bg-amber-50 border border-amber-200 rounded-md">
                      <p className="text-[10px] font-bold text-amber-800 mb-1">Pharmacological Warnings</p>
                      <ul className="list-disc pl-4 text-[10px] text-amber-700 space-y-0.5">
                        {ocrResult.warnings.map((w: string, i: number) => <li key={i}>{w}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-6">
          {/* SECTION 0: WebRTC Video Feeds */}
          {activeConsultation && (
            <div className="flex flex-col gap-4">
              {/* Primary Doctor-Patient Stream */}
              <Card className="p-4 bg-white border border-slate-200 space-y-3">
                <div className="border-b pb-2 flex items-center gap-2">
                  <Activity className="h-4 w-4 text-slate-500" />
                  <h3 className="font-bold text-xs text-slate-800 uppercase tracking-wider">Tele-Consultation Stream</h3>
                </div>
                <div className="h-[250px] sm:h-[300px] w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 relative">
                  <WebRTCFeed consultationId={activeConsultation.consultation.id} role="doctor" autoStart />
                </div>
              </Card>

              {/* AI Camera Stream (Mock) */}
              <Card className="p-4 bg-slate-50/50 border border-slate-200 border-dashed opacity-75 space-y-3">
                <div className="border-b border-slate-200 pb-2 flex items-center gap-2">
                  <Camera className="h-4 w-4 text-slate-400" />
                  <h3 className="font-bold text-xs text-slate-600 uppercase tracking-wider">AI Camera Stream (Patient Side)</h3>
                  <Badge variant="outline" className="text-[8px] font-bold ml-auto bg-slate-100 text-slate-500 border-slate-200">Mock Mode</Badge>
                </div>
                <div className="h-[250px] sm:h-[300px] w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-200 relative flex flex-col items-center justify-center">
                  <Camera className="h-10 w-10 text-slate-400 mb-2" />
                  <p className="text-xs text-slate-500 font-medium">AI Camera feed will appear here</p>
                  <p className="text-[10px] text-slate-400">Awaiting hardware integration</p>
                </div>
              </Card>
            </div>
          )}

          {/* SECTION 3: Prescription (write or upload) */}
          <Card className="p-4 bg-white border border-slate-200 space-y-3">
            <div className="border-b pb-2 flex items-center gap-2">
              <Pill className="h-4 w-4 text-slate-500" />
              <h3 className="font-bold text-xs text-slate-800 uppercase tracking-wider">Prescription</h3>
              {!activeConsultation && (
                <Badge variant="outline" className="text-[8px] font-bold ml-auto bg-slate-100 text-slate-500 border-slate-200">Select Consultation First</Badge>
              )}
            </div>
            {activeConsultation ? (
              <PrescriptionPanel onPrescribed={handlePrescriptionSave} />
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="h-10 w-10 rounded-full bg-slate-50 flex items-center justify-center mb-3">
                  <Upload className="h-5 w-5 text-slate-300" />
                </div>
                <Button variant="outline" disabled className="h-auto py-1.5 px-3 text-[10px] text-slate-400 gap-1.5 rounded-full border-slate-200">
                  <Upload className="h-3 w-3" /> Upload Prescription
                </Button>
              </div>
            )}
          </Card>

          {/* SECTION 4: RAG Chatbot Placeholder */}
          <Card className="p-4 bg-slate-50/50 border border-slate-200 border-dashed opacity-75 space-y-3 relative overflow-hidden">
            <div className="absolute inset-0 bg-[repeating-linear-gradient(45deg,transparent,transparent_10px,rgba(0,0,0,0.02)_10px,rgba(0,0,0,0.02)_20px)]" />
            <div className="relative border-b border-slate-200 pb-2 flex items-center gap-2">
              <Bot className="h-4 w-4 text-slate-400" />
              <h3 className="font-bold text-xs text-slate-600 uppercase tracking-wider">Clinical RAG Assistant</h3>
              <Badge variant="outline" className="text-[8px] font-bold ml-auto bg-slate-100 text-slate-500 border-slate-200">Coming Soon</Badge>
            </div>
            <div className="relative flex flex-col items-center justify-center py-8 text-center">
              <div className="h-10 w-10 rounded-full bg-indigo-50/50 flex items-center justify-center mb-3">
                <Bot className="h-5 w-5 text-indigo-300" />
              </div>
              <p className="text-xs text-slate-500 font-medium max-w-sm">
                RAG-powered chatbot will answer clinical questions using patient history, past consultations, and medical knowledge base.
              </p>
              <div className="flex items-center justify-center gap-2 mt-3 text-[10px] text-slate-400">
                <span className="flex items-center gap-1"><Search className="h-3 w-3" /> Semantic Search</span>
                <span>&bull;</span>
                <span className="flex items-center gap-1"><Book className="h-3 w-3" /> Knowledge Base</span>
                <span>&bull;</span>
                <span className="flex items-center gap-1"><MessageCircle className="h-3 w-3" /> Q&A</span>
              </div>
            </div>
          </Card>

          {/* SECTION 5: Patient History */}
          <Card className="p-4 bg-white border border-slate-200 space-y-3">
            <div className="border-b pb-2 flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-slate-500" />
              <h3 className="font-bold text-xs text-slate-800 uppercase tracking-wider">Patient History</h3>
              {!historyLoading && (
                <Badge className={`text-[9px] font-bold ml-auto ${patientHistory.length > 0 ? "bg-emerald-100 text-emerald-700 border border-emerald-200" : "bg-slate-100 text-slate-500 border border-slate-200"}`}>
                  {patientHistory.length} Seen
                </Badge>
              )}
            </div>
            {historyLoading ? (
              <div className="flex items-center justify-center py-8">
                <Activity className="h-5 w-5 text-slate-300 animate-spin" />
              </div>
            ) : patientHistory.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <p className="text-xs text-slate-400 font-medium">No past consultations yet.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {patientHistory.map((item) => (
                  <div key={item.id} className="p-3 border border-slate-100 rounded-xl text-xs space-y-1 hover:border-indigo-200 transition">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-bold text-slate-800">{item.patientName || "Unknown"}</p>
                        <p className="text-[10px] text-slate-400">
                          {item.patientVillage || item.patientDistrict || "—"} 
                          {item.patientAge ? ` \u2022 ${item.patientAge} yrs` : ""}
                        </p>
                      </div>
                      <Badge variant={item.status === "completed" ? "outline" : "success"} className="text-[8px] font-bold">
                        {item.status === "completed" ? "Completed" : "In Progress"}
                      </Badge>
                    </div>
                    {item.symptoms?.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {item.symptoms.slice(0, 3).map((s: string) => (
                          <span key={s} className="text-[8px] bg-slate-50 px-1.5 py-0.5 rounded font-medium text-slate-500">{s}</span>
                        ))}
                      </div>
                    )}
                    {item.timestamp && (
                      <p className="text-[9px] text-slate-300 mt-1">{new Date(item.timestamp).toLocaleDateString()}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Active Consultation Summary Bar */}
      {activeConsultation && (
        <Card className="p-3 bg-indigo-50 border border-indigo-100 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-3 text-xs">
            <CheckCircle className="h-4 w-4 text-emerald-600" />
            <span className="font-bold text-slate-800">
              Active: {activeConsultation.patient?.name || "Patient"}
            </span>
            <span className="text-slate-400">&bull;</span>
            <span className="text-slate-500">{activeConsultation.patient?.village || activeConsultation.patient?.district || "—"}</span>
            <span className="text-slate-400">&bull;</span>
            <span className="text-slate-500">{activeConsultation.patient?.age || "—"} yrs</span>
          </div>
          <div className="flex gap-2">
            <Button onClick={handleCloseFile}
              variant="ghost"
              className="text-[10px] py-1.5 h-auto font-bold border-slate-300 rounded-lg">
              Close File
            </Button>
            {onEndSession && (
              <Button onClick={() => {
                if (activeConsultation?.consultation?.id) {
                  updateConsultationStatus(activeConsultation.consultation.id, "completed");
                }
                setActiveConsultation(null);
                onEndSession();
              }}
                className="text-[10px] py-1.5 h-auto font-bold bg-rose-600 hover:bg-rose-700 rounded-lg">
                End Session
              </Button>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
