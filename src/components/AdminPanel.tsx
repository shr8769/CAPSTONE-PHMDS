import { useState, useEffect } from "react";
import {
  Activity,
  RefreshCw,
  Sliders,
  Heart,
  Thermometer,
  Wind,
  Video,
  VideoOff,
  Mic,
  MicOff,
  TrendingUp,
  Save,
  Database,
  Lock,
  UserPlus,
  Key,
  Phone,
  Shield,
  Clock,
  Users,
  XCircle,
  Search,
  Stethoscope,
} from "lucide-react";
import { Card, Button, Badge } from "@/components/ui";
import { pushVitalsToFirebase, registerDoctorInFirebase, listenToAllConsultations, fetchAllPatients, forceEndConsultation } from "@/utils/firebase";

interface AdminPanelProps {
  currentSessionId: string | null;
  onResetSession: () => void;
}

function getStoredAdminCreds() {
  try {
    const s = localStorage.getItem("phmds_admin_credentials");
    if (s) return JSON.parse(s);
  } catch {}
  return { user: "admin", password: "admin123" };
}

function getStoredPatientCreds() {
  try {
    const s = localStorage.getItem("phmds_patient_credentials");
    if (s) return JSON.parse(s);
  } catch {}
  return { phone: "", otp: "" };
}

