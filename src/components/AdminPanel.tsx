import { useState, useEffect } from "react";
import {
  Activity,
  Trash2,
  RefreshCw,
  Sliders,
  Heart,
  Thermometer,
  Wind,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Users,
  MapPin,
  TrendingUp,
  AlertTriangle,
  Save,
  CheckCircle,
  Database
} from "lucide-react";
import { Card, Button, Badge } from "@/components/ui";
import { mockDoctors, mockPatients, mockConsultations } from "@/data/mockData";
import { pushVitalsToFirebase, listenToVitalsFromFirebase } from "@/utils/firebase";
import type { Doctor, Vitals } from "@/types";

interface AdminPanelProps {
  currentSessionId: string | null;
  onResetSession: () => void;
}

export default function AdminPanel({ currentSessionId, onResetSession }: AdminPanelProps) {
  // --- IoT Vitals Control States ---
  const [heartRate, setHeartRate] = useState<number>(80);
  const [spo2, setSpo2] = useState<number>(98);
  const [temperature, setTemperature] = useState<number>(98.6);
  const [isVitalsSyncing, setIsVitalsSyncing] = useState<boolean>(false);
  const [isVitalsNull, setIsVitalsNull] = useState<boolean>(false);

  // --- Doctor Registry States ---
  const [doctorsList, setDoctorsList] = useState<Doctor[]>([]);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  // --- WebRTC & Call Control States ---
  const [latency, setLatency] = useState<number>(85);
  const [packetLoss, setPacketLoss] = useState<number>(0.2);
  const [patientVideo, setPatientVideo] = useState<boolean>(true);
  const [patientAudio, setPatientAudio] = useState<boolean>(true);
  const [doctorVideo, setDoctorVideo] = useState<boolean>(true);
  const [doctorAudio, setDoctorAudio] = useState<boolean>(true);

  // --- Disease Analytics & Weather States ---
  const [selectedRegion, setSelectedRegion] = useState<string>("Warangal");
  const [weatherTemp, setWeatherTemp] = useState<number>(33);
  const [weatherHumidity, setWeatherHumidity] = useState<number>(80);
  const [activeOutbreak, setActiveOutbreak] = useState<string>("None");
  const [outbreakAlerts, setOutbreakAlerts] = useState<Record<string, string>>({});

  // --- Feature toggles states ---
  const [intakeEnabled, setIntakeEnabled] = useState<boolean>(true);
  const [prescriptionEnabled, setPrescriptionEnabled] = useState<boolean>(true);
  const [webrtcEnabled, setWebrtcEnabled] = useState<boolean>(true);
  const [vitalsEnabled, setVitalsEnabled] = useState<boolean>(true);
  const [aiAssistantEnabled, setAiAssistantEnabled] = useState<boolean>(true);

  // --- Login Bypass & Locked Accounts states ---
  const [bypassLogins, setBypassLogins] = useState<boolean>(false);
  const [lockedAccounts, setLockedAccounts] = useState<Record<string, boolean>>({
    "9876543210": false,
    "DR001": false,
  });

  // --- Mock System Console logs ---
  const [logs, setLogs] = useState<string[]>([
    "⚙️ System Console Initialized...",
    "📡 Telemetry Server: Listening on port 5050",
    "💾 SQLite Local DB: Connected successfully",
  ]);

  const addLog = (msg: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [`[${timestamp}] ${msg}`, ...prev.slice(0, 19)]);
  };

  // Helper to save toggles to localStorage and dispatch event
  const handleToggleChange = (key: string, value: any, logMsg: string) => {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event("storage"));
    addLog(logMsg);
  };

  // Initialize registries and flags
  useEffect(() => {
    const saved = localStorage.getItem("phmds_doctors_registry");
    if (saved) {
      try {
        setDoctorsList(JSON.parse(saved));
      } catch {
        setDoctorsList(mockDoctors);
      }
    } else {
      setDoctorsList(mockDoctors);
      localStorage.setItem("phmds_doctors_registry", JSON.stringify(mockDoctors));
    }

    // Load initial network settings if any
    const savedNetwork = localStorage.getItem("phmds_network_telemetry");
    if (savedNetwork) {
      try {
        const net = JSON.parse(savedNetwork);
        setLatency(net.latency);
        setPacketLoss(net.packetLoss);
        setPatientVideo(net.patientVideo);
        setPatientAudio(net.patientAudio);
        setDoctorVideo(net.doctorVideo);
        setDoctorAudio(net.doctorAudio);
      } catch {}
    }

    // Load outbreak alerts
    const savedOutbreaks = localStorage.getItem("phmds_outbreak_alerts");
    if (savedOutbreaks) {
      try {
        setOutbreakAlerts(JSON.parse(savedOutbreaks));
      } catch {}
    }

    // Load feature flags
    setIntakeEnabled(localStorage.getItem("phmds_toggle_intake") !== "false");
    setPrescriptionEnabled(localStorage.getItem("phmds_toggle_prescription") !== "false");
    setWebrtcEnabled(localStorage.getItem("phmds_toggle_webrtc") !== "false");
    setVitalsEnabled(localStorage.getItem("phmds_toggle_vitals") !== "false");
    setAiAssistantEnabled(localStorage.getItem("phmds_toggle_ai_assistant") !== "false");

    // Load login overrides
    setBypassLogins(localStorage.getItem("phmds_override_bypass_logins") === "true");
    
    const savedLocks = localStorage.getItem("phmds_locked_accounts");
    if (savedLocks) {
      try {
        setLockedAccounts(JSON.parse(savedLocks));
      } catch {}
    }
  }, []);

  // Listen to live vitals changes if there is an active session
  useEffect(() => {
    if (!currentSessionId) return;
    
    const unsubscribe = listenToVitalsFromFirebase(currentSessionId, (v) => {
      if (v) {
        setHeartRate(v.heartRate || 80);
        setSpo2(v.spo2 || 98);
        setTemperature(v.temperature || 98.6);
        setIsVitalsNull(false);
      } else {
        setIsVitalsNull(true);
      }
    });

    return () => unsubscribe();
  }, [currentSessionId]);

  // Sync Vitals to Firebase
  const handlePushVitals = async () => {
    if (!currentSessionId) {
      addLog("⚠️ Push Failed: No active session. Register a patient first.");
      alert("Please create/select an active patient session first.");
      return;
    }

    setIsVitalsSyncing(true);
    try {
      const updatedVitals: Vitals = {
        heartRate: isVitalsNull ? null : heartRate,
        heartRateSTS: isVitalsNull ? null : Number((0.92 + Math.random() * 0.07).toFixed(2)),
        spo2: isVitalsNull ? null : spo2,
        spo2STS: isVitalsNull ? null : Number((0.94 + Math.random() * 0.05).toFixed(2)),
        temperature: isVitalsNull ? null : temperature,
        temperatureSTS: isVitalsNull ? null : Number((0.9 + Math.random() * 0.09).toFixed(2)),
        timestamp: new Date().toISOString(),
      };

      await pushVitalsToFirebase(currentSessionId, isVitalsNull ? null : updatedVitals);
      addLog(`🔥 IoT telemetry pushed to Firebase! HR: ${isVitalsNull ? 'null' : heartRate} SpO2: ${isVitalsNull ? 'null' : spo2}% Temp: ${isVitalsNull ? 'null' : temperature}°F`);
    } catch (e) {
      addLog("❌ Firebase Push Failed!");
    } finally {
      setIsVitalsSyncing(false);
    }
  };

  // Toggle Null Vitals
  const handleToggleVitalsNull = () => {
    const nextVal = !isVitalsNull;
    setIsVitalsNull(nextVal);
    addLog(`⚙️ Set vitals template fallback mode: ${nextVal ? 'NULL (Disconnected)' : 'CONNECTED'}`);
  };

  // Save Doctor availability modifications
  const handleSaveDoctors = () => {
    localStorage.setItem("phmds_doctors_registry", JSON.stringify(doctorsList));
    setSaveSuccess(true);
    addLog("💾 Doctor availability registry successfully synchronized with matching engine.");
    setTimeout(() => setSaveSuccess(false), 2000);
    // Dispatch storage event to alert other components/tabs
    window.dispatchEvent(new Event("storage"));
  };

  const handleUpdateDoctor = (id: string, field: keyof Doctor, val: any) => {
    setDoctorsList(prev =>
      prev.map(d => (d.id === id ? { ...d, [field]: val } : d))
    );
  };

  // Save network settings
  const handleUpdateNetworkQuality = (field: string, val: any) => {
    let nextNet = {
      latency,
      packetLoss,
      patientVideo,
      patientAudio,
      doctorVideo,
      doctorAudio,
      [field]: val
    };

    if (field === "latency") { setLatency(val); nextNet.latency = val; }
    if (field === "packetLoss") { setPacketLoss(val); nextNet.packetLoss = val; }
    if (field === "patientVideo") { setPatientVideo(val); nextNet.patientVideo = val; }
    if (field === "patientAudio") { setPatientAudio(val); nextNet.patientAudio = val; }
    if (field === "doctorVideo") { setDoctorVideo(val); nextNet.doctorVideo = val; }
    if (field === "doctorAudio") { setDoctorAudio(val); nextNet.doctorAudio = val; }

    localStorage.setItem("phmds_network_telemetry", JSON.stringify(nextNet));
    window.dispatchEvent(new Event("storage"));
    addLog(`📶 Network Telemetry changed: ${field} = ${val}`);
  };

  // Regional weather disease risk override
  const handleSaveEnvironmentalOverride = () => {
    const climateKey = `phmds_climate_override_${selectedRegion.toLowerCase()}`;
    
    // Determine risk factor
    let riskFactor = "Low Risk";
    let riskDescription = "Normal environmental parameters. Normal vigilance.";
    
    if (activeOutbreak !== "None") {
      riskFactor = `Outbreak Alarm: High ${activeOutbreak} Outbreak`;
      riskDescription = `State health department reports high transmission rate of ${activeOutbreak} in ${selectedRegion}. Extreme caution advised.`;
    } else if (weatherHumidity > 75 && weatherTemp > 30) {
      riskFactor = "High Fungal Infection Risk";
      riskDescription = `High humidity (${weatherHumidity}%) and warm temperature (${weatherTemp}°C) promote tinea and other dermatophyte infections.`;
    } else if (weatherHumidity < 35 && weatherTemp < 15) {
      riskFactor = "High Eczema Flare-Up Risk";
      riskDescription = `Dry atmosphere (${weatherHumidity}%) and cold temperatures (${weatherTemp}°C) lead to extreme skin dryness and eczema exacerbation.`;
    } else if (weatherTemp > 38) {
      riskFactor = "High Heat Rash (Miliaria) Risk";
      riskDescription = `Excessive heat (${weatherTemp}°C) promotes sweat gland obstruction. Warn patients to stay cool and dry.`;
    }

    const payload = {
      temp: weatherTemp,
      humidity: weatherHumidity,
      riskFactor,
      riskDescription,
      locationName: selectedRegion,
      outbreak: activeOutbreak
    };

    localStorage.setItem(climateKey, JSON.stringify(payload));
    
    // Save outbreak global lookup
    const updatedAlerts = { ...outbreakAlerts, [selectedRegion]: activeOutbreak };
    setOutbreakAlerts(updatedAlerts);
    localStorage.setItem("phmds_outbreak_alerts", JSON.stringify(updatedAlerts));

    window.dispatchEvent(new Event("storage"));
    addLog(`🌍 Environmental Overrides Saved for ${selectedRegion}! Temp: ${weatherTemp}°C Humidity: ${weatherHumidity}% Outbreak: ${activeOutbreak}`);
  };

  const handleClearEnvironmentalOverrides = () => {
    localStorage.removeItem(`phmds_climate_override_${selectedRegion.toLowerCase()}`);
    
    const updatedAlerts = { ...outbreakAlerts };
    delete updatedAlerts[selectedRegion];
    setOutbreakAlerts(updatedAlerts);
    localStorage.setItem("phmds_outbreak_alerts", JSON.stringify(updatedAlerts));

    window.dispatchEvent(new Event("storage"));
    addLog(`🌍 Environmental Overrides cleared for ${selectedRegion}. Reset to automatic sensor predictions.`);
  };

  // CALCULATE LIVE DISEASE ANALYTICS
  const getPrevalenceData = () => {
    // Collect all registered patients (mock + current session)
    const localPatients = [...mockPatients];
    const savedSessionString = localStorage.getItem("phmds_active_session");
    if (savedSessionString) {
      try {
        const ses = JSON.parse(savedSessionString);
        if (ses && ses.patient && !localPatients.some(p => p.id === ses.patient.id)) {
          localPatients.push(ses.patient);
        }
      } catch {}
    }

    // Disease diagnoses counting
    const caseCounts: Record<string, number> = {
      "Eczema": 2,
      "Tinea Capitis": 1,
      "Psoriasis": 1,
      "Scabies": 1,
      "Acne/Rosacea": 0,
      "Other Rash": 0
    };

    // Add diagnosis from consultations
    mockConsultations.forEach(c => {
      if (c.diagnosis) {
        if (c.diagnosis.includes("Eczema")) caseCounts["Eczema"] += 1;
        else if (c.diagnosis.includes("Tinea")) caseCounts["Tinea Capitis"] += 1;
        else if (c.diagnosis.includes("Psoriasis")) caseCounts["Psoriasis"] += 1;
        else if (c.diagnosis.includes("Scabies")) caseCounts["Scabies"] += 1;
      }
    });

    const totalCases = Object.values(caseCounts).reduce((a, b) => a + b, 0);

    return {
      caseCounts,
      totalCases,
      regionStats: [
        { name: "Kothapalli (Warangal)", patients: 2, cases: 2, mainDisease: "Eczema", threat: "Medium" },
        { name: "Mahabubabad (Warangal)", patients: 1, cases: 1, mainDisease: "Tinea Capitis", threat: "High" },
        { name: "Narsampet (Warangal)", patients: 1, cases: 1, mainDisease: "Scabies", threat: "Low" },
        { name: "Siddipet Region", patients: 0, cases: 0, mainDisease: "None", threat: "Low" }
      ]
    };
  };

  const analytics = getPrevalenceData();

  // Connection health score
  const calculateConnectionHealth = () => {
    if (packetLoss > 20 || latency > 1000) return { label: "CRITICAL", color: "bg-red-500 text-white animate-pulse" };
    if (packetLoss > 5 || latency > 300) return { label: "POOR", color: "bg-orange-500 text-white" };
    if (packetLoss > 1 || latency > 150) return { label: "FAIR", color: "bg-amber-500 text-slate-900" };
    return { label: "EXCELLENT", color: "bg-emerald-500 text-white" };
  };

  const netHealth = calculateConnectionHealth();

  return (
    <div className="mx-auto max-w-7xl p-4 lg:p-6 space-y-6">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Sliders className="h-6 w-6 text-indigo-600" /> PHMDS Admin Control Panel
          </h1>
          <p className="text-xs text-slate-500 font-medium">
            System administration console, IoT Firebase simulator, and real-time disease analytics.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={onResetSession}
            className="border-red-200 text-red-655 hover:bg-red-50 font-bold text-xs"
          >
            <Trash2 className="h-4 w-4" /> Reset All Session State
          </Button>
          <Button
            onClick={() => {
              addLog("🔄 System status query completed. Cache verified.");
              window.dispatchEvent(new Event("storage"));
            }}
            className="bg-indigo-600 hover:bg-indigo-700 font-bold text-xs"
          >
            <RefreshCw className="h-4 w-4 animate-spin-slow" /> Refresh States
          </Button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        
        {/* LEFT COLUMN: SYSTEM CONTROLS (Col span 2) */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* 1. FIREBASE IoT VITALS STREAM CONTROLLER */}
          <Card className="p-5 border border-slate-200 bg-white shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-sm text-slate-800 flex items-center gap-2">
                <Database className="h-4 w-4 text-indigo-500" /> Firebase IoT Vitals Stream Simulator
              </h3>
              <div className="flex items-center gap-2">
                {currentSessionId ? (
                  <Badge variant="success">Active Session: {currentSessionId}</Badge>
                ) : (
                  <Badge variant="outline">No Active Session</Badge>
                )}
                <button
                  onClick={handleToggleVitalsNull}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold tracking-wide uppercase transition-all ${
                    isVitalsNull
                      ? "bg-red-100 text-red-700 border border-red-200"
                      : "bg-indigo-50 text-indigo-700 border border-indigo-200"
                  }`}
                >
                  {isVitalsNull ? "🔴 Stream: Null" : "🟢 Stream: Online"}
                </button>
              </div>
            </div>

            <p className="text-xs text-slate-405 leading-relaxed font-medium">
              Simulate raw hardware signals from clinical IoT patient sensors (pushed to Firestore <code className="bg-slate-50 px-1 py-0.5 rounded font-mono text-red-500">sessions/{currentSessionId || "ID"}/vitals</code>).
            </p>

            <div className="grid gap-4 sm:grid-cols-3 pt-2">
              {/* Heart rate slider */}
              <div className="bg-slate-50 border border-slate-150 rounded-xl p-3 space-y-2 relative overflow-hidden">
                <Heart className={`h-4 w-4 text-rose-500 absolute top-3 right-3 ${isVitalsNull ? 'opacity-30' : 'animate-pulse'}`} />
                <label className="text-[10px] font-extrabold text-slate-500 uppercase">Heart Rate</label>
                <div className="flex items-baseline gap-1">
                  <span className={`text-xl font-black ${isVitalsNull ? 'text-slate-350' : 'text-slate-800'}`}>
                    {isVitalsNull ? "null" : heartRate}
                  </span>
                  {!isVitalsNull && <span className="text-[9px] text-slate-400">bpm</span>}
                </div>
                <input
                  type="range"
                  min="50"
                  max="140"
                  disabled={isVitalsNull}
                  value={heartRate}
                  onChange={(e) => setHeartRate(Number(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-rose-500 disabled:opacity-50"
                />
              </div>

              {/* SpO2 slider */}
              <div className="bg-slate-50 border border-slate-150 rounded-xl p-3 space-y-2 relative overflow-hidden">
                <Wind className="h-4 w-4 text-sky-500 absolute top-3 right-3" />
                <label className="text-[10px] font-extrabold text-slate-500 uppercase">Oxygen (SpO₂)</label>
                <div className="flex items-baseline gap-1">
                  <span className={`text-xl font-black ${isVitalsNull ? 'text-slate-350' : 'text-slate-800'}`}>
                    {isVitalsNull ? "null" : `${spo2}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min="80"
                  max="100"
                  disabled={isVitalsNull}
                  value={spo2}
                  onChange={(e) => setSpo2(Number(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-sky-500 disabled:opacity-50"
                />
              </div>

              {/* Temp slider */}
              <div className="bg-slate-50 border border-slate-150 rounded-xl p-3 space-y-2 relative overflow-hidden">
                <Thermometer className="h-4 w-4 text-amber-500 absolute top-3 right-3" />
                <label className="text-[10px] font-extrabold text-slate-505 uppercase">Temperature</label>
                <div className="flex items-baseline gap-1">
                  <span className={`text-xl font-black ${isVitalsNull ? 'text-slate-350' : 'text-slate-800'}`}>
                    {isVitalsNull ? "null" : `${temperature}°F`}
                  </span>
                </div>
                <input
                  type="range"
                  min="96"
                  max="104"
                  step="0.1"
                  disabled={isVitalsNull}
                  value={temperature}
                  onChange={(e) => setTemperature(Number(e.target.value))}
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-amber-500 disabled:opacity-50"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                onClick={handlePushVitals}
                disabled={isVitalsSyncing}
                className="bg-indigo-600 hover:bg-indigo-700 text-xs font-bold py-2.5 px-4 flex items-center gap-1.5 rounded-xl shadow-md"
              >
                <Activity className="h-3.5 w-3.5" />
                {isVitalsSyncing ? "Pushing to Firebase..." : "Push IoT Sensor Update"}
              </Button>
              <button
                onClick={() => {
                  setHeartRate(72);
                  setSpo2(98);
                  setTemperature(98.4);
                  setIsVitalsNull(false);
                  addLog("⚙️ Vitals set to Normal vitals preset (72 bpm, 98% SpO2, 98.4°F)");
                }}
                className="px-3.5 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-655 rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                Normal Preset
              </button>
              <button
                onClick={() => {
                  setHeartRate(112);
                  setSpo2(91);
                  setTemperature(101.8);
                  setIsVitalsNull(false);
                  addLog("⚙️ Vitals set to Critical vitals preset (112 bpm, 91% SpO2, 101.8°F)");
                }}
                className="px-3.5 py-2.5 border border-red-200 hover:bg-red-50 text-red-655 rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                🚨 Critical Preset
              </button>
            </div>
          </Card>

          {/* 2. WebRTC VIDEO CONSULTATION CONTROLLER */}
          <Card className="p-5 border border-slate-200 bg-white shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-sm text-slate-800 flex items-center gap-2">
                <Video className="h-4 w-4 text-emerald-500" /> WebRTC Video & Audio Stream Simulator
              </h3>
              <Badge variant="outline" className={netHealth.color}>{netHealth.label}</Badge>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {/* Network Parameters */}
              <div className="space-y-4">
                <h4 className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Simulated Network Link</h4>
                
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-semibold text-slate-650">
                    <span>Simulated Latency</span>
                    <span>{latency} ms</span>
                  </div>
                  <input
                    type="range"
                    min="20"
                    max="1500"
                    value={latency}
                    onChange={(e) => handleUpdateNetworkQuality("latency", Number(e.target.value))}
                    className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-650"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-semibold text-slate-650">
                    <span>Simulated Packet Loss</span>
                    <span>{packetLoss}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="45"
                    step="0.1"
                    value={packetLoss}
                    onChange={(e) => handleUpdateNetworkQuality("packetLoss", Number(e.target.value))}
                    className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-650"
                  />
                </div>
              </div>

              {/* Feed toggles */}
              <div className="space-y-4">
                <h4 className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Feed Status Switches</h4>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {/* Patient video */}
                  <button
                    onClick={() => handleUpdateNetworkQuality("patientVideo", !patientVideo)}
                    className={`flex items-center justify-between p-2.5 rounded-xl border font-bold transition-all cursor-pointer ${
                      patientVideo
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-slate-50 border-slate-200 text-slate-400 line-through"
                    }`}
                  >
                    <span>Patient Cam</span>
                    {patientVideo ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5" />}
                  </button>

                  {/* Patient Audio */}
                  <button
                    onClick={() => handleUpdateNetworkQuality("patientAudio", !patientAudio)}
                    className={`flex items-center justify-between p-2.5 rounded-xl border font-bold transition-all cursor-pointer ${
                      patientAudio
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-slate-50 border-slate-200 text-slate-400 line-through"
                    }`}
                  >
                    <span>Patient Mic</span>
                    {patientAudio ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                  </button>

                  {/* Doctor Video */}
                  <button
                    onClick={() => handleUpdateNetworkQuality("doctorVideo", !doctorVideo)}
                    className={`flex items-center justify-between p-2.5 rounded-xl border font-bold transition-all cursor-pointer ${
                      doctorVideo
                        ? "bg-blue-50 border-blue-200 text-blue-800"
                        : "bg-slate-50 border-slate-200 text-slate-400 line-through"
                    }`}
                  >
                    <span>Doctor Cam</span>
                    {doctorVideo ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5" />}
                  </button>

                  {/* Doctor Audio */}
                  <button
                    onClick={() => handleUpdateNetworkQuality("doctorAudio", !doctorAudio)}
                    className={`flex items-center justify-between p-2.5 rounded-xl border font-bold transition-all cursor-pointer ${
                      doctorAudio
                        ? "bg-blue-50 border-blue-200 text-blue-800"
                        : "bg-slate-50 border-slate-200 text-slate-400 line-through"
                    }`}
                  >
                    <span>Doctor Mic</span>
                    {doctorAudio ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          </Card>

          {/* 3. DOCTOR REGISTRY & MATCHING CONTROL */}
          <Card className="p-5 border border-slate-200 bg-white shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-sm text-slate-800 flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-500" /> Doctor Match Engine Availability & Caseload
              </h3>
              <Button
                onClick={handleSaveDoctors}
                className="bg-emerald-600 hover:bg-emerald-700 text-xs font-bold flex items-center gap-1 py-1.5 h-8 rounded-xl"
              >
                {saveSuccess ? (
                  <>
                    <CheckCircle className="h-3.5 w-3.5" /> Saved!
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" /> Sync Registry
                  </>
                )}
              </Button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed font-medium">
              Turn doctors Online/Offline or modify their current caseload queue. The Match Engine will automatically update matching scores in real-time.
            </p>

            <div className="overflow-x-auto border border-slate-100 rounded-xl">
              <table className="min-w-full divide-y divide-slate-100 text-xs font-medium text-slate-700">
                <thead className="bg-slate-50 text-[10px] font-extrabold uppercase text-slate-450 tracking-wider">
                  <tr>
                    <th className="px-4 py-3 text-left">Doctor Name</th>
                    <th className="px-4 py-3 text-left">Specialty</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-center">Caseload</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {doctorsList.map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-50/50">
                      <td className="px-4 py-3 font-bold text-slate-900">{doc.name}</td>
                      <td className="px-4 py-3 text-slate-500">{doc.specialty}</td>
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={() => handleUpdateDoctor(doc.id, "available", !doc.available)}
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase border transition-all cursor-pointer ${
                            doc.available
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-red-50 text-red-700 border-red-200"
                          }`}
                        >
                          {doc.available ? "Online" : "Offline"}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <input
                            type="number"
                            min="0"
                            max={doc.maxLoad}
                            value={doc.currentLoad}
                            onChange={(e) => handleUpdateDoctor(doc.id, "currentLoad", Math.max(0, parseInt(e.target.value) || 0))}
                            className="w-12 px-1.5 py-1 text-center font-bold border border-slate-200 rounded-lg outline-none focus:border-indigo-500 text-slate-800"
                          />
                          <span className="text-slate-400">/ {doc.maxLoad}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* 4. DASHBOARD SECTIONS & FEATURE TOGGLES */}
          <Card className="p-5 border border-slate-200 bg-white shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-sm text-slate-800 flex items-center gap-2">
                <Sliders className="h-4 w-4 text-indigo-500 animate-pulse" /> Dashboard Sections & Feature Toggles
              </h3>
              <Badge variant="info">Realtime Sync</Badge>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed font-medium">
              If any dashboard component fails or needs maintenance, turn it off. Disabling a feature replaces that UI block with a maintenance warning instantly across all user screens.
            </p>

            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 text-xs pt-1">
              {/* Intake toggle */}
              <button
                onClick={() => {
                  const nextVal = !intakeEnabled;
                  setIntakeEnabled(nextVal);
                  handleToggleChange("phmds_toggle_intake", nextVal, `⚙️ Patient Intake Wizard set to: ${nextVal ? 'ENABLED' : 'DISABLED (Maintenance Mode)'}`);
                }}
                className={`flex flex-col gap-1.5 p-3 rounded-xl border text-left font-bold transition-all cursor-pointer ${
                  intakeEnabled
                    ? "bg-indigo-50/50 border-indigo-200 text-indigo-900"
                    : "bg-red-50/40 border-red-200 text-red-900"
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="font-extrabold">Patient Intake Wizard</span>
                  <span className={`w-2 h-2 rounded-full ${intakeEnabled ? 'bg-indigo-650' : 'bg-red-500 animate-ping'}`} />
                </div>
                <span className="text-[10px] text-slate-400 font-medium">Registration and symptoms flow</span>
              </button>

              {/* Prescription toggle */}
              <button
                onClick={() => {
                  const nextVal = !prescriptionEnabled;
                  setPrescriptionEnabled(nextVal);
                  handleToggleChange("phmds_toggle_prescription", nextVal, `⚙️ Doctor Prescription Panel set to: ${nextVal ? 'ENABLED' : 'DISABLED (Maintenance Mode)'}`);
                }}
                className={`flex flex-col gap-1.5 p-3 rounded-xl border text-left font-bold transition-all cursor-pointer ${
                  prescriptionEnabled
                    ? "bg-indigo-50/50 border-indigo-200 text-indigo-900"
                    : "bg-red-50/40 border-red-200 text-red-900"
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="font-extrabold">Prescription Workspace</span>
                  <span className={`w-2 h-2 rounded-full ${prescriptionEnabled ? 'bg-indigo-650' : 'bg-red-500 animate-ping'}`} />
                </div>
                <span className="text-[10px] text-slate-400 font-medium">Physician medicine order pane</span>
              </button>

              {/* WebRTC toggle */}
              <button
                onClick={() => {
                  const nextVal = !webrtcEnabled;
                  setWebrtcEnabled(nextVal);
                  handleToggleChange("phmds_toggle_webrtc", nextVal, `⚙️ Live WebRTC Video Streams set to: ${nextVal ? 'ENABLED' : 'DISABLED (Maintenance Mode)'}`);
                }}
                className={`flex flex-col gap-1.5 p-3 rounded-xl border text-left font-bold transition-all cursor-pointer ${
                  webrtcEnabled
                    ? "bg-indigo-50/50 border-indigo-200 text-indigo-900"
                    : "bg-red-50/40 border-red-200 text-red-900"
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="font-extrabold">WebRTC Call Room</span>
                  <span className={`w-2 h-2 rounded-full ${webrtcEnabled ? 'bg-indigo-650' : 'bg-red-500 animate-ping'}`} />
                </div>
                <span className="text-[10px] text-slate-400 font-medium">Video call links and cameras</span>
              </button>

              {/* Vitals toggle */}
              <button
                onClick={() => {
                  const nextVal = !vitalsEnabled;
                  setVitalsEnabled(nextVal);
                  handleToggleChange("phmds_toggle_vitals", nextVal, `⚙️ IoT Vitals Panel set to: ${nextVal ? 'ENABLED' : 'DISABLED (Maintenance Mode)'}`);
                }}
                className={`flex flex-col gap-1.5 p-3 rounded-xl border text-left font-bold transition-all cursor-pointer ${
                  vitalsEnabled
                    ? "bg-indigo-50/50 border-indigo-200 text-indigo-900"
                    : "bg-red-50/40 border-red-200 text-red-900"
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="font-extrabold">IoT Vitals Panel</span>
                  <span className={`w-2 h-2 rounded-full ${vitalsEnabled ? 'bg-indigo-650' : 'bg-red-500 animate-ping'}`} />
                </div>
                <span className="text-[10px] text-slate-400 font-medium">Real-time vital stats display</span>
              </button>

              {/* AI Assistant toggle */}
              <button
                onClick={() => {
                  const nextVal = !aiAssistantEnabled;
                  setAiAssistantEnabled(nextVal);
                  handleToggleChange("phmds_toggle_ai_assistant", nextVal, `⚙️ AI Clinical Assistant set to: ${nextVal ? 'ENABLED' : 'DISABLED (Maintenance Mode)'}`);
                }}
                className={`flex flex-col gap-1.5 p-3 rounded-xl border text-left font-bold transition-all cursor-pointer ${
                  aiAssistantEnabled
                    ? "bg-indigo-50/50 border-indigo-200 text-indigo-900"
                    : "bg-red-50/40 border-red-200 text-red-900"
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="font-extrabold">AI Decision Assistant</span>
                  <span className={`w-2 h-2 rounded-full ${aiAssistantEnabled ? 'bg-indigo-650' : 'bg-red-500 animate-ping'}`} />
                </div>
                <span className="text-[10px] text-slate-400 font-medium">AI transcription and analytics</span>
              </button>
            </div>
          </Card>

          {/* 5. USER AUTHENTICATION & LOGIN CONTROLS */}
          <Card className="p-5 border border-slate-200 bg-white shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-sm text-slate-800 flex items-center gap-2">
                <Lock className="h-4 w-4 text-indigo-500" /> User Credentials & Account Locks
              </h3>
              <Badge variant="outline" className="border-indigo-200 text-indigo-600 bg-indigo-50/45">Auth Control</Badge>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed font-medium">
              Resolve user login failures, override account access locks in emergency cases, or configure auth policy bypass.
            </p>

            <div className="space-y-3 pt-1">
              {/* Login bypass button */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <p className="text-xs font-bold text-slate-800">Auth Validation Bypass</p>
                  <p className="text-[10px] text-slate-450 mt-0.5">Let users login automatically without credentials checks</p>
                </div>
                <button
                  onClick={() => {
                    const nextVal = !bypassLogins;
                    setBypassLogins(nextVal);
                    handleToggleChange("phmds_override_bypass_logins", nextVal, `⚙️ Login Bypass override changed to: ${nextVal ? 'ENABLED (Logins Bypassed)' : 'DISABLED (Gated)'}`);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    bypassLogins
                      ? "bg-red-100 text-red-700 border border-red-200 font-black animate-pulse"
                      : "bg-slate-200 text-slate-700 border border-slate-300"
                  }`}
                >
                  {bypassLogins ? "BYPASS: ON" : "BYPASS: OFF"}
                </button>
              </div>

              {/* Locked/Unlocked accounts table */}
              <div className="border border-slate-100 rounded-xl overflow-hidden text-xs">
                <div className="bg-slate-50 border-b border-slate-150 px-3.5 py-2 flex items-center justify-between text-[10px] font-black uppercase text-slate-500 tracking-wider">
                  <span>User Account / ID</span>
                  <span>Access State</span>
                </div>
                
                <div className="divide-y divide-slate-100 bg-white">
                  {/* Patient phone lock toggle */}
                  <div className="px-3.5 py-2.5 flex items-center justify-between font-medium">
                    <div>
                      <p className="font-bold text-slate-850">Patient: 9876543210</p>
                      <p className="text-[9px] text-slate-400">Regular clinic intake profile</p>
                    </div>
                    <button
                      onClick={() => {
                        const newLocks = { ...lockedAccounts, "9876543210": !lockedAccounts["9876543210"] };
                        setLockedAccounts(newLocks);
                        handleToggleChange("phmds_locked_accounts", newLocks, `⚙️ Account 9876543210 set to: ${newLocks["9876543210"] ? 'LOCKED' : 'ACTIVE'}`);
                      }}
                      className={`px-3 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer uppercase ${
                        lockedAccounts["9876543210"]
                          ? "bg-red-50 text-red-700 border-red-200 font-extrabold"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }`}
                    >
                      {lockedAccounts["9876543210"] ? "🔒 Locked" : "🔓 Active"}
                    </button>
                  </div>

                  {/* Doctor lock toggle */}
                  <div className="px-3.5 py-2.5 flex items-center justify-between font-medium">
                    <div>
                      <p className="font-bold text-slate-850">Physician ID: DR001</p>
                      <p className="text-[9px] text-slate-400">Dr. Shruti (Dermatologist)</p>
                    </div>
                    <button
                      onClick={() => {
                        const newLocks = { ...lockedAccounts, "DR001": !lockedAccounts["DR001"] };
                        setLockedAccounts(newLocks);
                        handleToggleChange("phmds_locked_accounts", newLocks, `⚙️ Account DR001 set to: ${newLocks["DR001"] ? 'LOCKED' : 'ACTIVE'}`);
                      }}
                      className={`px-3 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer uppercase ${
                        lockedAccounts["DR001"]
                          ? "bg-red-50 text-red-700 border-red-200 font-extrabold"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }`}
                    >
                      {lockedAccounts["DR001"] ? "🔒 Locked" : "🔓 Active"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* RIGHT COLUMN: DISEASE ANALYTICS & REGIONAL OUTBREAK (Col span 1) */}
        <div className="space-y-6">

          {/* 4. REGIONAL OUTBREAK & ENVIRONMENTAL INTELLIGENCE OVERRIDE */}
          <Card className="p-5 border border-slate-200 bg-white shadow-sm space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-sm text-slate-800 flex items-center gap-2">
                <MapPin className="h-4 w-4 text-indigo-500" /> Regional Climate Override
              </h3>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-extrabold text-slate-450 uppercase tracking-wide">Target Region</label>
                <select
                  value={selectedRegion}
                  onChange={(e) => setSelectedRegion(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-bold outline-none text-slate-800 focus:border-indigo-500 bg-white cursor-pointer"
                >
                  <option value="Warangal">Warangal (District H.Q.)</option>
                  <option value="Kothapalli">Kothapalli (Village)</option>
                  <option value="Mahabubabad">Mahabubabad (Village)</option>
                  <option value="Narsampet">Narsampet (Village)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-extrabold text-slate-450 uppercase tracking-wide">Temperature</label>
                  <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                    <span className="font-bold text-slate-700">{weatherTemp}°C</span>
                    <input
                      type="range"
                      min="5"
                      max="45"
                      value={weatherTemp}
                      onChange={(e) => setWeatherTemp(Number(e.target.value))}
                      className="w-full accent-indigo-650 h-1 bg-slate-200 rounded cursor-pointer"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[10px] font-extrabold text-slate-450 uppercase tracking-wide">Humidity</label>
                  <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                    <span className="font-bold text-slate-700">{weatherHumidity}%</span>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={weatherHumidity}
                      onChange={(e) => setWeatherHumidity(Number(e.target.value))}
                      className="w-full accent-indigo-650 h-1 bg-slate-200 rounded cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-extrabold text-slate-450 uppercase tracking-wide">Force Epidemic Alarm</label>
                <select
                  value={activeOutbreak}
                  onChange={(e) => setActiveOutbreak(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 font-bold outline-none text-red-650 focus:border-red-500 bg-white cursor-pointer"
                >
                  <option value="None">No Active Epidemic Alert</option>
                  <option value="Scabies">Scabies (Sarcoptes Scabiei)</option>
                  <option value="Fungal Infection">Fungal Infection (Tinea)</option>
                  <option value="Eczema Flare-ups">Eczema (Atopic Dermatitis)</option>
                  <option value="Heat Rash (Miliaria)">Heat Rash (Sudamina)</option>
                </select>
              </div>

              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <Button
                  onClick={handleSaveEnvironmentalOverride}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-xs font-bold py-2.5 rounded-xl cursor-pointer"
                >
                  Save Override
                </Button>
                <button
                  onClick={handleClearEnvironmentalOverrides}
                  className="px-3 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-505 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          </Card>

          {/* 5. GEOGRAPHICAL DISEASE PREVALENCE ANALYTICS */}
          <Card className="p-5 border border-slate-200 bg-white shadow-sm space-y-4">
            <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-slate-800 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-500" /> Area Disease Analytics
              </h3>
              <Badge variant="outline">N={analytics.totalCases} cases</Badge>
            </div>

            {/* Disease Chart Prevalence */}
            <div className="space-y-3.5">
              <h4 className="text-[10px] font-extrabold text-slate-450 uppercase tracking-wider">Top Dermatological Cases</h4>
              
              <div className="space-y-3 pt-1">
                {Object.entries(analytics.caseCounts).map(([disease, count]) => {
                  const percentage = analytics.totalCases > 0 ? Math.round((count / analytics.totalCases) * 100) : 0;
                  
                  return (
                    <div key={disease} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold text-slate-650">
                        <span className="font-bold text-slate-805">{disease}</span>
                        <span className="font-mono text-slate-400">{count} {count === 1 ? 'case' : 'cases'} ({percentage}%)</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-500"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Heat table of regional details */}
            <div className="space-y-3.5 pt-4 border-t border-slate-100">
              <h4 className="text-[10px] font-extrabold text-slate-450 uppercase tracking-wider">District/Village Risk Grid</h4>
              
              <div className="space-y-2 text-[11px] font-medium text-slate-700">
                {analytics.regionStats.map((reg) => {
                  const isAlarmActive = outbreakAlerts[reg.name.split(" ")[0]] && outbreakAlerts[reg.name.split(" ")[0]] !== "None";
                  
                  return (
                    <div key={reg.name} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-105 hover:bg-slate-100/55 transition-colors">
                      <div className="space-y-0.5">
                        <p className="font-bold text-slate-900 flex items-center gap-1">
                          {reg.name.split(" ")[0]}
                          {isAlarmActive && <AlertTriangle className="h-3 w-3 text-red-550 animate-bounce" />}
                        </p>
                        <p className="text-[10px] text-slate-450">Predominant: {reg.mainDisease}</p>
                      </div>
                      <div className="text-right">
                        <Badge
                          variant={
                            isAlarmActive || reg.threat === "High"
                              ? "danger"
                              : reg.threat === "Medium"
                              ? "warning"
                              : "success"
                          }
                          className="font-extrabold text-[9px]"
                        >
                          {isAlarmActive ? "CRITICAL" : reg.threat} Risk
                        </Badge>
                        <p className="text-[9px] text-slate-450 mt-1 font-semibold uppercase">{reg.cases} Case(s) recorded</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>

          {/* 6. TELEMETRY LIVE LOGGER */}
          <Card className="p-4 bg-slate-950 text-emerald-400 font-mono text-[10px] border border-slate-800 shadow-xl rounded-xl space-y-2">
            <div className="flex justify-between items-center text-[9px] text-slate-455 uppercase tracking-widest font-extrabold border-b border-slate-800 pb-1.5">
              <span>🖥️ System Events Logs</span>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
            </div>
            <div className="max-h-36 overflow-y-auto space-y-1.5 leading-relaxed text-left scrollbar-none">
              {logs.map((log, i) => (
                <p key={i} className="animate-slide-up first:font-bold first:text-white">
                  {log}
                </p>
              ))}
            </div>
          </Card>

        </div>
      </div>
    </div>
  );
}