export default function AdminPanel({ currentSessionId, onResetSession }: AdminPanelProps) {
  const [adminLoginUser, setAdminLoginUser] = useState(getStoredAdminCreds().user);
  const [adminLoginPass, setAdminLoginPass] = useState(getStoredAdminCreds().password);
  const [patientDefaultPhone, setPatientDefaultPhone] = useState(getStoredPatientCreds().phone);
  const [patientDefaultOtp, setPatientDefaultOtp] = useState(getStoredPatientCreds().otp);

  const [heartRate, setHeartRate] = useState<number>(80);
  const [spo2, setSpo2] = useState<number>(98);
  const [temperature, setTemperature] = useState<number>(98.6);
  const [isVitalsSyncing, setIsVitalsSyncing] = useState<boolean>(false);
  const [isVitalsNull, setIsVitalsNull] = useState<boolean>(false);

  const [doctorForm, setDoctorForm] = useState({
    name: "",
    specialty: "General Physician",
    experience: 5,
    operatingDistrict: ""
  });
  const [createdUidToken, setCreatedUidToken] = useState<string | null>(null);

  const [logs, setLogs] = useState<string[]>(["Admin console initializing..."]);
  const [webrtcMuted, setWebrtcMuted] = useState(false);
  const [webrtcCamOff, setWebrtcCamOff] = useState(false);

  // Admin monitoring state
  const [allConsultations, setAllConsultations] = useState<any[]>([]);
  const [allPatients, setAllPatients] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"consultations" | "patients" | "vitals">("consultations");
  const [patientSearch, setPatientSearch] = useState("");

  useEffect(() => {
    const handleStorageChange = () => {
      setWebrtcMuted(localStorage.getItem("phmds_toggle_audio") === "false");
      setWebrtcCamOff(localStorage.getItem("phmds_toggle_video") === "false");
    };
    handleStorageChange();
    window.addEventListener("storage", handleStorageChange);

    // Listen to all consultations
    const unsub = listenToAllConsultations((consults) => {
      setAllConsultations(consults);
    });

    // Load patients
    fetchAllPatients().then(patients => {
      setAllPatients(patients);
    }).catch(() => {});

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      unsub();
    };
  }, []);

  const addLog = (msg: string) => {
    setLogs((prev) => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev.slice(0, 15)]);
  };

  const handlePushVitals = async () => {
    if (!currentSessionId) {
      alert("No active session. Start a consultation first.");
      return;
    }
    setIsVitalsSyncing(true);
    try {
      if (isVitalsNull) {
        await pushVitalsToFirebase(currentSessionId, { heartRate: null, heartRateSTS: 0, spo2: null, spo2STS: 0, temperature: null, temperatureSTS: 0, timestamp: Date.now() });
        addLog("Cleared telemetry tracking.");
      } else {
        await pushVitalsToFirebase(currentSessionId, {
          heartRate,
          heartRateSTS: Number((0.9 + Math.random() * 0.08).toFixed(2)),
          spo2,
          spo2STS: Number((0.94 + Math.random() * 0.05).toFixed(2)),
          temperature,
          temperatureSTS: Number((0.91 + Math.random() * 0.07).toFixed(2)),
          timestamp: Date.now(),
        });
        addLog(`Pushed Vitals -> HR: ${heartRate}bpm, SpO2: ${spo2}%, Temp: ${temperature}°F`);
      }
    } catch (e) {
      addLog(`Error pushing vitals: ${e}`);
    } finally {
      setIsVitalsSyncing(false);
    }
  };

  const toggleWebRTCAudio = () => {
    const next = !webrtcMuted;
    setWebrtcMuted(next);
    localStorage.setItem("phmds_toggle_audio", String(!next));
    window.dispatchEvent(new Event("storage"));
    addLog(`Audio toggled: ${next ? "MUTED" : "ACTIVE"}`);
  };

  const toggleWebRTCVideo = () => {
    const next = !webrtcCamOff;
    setWebrtcCamOff(next);
    localStorage.setItem("phmds_toggle_video", String(!next));
    window.dispatchEvent(new Event("storage"));
    addLog(`Video toggled: ${next ? "DISABLED" : "STREAMING"}`);
  };

  const handleGeneratePhysician = async () => {
    if (!doctorForm.name.trim()) {
      alert("Enter doctor name.");
      return;
    }
    try {
      const uniqueUid = await registerDoctorInFirebase(doctorForm);
      setCreatedUidToken(uniqueUid);
      addLog(`Doctor created: ${doctorForm.name} (UID: ${uniqueUid})`);
      alert(`Doctor UID: ${uniqueUid}`);
    } catch (error) {
      console.error("Firebase error", error);
    }
  };

  const handleForceEnd = async (id: string) => {
    await forceEndConsultation(id);
    addLog(`Force-ended consultation: ${id}`);
  };

  const filteredPatients = allPatients.filter(p =>
    !patientSearch || p.name?.toLowerCase().includes(patientSearch.toLowerCase()) || p.phone?.includes(patientSearch)
  );

  return (
    <div className="mx-auto max-w-7xl p-4 animate-fade-in">
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Admin Control Panel</h1>
          <p className="text-sm text-slate-500 font-medium mt-1">Dashboard Management • User Oversight • System Configuration</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="outline" className="px-3 py-1 bg-purple-50 border-purple-200 text-purple-700 font-bold uppercase tracking-wider text-[10px]">
            System Root Access
          </Badge>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-1 mb-6 bg-slate-100 p-1 rounded-xl w-full sm:w-fit">
        {([
          { id: "consultations", label: "Live Consultations", icon: Clock },
          { id: "patients", label: "Patient Registry", icon: Users },
          { id: "vitals", label: "IoT Vitals + Config", icon: Sliders },
        ] as const).map(tab => (
          <button key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === tab.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            <tab.icon className="h-3.5 w-3.5" /> {tab.label}
          </button>
        ))}
      </div>

      {/* TAB: Live Consultations */}
      {activeTab === "consultations" && (
        <div className="space-y-4">
          <Card className="p-5 bg-white border border-slate-200 shadow-sm">
            <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-2 mb-4">
              <Activity className="h-4 w-4 text-indigo-600" /> Active Consultations ({allConsultations.length})
            </h3>
            {allConsultations.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs">
                <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="font-medium">No active consultations</p>
                <p className="text-[10px] mt-1">Patient-created sessions will appear here in real-time</p>
              </div>
            ) : (
              <div className="space-y-2">
                {allConsultations.map((c) => (
                  <div key={c._firestoreId || c.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                    <div className="flex items-center gap-3 min-w-0">
                      <Badge variant={c.status === "in-progress" ? "success" : "critical"} className="text-[9px] font-bold px-1.5 py-0">
                        {c.status}
                      </Badge>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 truncate">{c.patientName || "—"}</p>
                        <p className="text-[10px] text-slate-400 font-mono">ID: {(c.id || "").slice(0, 12)}… | Doctor: {c.doctorId || "—"}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] text-slate-400">{new Date(c.timestamp || c.createdAt).toLocaleTimeString()}</span>
                      <button onClick={() => handleForceEnd(c.id)}
                        className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="Force end consultation"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB: Patient Registry */}
      {activeTab === "patients" && (
        <div className="space-y-4">
          <Card className="p-5 bg-white border border-slate-200 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-600" /> Registered Patients ({allPatients.length})
              </h3>
              <div className="relative">
                <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  placeholder="Search by name or phone..."
                  className="pl-7 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-300 w-48"
                />
              </div>
            </div>
            {filteredPatients.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs">
                <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="font-medium">{patientSearch ? "No matching patients" : "No patients registered yet"}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-400 border-b border-slate-100">
                      <th className="pb-2 font-bold">Name</th>
                      <th className="pb-2 font-bold">Phone</th>
                      <th className="pb-2 font-bold">Age/Gender</th>
                      <th className="pb-2 font-bold">District</th>
                      <th className="pb-2 font-bold">Registered</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPatients.map((p) => (
                      <tr key={p.id} className="border-b border-slate-50 text-slate-700">
                        <td className="py-2.5 font-semibold">{p.name || "—"}</td>
                        <td className="py-2.5 font-mono text-slate-400">{p.phone || "—"}</td>
                        <td className="py-2.5">{p.age || "—"} / {p.gender || "—"}</td>
                        <td className="py-2.5">{p.district || "—"}</td>
                        <td className="py-2.5 text-slate-400">{p.registeredDate ? new Date(p.registeredDate).toLocaleDateString() : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB: IoT Vitals + Config */}
      {activeTab === "vitals" && (
        <div className="space-y-6">
          {/* Login Credential Management */}
          <Card className="p-5 bg-white border border-slate-200 shadow-sm space-y-4">
            <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Lock className="h-4 w-4 text-indigo-600" /> Login Credential Management
            </h3>
            <div className="grid gap-4 sm:grid-cols-2 text-xs border-b border-slate-100 pb-4">
              <div>
                <label className="block font-bold text-slate-600 mb-1 flex items-center gap-1.5">
                  <Shield className="h-3 w-3 text-purple-500" /> Admin Username
                </label>
                <input type="text" value={adminLoginUser} onChange={(e) => setAdminLoginUser(e.target.value)}
                  className="w-full border rounded-xl p-3 font-mono text-xs bg-slate-50 focus:ring-2 focus:ring-purple-500" />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1 flex items-center gap-1.5">
                  <Key className="h-3 w-3 text-purple-500" /> Admin Password
                </label>
                <input type="password" value={adminLoginPass} onChange={(e) => setAdminLoginPass(e.target.value)}
                  className="w-full border rounded-xl p-3 font-mono text-xs bg-slate-50 focus:ring-2 focus:ring-purple-500" />
              </div>
              <Button onClick={() => {
                localStorage.setItem("phmds_admin_credentials", JSON.stringify({ user: adminLoginUser, password: adminLoginPass }));
                window.dispatchEvent(new Event("storage"));
                addLog("Admin credentials saved.");
              }} className="bg-purple-600 hover:bg-purple-700 font-bold text-xs py-2.5">
                <Save className="h-3.5 w-3.5 mr-1" /> Save Admin Credentials
              </Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 text-xs pt-2">
              <div>
                <label className="block font-bold text-slate-600 mb-1 flex items-center gap-1.5">
                  <Phone className="h-3 w-3 text-indigo-500" /> Default Patient Phone
                </label>
                <input type="text" value={patientDefaultPhone} onChange={(e) => setPatientDefaultPhone(e.target.value)}
                  className="w-full border rounded-xl p-3 font-mono text-xs bg-slate-50 focus:ring-2 focus:ring-indigo-500" />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1 flex items-center gap-1.5">
                  <Key className="h-3 w-3 text-indigo-500" /> Default Patient OTP
                </label>
                <input type="password" value={patientDefaultOtp} onChange={(e) => setPatientDefaultOtp(e.target.value)}
                  className="w-full border rounded-xl p-3 font-mono text-xs bg-slate-50 focus:ring-2 focus:ring-indigo-500" />
              </div>
              <Button onClick={() => {
                localStorage.setItem("phmds_patient_credentials", JSON.stringify({ phone: patientDefaultPhone, otp: patientDefaultOtp }));
                window.dispatchEvent(new Event("storage"));
                addLog("Patient credentials saved.");
              }} className="bg-indigo-600 hover:bg-indigo-700 font-bold text-xs py-2.5">
                <Save className="h-3.5 w-3.5 mr-1" /> Save Patient Credentials
              </Button>
            </div>
          </Card>

          {/* Doctor Provisioning */}
          <Card className="p-5 bg-white border border-slate-200 shadow-sm space-y-4">
            <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-emerald-600" /> Provision Doctor Accounts
            </h3>
            <div className="grid gap-4 sm:grid-cols-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Full Doctor Name</label>
                <input placeholder="Enter Doctor Name" value={doctorForm.name}
                  onChange={e => setDoctorForm(p => ({ ...p, name: e.target.value }))}
                  className="w-full border rounded-xl p-3 text-xs" />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Specialty</label>
                <select value={doctorForm.specialty}
                  onChange={e => setDoctorForm(p => ({ ...p, specialty: e.target.value }))}
                  className="w-full border rounded-xl p-3 text-xs bg-white">
                  <option>General Physician</option>
                  <option>Dermatologist</option>
                  <option>Pediatrician</option>
                  <option>Cardiologist</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Experience (years)</label>
                <input type="number" value={doctorForm.experience}
                  onChange={e => setDoctorForm(p => ({ ...p, experience: parseInt(e.target.value) || 0 }))}
                  className="w-full border rounded-xl p-3 text-xs" />
              </div>
            </div>
            <button onClick={handleGeneratePhysician}
              className="w-full bg-slate-900 text-white font-black p-3.5 rounded-xl text-xs hover:bg-slate-800 transition shadow-sm cursor-pointer">
              Generate Secure Access UID Token
            </button>
            {createdUidToken && (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs">
                <strong>Doctor Created.</strong> Share this UID with the practitioner:
                <div className="mt-2 font-mono font-black text-sm bg-white border border-emerald-300 px-3 py-1.5 rounded-lg inline-block text-emerald-700 tracking-wider">
                  {createdUidToken}
                </div>
              </div>
            )}
          </Card>

          {/* IoT Simulator */}
          <div className="grid gap-6 md:grid-cols-3">
            <div className="md:col-span-2 space-y-6">
              <Card className="p-5 bg-white border border-slate-200 shadow-sm space-y-5">
                <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <Sliders className="h-4 w-4 text-indigo-600" /> IoT Sensor Simulator
                    </h2>
                    <p className="text-[11px] text-slate-400 mt-0.5">Push vitals to any active consultation</p>
                  </div>
                  <Badge variant={currentSessionId ? "success" : "critical"} className="font-black px-2.5 py-1 text-[10px]">
                    {currentSessionId ? `Session: ${currentSessionId.slice(0, 8)}` : "No Active Session"}
                  </Badge>
                </div>
                <div className="grid gap-4 sm:grid-cols-3 text-xs">
                  <div className="p-3 bg-rose-50/50 border border-rose-100/70 rounded-xl space-y-2">
                    <label className="font-extrabold text-rose-800 flex items-center gap-1.5 uppercase text-[10px]">
                      <Heart className="h-3.5 w-3.5" /> Heart Rate ({heartRate} BPM)
                    </label>
                    <input type="range" min="40" max="180" value={heartRate}
                      onChange={(e) => setHeartRate(Number(e.target.value))} className="w-full accent-rose-600" />
                  </div>
                  <div className="p-3 bg-blue-50/50 border border-blue-100/70 rounded-xl space-y-2">
                    <label className="font-extrabold text-blue-800 flex items-center gap-1.5 uppercase text-[10px]">
                      <Wind className="h-3.5 w-3.5" /> SpO2 ({spo2}%)
                    </label>
                    <input type="range" min="70" max="100" value={spo2}
                      onChange={(e) => setSpo2(Number(e.target.value))} className="w-full accent-blue-600" />
                  </div>
                  <div className="p-3 bg-amber-50/50 border border-amber-100/70 rounded-xl space-y-2">
                    <label className="font-extrabold text-amber-800 flex items-center gap-1.5 uppercase text-[10px]">
                      <Thermometer className="h-3.5 w-3.5" /> Temperature ({temperature}°F)
                    </label>
                    <input type="range" min="94" max="106" step="0.1" value={temperature}
                      onChange={(e) => setTemperature(Number(e.target.value))} className="w-full accent-amber-600" />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-600">
                    <input type="checkbox" checked={isVitalsNull}
                      onChange={(e) => setIsVitalsNull(e.target.checked)}
                      className="rounded text-indigo-600 h-4 w-4" />
                    Send NULL payload (simulate disconnected hardware)
                  </label>
                  <Button onClick={handlePushVitals} disabled={isVitalsSyncing}
                    className="bg-indigo-600 hover:bg-indigo-700 font-extrabold px-5 rounded-xl shadow-sm h-10 text-xs">
                    {isVitalsSyncing ? <RefreshCw className="h-4 w-4 animate-spin" /> : "Transmit Vitals"}
                  </Button>
                </div>
              </Card>

              {/* WebRTC Controls */}
              <Card className="p-5 bg-white border border-slate-200 shadow-sm space-y-4">
                <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <Video className="h-4 w-4 text-indigo-600" /> WebRTC Controls
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Button variant={webrtcMuted ? "critical" : "ghost"} onClick={toggleWebRTCAudio}
                    className="font-extrabold py-3 rounded-xl text-xs flex items-center justify-center gap-2">
                    {webrtcMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                    {webrtcMuted ? "Audio Muted" : "Mute Audio"}
                  </Button>
                  <Button variant={webrtcCamOff ? "critical" : "ghost"} onClick={toggleWebRTCVideo}
                    className="font-extrabold py-3 rounded-xl text-xs flex items-center justify-center gap-2">
                    {webrtcCamOff ? <VideoOff className="h-4 w-4" /> : <Video className="h-4 w-4" />}
                    {webrtcCamOff ? "Camera Disabled" : "Disable Camera"}
                  </Button>
                </div>
              </Card>
            </div>

            {/* Log Panel */}
            <div className="md:col-span-1 space-y-6">
              <Card className="p-4 bg-slate-950 text-emerald-400 font-mono text-[10px] border border-slate-800 shadow-xl rounded-xl space-y-2">
                <div className="flex justify-between items-center text-[9px] text-slate-500 uppercase tracking-widest font-extrabold border-b border-slate-800 pb-1.5">
                  <span>Event Log</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
                </div>
                <div className="max-h-40 overflow-y-auto space-y-1.5 leading-relaxed">
                  {logs.map((log, i) => (
                    <p key={i} className="animate-slide-up first:font-bold first:text-white">{log}</p>
                  ))}
                </div>
              </Card>
              <Card className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                  <Database className="h-4 w-4 text-slate-400" /> Buffer Controls
                </div>
                <Button variant="ghost" className="text-xs text-red-600 border-red-200 hover:bg-red-50 h-auto py-2 px-3" onClick={onResetSession}>
                  Reset Engine Buffers
                </Button>
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
