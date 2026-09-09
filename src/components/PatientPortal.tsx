import React, { useState, useEffect } from "react";
import {
  UserPlus,
  Search,
  ChevronRight,
  CheckCircle,
  User,
  MapPin,
  Sparkles,
  Activity,
  Clock,
  ArrowLeft,
  Check,
  AlertCircle,
  FileText,
  UserCheck,
  ArrowRight,
  TrendingDown,
  TrendingUp,
  Minus,
  RefreshCw,
  Video,
  VideoOff,
  PhoneOff,
  Volume2,
} from "lucide-react";

import { Card, Button, Badge, StepIndicator } from "@/components/ui";
import {
  bodyPartQuestions,
  symptomsList,
  languageOptions,
} from "@/data/mockData";

import { createConsultationRequest, fetchAllDoctors, registerPatientInFirebase, findPatientByPhone, listenToConsultationStatus, updateConsultationStatus } from "@/utils/firebase";
import { hasPermission } from "@/utils/rbac";

import type {
  Patient,
  Session,
  ClinicStep,
  IntakeData,
  Consultation,
  Doctor,
} from "@/types";

import LiveFrameFeed from "./LiveFrameFeed";
import VitalsPanel from "./VitalsPanel";
import { useWebRTC } from "@/webrtc/useWebRTC";

// Hook for WebRTC Local Video (Patient broadcasting Camera)
function LocalWebRTCView({ consultationId }: { consultationId: string }) {
  const { localStream, startCall, connectionState, endCall } = useWebRTC(consultationId, "patient");
  const videoRef = React.useRef<HTMLVideoElement>(null);

  useEffect(() => {
    // We can only start the call when localStream is ready
    if (localStream && connectionState === "disconnected") {
      startCall();
    }
    return () => {
      endCall();
    };
  }, [localStream, startCall, endCall, connectionState]);

  useEffect(() => {
    if (videoRef.current && localStream) {
      videoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  return (
    <div className="relative flex aspect-video items-center justify-center overflow-hidden bg-slate-950 border border-slate-700 shadow-xl rounded-2xl group">
      {localStream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="flex flex-col items-center justify-center w-full h-full text-center p-6">
          <Activity className="h-10 w-10 text-slate-500 mb-4 animate-pulse" />
          <p className="text-xs text-slate-400">Accessing Camera Hardware...</p>
        </div>
      )}
      <div className="absolute top-4 left-4 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-1.5 z-10">
        <div className={`w-1.5 h-1.5 rounded-full ${connectionState === 'connected' ? 'bg-emerald-400' : 'bg-amber-400'} animate-pulse`} />
        {connectionState === 'connected' ? "Live to Doctor" : "Waiting for Doctor"}
      </div>
    </div>
  );
}


interface PatientPortalProps {
  onSessionCreated: (session: Session) => void;
  onSwitchToDoctor: () => void;
}

export default function PatientPortal({
  onSessionCreated,
  onSwitchToDoctor,
}: PatientPortalProps) {
  const [step, setStep] = useState<ClinicStep>("welcome");

  // Registration & Intake State
  const [patient, setPatient] = useState<Patient>({
    id: "",
    name: "",
    age: 0,
    gender: "Male",
    phone: "",
    language: "",
    village: "",
    district: "",
    registeredDate: "",
  });

  const [intake, setIntake] = useState<IntakeData>({
    bodyParts: [],
    duration: "",
    durationUnit: "days",
    symptoms: [],
    additionalSymptoms: [],
    previousTreatment: "",
    fever: false,
    allergies: "",
    familyHistory: "",
  });

  // Suggestion & Dropdown States
  const [searchValue, setSearchValue] = useState("");
  const [searchError, setSearchError] = useState("");
  
  const [languageSearch, setLanguageSearch] = useState("");
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);

  // Village & District dropdown states have been removed for simplified inputs
  const [currentSession, setCurrentSession] = useState<Session | null>(null);

  // System Override Toggles
  const [intakeEnabled, setIntakeEnabled] = useState<boolean>(true);
  const [webrtcEnabled, setWebrtcEnabled] = useState<boolean>(true);
  const [vitalsEnabled, setVitalsEnabled] = useState<boolean>(true);

  // Return Patient States
  const [matchedPatient, setMatchedPatient] = useState<Patient | null>(null);
  const [previousConsultation, setPreviousConsultation] = useState<Consultation | null>(null);
  const [outcomeImprovement, setOutcomeImprovement] = useState<"better" | "same" | "worse" | "">("");
  
  // Worse Return Patient Intake States
  const [worseRashSpread, setWorseRashSpread] = useState<boolean | null>(null);
  const [worseMedicationIrritation, setWorseMedicationIrritation] = useState<boolean | null>(null);
  const [worseMedicationNotes, setWorseMedicationNotes] = useState("");
  const [worseNewSymptoms, setWorseNewSymptoms] = useState<string[]>([]);

  // New Patient Wizard Intake States
  const [activeIntakeSubStep, setActiveIntakeSubStep] = useState(0);
  const [adaptiveAnswers, setAdaptiveAnswers] = useState<Record<string, boolean>>({});

  // Doctor Matching Engine states
  const [assignedDoctor, setAssignedDoctor] = useState<Doctor | null>(null);
  const [matchingProgress, setMatchingProgress] = useState(0);
  const [matchingLogs, setMatchingLogs] = useState<string[]>([]);
  const [isMatchingRunning, setIsMatchingRunning] = useState(false);
  const [availableDoctors, setAvailableDoctors] = useState<Doctor[]>([]);

  // Load doctors from Firebase on mount for matching engine
  // Pre-fill patient phone from login session
  useEffect(() => {
    const loginPhone = sessionStorage.getItem("phmds_patient_phone");
    if (loginPhone) {
      setPatient(prev => ({ ...prev, phone: loginPhone }));
    }
  }, []);

  useEffect(() => {
    const loadDoctors = async () => {
      try {
        const firebaseDoctors = await fetchAllDoctors();
        if (firebaseDoctors.length > 0) {
          setAvailableDoctors(firebaseDoctors as Doctor[]);
        }
      } catch (e) {
        console.warn("Firebase doctor fetch failed:", e);
      }
    };
    loadDoctors();
  }, []);

  // Weather Risk & Attachment States
  const [weatherData, setWeatherData] = useState<{ temp: number; humidity: number; riskFactor: string; riskDescription: string; locationName: string } | null>(null);
  const [attachedReports, setAttachedReports] = useState<Array<{ name: string; size: string; date: string; type: string; content?: string }>>([]);
  void attachedReports; void setAttachedReports;

  const [geoLoading, setGeoLoading] = useState(false);
  const [geoCoords, setGeoCoords] = useState<{ lat: number; lon: number } | null>(null);
  void geoCoords; // used for future coord-based features

  // Simulated WebRTC doctor feed overrides from Admin Control
  const [doctorVideoEnabled, setDoctorVideoEnabled] = useState(true);
  const [doctorAudioEnabled, setDoctorAudioEnabled] = useState(true);
  const [consultationStatus, setConsultationStatus] = useState<string | null>(null);
  const [doctorJoined, setDoctorJoined] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);

  // Listen for doctor status changes from Firebase
  useEffect(() => {
    if (step !== "in-consultation" || !currentSession?.consultation?.id) return;
    setConsultationStatus("active");
    setDoctorJoined(false);
    const unsub = listenToConsultationStatus(currentSession.consultation.id, (status) => {
      if (status) setConsultationStatus(status);
      if (status === "in-progress") setDoctorJoined(true);
      if (status === "completed") resetFlow();
    });
    return () => unsub();
  }, [step, currentSession?.consultation?.id]);

  const detectLocationAndRisk = () => {
    setGeoLoading(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          setGeoCoords({ lat: latitude, lon: longitude });
          // Attempt to reverse geocode using public OSM nominatim
          try {
            const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
            const data = await res.json();
            const city = data?.address ? (data.address.state_district || data.address.city || data.address.town || data.address.state || "Warangal Region") : "Warangal Region";
            await fetchLocationRiskFromCoords(latitude, longitude, city);
          } catch {
            await fetchLocationRiskFromCoords(latitude, longitude, "Warangal Region");
          }
          setGeoLoading(false);
        },
        (error) => {
          console.warn("Geolocation blocked or failed:", error);
          setGeoLoading(false);
          // Fallback to Warangal default
          fetchLocationRisk("Warangal");
        }
      );
    } else {
      setGeoLoading(false);
      fetchLocationRisk("Warangal");
    }
  };

  const fetchLocationRiskFromCoords = async (lat: number, lon: number, cityName: string) => {
    // 1. Check for Admin Panel environmental overrides first!
    const keyPart = cityName.toLowerCase().trim().split(" ")[0]; // e.g. "Kothapalli" from "Kothapalli Region"
    const keys = Object.keys(localStorage);
    const overrideKey = keys.find(k => k.startsWith("phmds_climate_override_") && k.includes(keyPart));
    
    if (overrideKey) {
      const savedOverride = localStorage.getItem(overrideKey);
      if (savedOverride) {
        try {
          const payload = JSON.parse(savedOverride);
          setWeatherData({
            temp: payload.temp,
            humidity: payload.humidity,
            riskFactor: payload.riskFactor,
            riskDescription: payload.riskDescription,
            locationName: payload.locationName,
          });
          return; // Skip fetching from real API
        } catch (e) {
          console.error("Failed to parse climate override", e);
        }
      }
    }

    try {
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m&timezone=auto`
      );
      const data = await res.json();
      if (data && data.current) {
        const temp = data.current.temperature_2m;
        const humidity = data.current.relative_humidity_2m;
        
        let riskFactor = "Moderate Environmental Stress";
        let riskDescription = "Standard weather conditions. Maintain standard moisturizing routines.";

        if (humidity < 40) {
          riskFactor = "High Eczema / Dry Skin Risk";
          riskDescription = `Dry air (humidity ${humidity}%) increases skin hydration loss. Eczema and dry scaling symptoms may become severe.`;
        } else if (humidity > 70 && temp > 28) {
          riskFactor = "High Fungal / Tinea Infection Risk";
          riskDescription = `High humidity (${humidity}%) and warm weather (${temp}°C) create optimal conditions for fungal propagation and bacterial skin issues.`;
        } else if (temp > 35) {
          riskFactor = "High Heat Rash (Miliaria) Risk";
          riskDescription = `Extreme heat (${temp}°C) causes heavy sweating and blocked sweat ducts, increasing heat rash risks.`;
        }

        setWeatherData({
          temp,
          humidity,
          riskFactor,
          riskDescription,
          locationName: cityName,
        });
      }
    } catch (err) {
      console.error("Error fetching coordinates weather:", err);
      // Fallback
      setWeatherData({
        temp: 31,
        humidity: 76,
        riskFactor: "High Fungal (Tinea) Infection Risk",
        riskDescription: "Warm and humid conditions detected. Fungal propagation matches typical regional clinical observations.",
        locationName: cityName,
      });
    }
  };

  const fetchLocationRisk = async (districtName: string) => {
    const coords: Record<string, { lat: number; lon: number }> = {
      warangal: { lat: 17.9689, lon: 79.5941 },
      "yadadri bhuvanagiri": { lat: 17.3486, lon: 78.9667 },
      medak: { lat: 18.0463, lon: 78.2618 },
      patna: { lat: 25.5941, lon: 85.1376 },
      lucknow: { lat: 26.8467, lon: 80.9462 },
      pune: { lat: 18.5204, lon: 73.8567 },
      siddipet: { lat: 18.1018, lon: 78.8520 },
      rangareddy: { lat: 17.3756, lon: 78.2863 },
    };

    const key = districtName.toLowerCase().trim();
    const c = coords[key] || { lat: 17.9689, lon: 79.5941 }; // Default to Warangal

    await fetchLocationRiskFromCoords(c.lat, c.lon, districtName);
  };

  // Run automatically on component load and listen to storage events
  useEffect(() => {
    detectLocationAndRisk();

    const handleStorageChange = () => {
      if (patient.district) {
        fetchLocationRisk(patient.district);
      } else {
        detectLocationAndRisk();
      }

      // Sync doctor incoming stream settings from Admin Panel overrides
      const savedNet = localStorage.getItem("phmds_network_telemetry");
      if (savedNet) {
        try {
          const net = JSON.parse(savedNet);
          if (net.doctorVideo !== undefined) setDoctorVideoEnabled(net.doctorVideo);
          if (net.doctorAudio !== undefined) setDoctorAudioEnabled(net.doctorAudio);
        } catch (e) {}
      }

      // Read admin feature overrides
      setIntakeEnabled(localStorage.getItem("phmds_toggle_intake") !== "false");
      setWebrtcEnabled(localStorage.getItem("phmds_toggle_webrtc") !== "false");
      setVitalsEnabled(localStorage.getItem("phmds_toggle_vitals") !== "false");
    };

    handleStorageChange();
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [patient.district]);

  // Suggestion Pools (Village & District pools removed)
  const treatmentSuggestions = [
    "None",
    "Home remedies (coconut oil, neem paste, turmeric)",
    "Over-the-counter steroid creams",
    "Ayurvedic/Herbal paste",
    "Homeopathic tablets",
    "Local pharmacist medicine",
  ];

  // Helper for lookup of existing patients
  const handlePatientLookup = async () => {
    const searchTerm = searchValue.trim();
    if (!searchTerm) {
      setSearchError("Please enter a valid Patient ID, Phone Number, or Aadhaar.");
      return;
    }

    // Try Firebase by the entered search term
    let found: any = null;
    const loginPhone = sessionStorage.getItem("phmds_patient_phone");
    
    try {
      const fbPatient = await findPatientByPhone(searchTerm);
      if (fbPatient) found = fbPatient;
    } catch (e) {
      console.warn("Firebase patient lookup failed:", e);
    }

    // Also try by login phone if different from search term
    if (!found && loginPhone && loginPhone !== searchTerm) {
      try {
        const fbPatient = await findPatientByPhone(loginPhone);
        if (fbPatient) found = fbPatient;
      } catch (e) { /* ignore */ }
    }

    if (found) {
      setMatchedPatient(found);
      setPatient(found);

      // Look up previous consultations from Firebase
      try {
        const { fetchConsultationsByPatient } = await import("@/utils/firebase");
        const prevConsults = await fetchConsultationsByPatient(found.id);
        if (prevConsults && prevConsults.length > 0) {
          const prev = prevConsults[prevConsults.length - 1];
          if (prev.intake) {
            setIntake(prev.intake);
          }
        }
      } catch (e) { /* no prev consultations in firebase */ }
      
      setSearchError("");
      setStep("existing-patient-found");
    } else {
      setSearchError("No patient record found matching that criteria. Please check or register as a new patient.");
    }
  };

  // Handle the Outcome Selection (Better/Same/Worse) for returning patients
  const handleOutcomeSelection = (outcome: "better" | "same" | "worse") => {
    setOutcomeImprovement(outcome);
    if (outcome === "better" || outcome === "same") {
      // Carry over previous details and skip straight to summary (Contextual intake)
      setStep("summary");
    } else {
      // Worse: Transition to dynamic expanded return intake questions
      setStep("existing-patient-worse");
    }
  };

  // Submit expanded intake for worse symptoms
  const handleWorseIntakeSubmit = () => {
    const additional: string[] = [];
    if (worseRashSpread !== null) {
      additional.push(`Rash Spread: ${worseRashSpread ? "Yes" : "No"}`);
    }
    if (worseMedicationIrritation !== null) {
      additional.push(`Medication Irritation: ${worseMedicationIrritation ? "Yes" : "No"}${worseMedicationNotes ? ` (${worseMedicationNotes})` : ""}`);
    }

    setIntake(prev => ({
      ...prev,
      symptoms: [...new Set([...prev.symptoms, ...worseNewSymptoms])],
      additionalSymptoms: additional,
    }));

    setStep("summary");
  };

  // Helper to handle body part selection toggles
  const handleBodyPartToggle = (part: string) => {
    setIntake((prev) => {
      const exists = prev.bodyParts.includes(part);
      if (exists) {
        return {
          ...prev,
          bodyParts: prev.bodyParts.filter((p) => p !== part),
        };
      } else {
        return {
          ...prev,
          bodyParts: [...prev.bodyParts, part],
        };
      }
    });
  };

  // Toggle active symptom tags
  const handleSymptomToggle = (symptom: string) => {
    setIntake((prev) => {
      const exists = prev.symptoms.includes(symptom);
      if (exists) {
        return {
          ...prev,
          symptoms: prev.symptoms.filter((s) => s !== symptom),
        };
      } else {
        return {
          ...prev,
          symptoms: [...prev.symptoms, symptom],
        };
      }
    });
  };

  // Toggle adaptive questions (Yes/No buttons)
  const handleAdaptiveToggle = (key: string, val: boolean) => {
    setAdaptiveAnswers(prev => ({
      ...prev,
      [key]: val
    }));
  };

  // Finish New Patient Intake Wizard
  const finishIntakeWizard = () => {
    // Compile adaptive answers into additionalSymptoms
    const compiledAdaptive = Object.entries(adaptiveAnswers).map(
      ([question, answer]) => `${question}: ${answer ? "Yes" : "No"}`
    );

    setIntake(prev => ({
      ...prev,
      additionalSymptoms: compiledAdaptive,
    }));

    setStep("summary");
  };

  // Start Uber-style Doctor Assignment Simulation
  const startDoctorMatching = () => {
    setStep("matching");
    setIsMatchingRunning(true);
    setMatchingProgress(0);
    setMatchingLogs([]);
  };

  useEffect(() => {
    if (!isMatchingRunning) return;

    const logsList = [
      "🔄 Initializing real-time ride-hailing match engine...",
      `📍 Parsing patient location details: ${patient.village}, ${patient.district}`,
      `🌐 Filtering available specialists fluent in: ${patient.language || "English"}`,
      "📊 Fetching real-time workload (current vs max loads)...",
      "🧮 Calculating compatibility matching score: specialty_match + language_match + availability - current_load...",
    ];

    const interval = setInterval(() => {
      setMatchingProgress((prev) => {
        const next = prev + 20;
        
        // Push matching log based on progress
        const logIndex = Math.min(logsList.length - 1, Math.floor(prev / 20));
        setMatchingLogs(prevLogs => {
          if (!prevLogs.includes(logsList[logIndex])) {
            return [...prevLogs, logsList[logIndex]];
          }
          return prevLogs;
        });

        if (next >= 100) {
          clearInterval(interval);
          setIsMatchingRunning(false);
          
          // Match calculation
          const patientLang = patient.language || "English";
          const matched = calculateBestDoctor(patientLang);
          setAssignedDoctor(matched);
          
          setMatchingLogs(prevLogs => [
            ...prevLogs,
            `✨ Perfect match identified: ${matched.name} (${matched.specialty}) with a score of ${matched.matchScore}%!`
          ]);
        }
        return Math.min(next, 100);
      });
    }, 800);

    return () => clearInterval(interval);
  }, [isMatchingRunning]);

  // Calculate doctor matching score
  const calculateBestDoctor = (patientLang: string): Doctor => {
    const currentDoctors = availableDoctors;

    const ratedDoctors = currentDoctors.map((doc: Doctor) => {
      const specialtyScore = doc.specialty?.toLowerCase().includes("dermat") ? 50 : 10;
      const languageScore = doc.languages?.some(
        (lang) => lang.toLowerCase() === patientLang.toLowerCase()
      ) ? 30 : 0;
      const availabilityScore = doc.available ? 20 : -100;
      const loadPenalty = (doc.currentLoad || 0) * 5;
      const totalScore = Math.max(0, specialtyScore + languageScore + availabilityScore - loadPenalty);
      return { ...doc, matchScore: totalScore };
    });

    ratedDoctors.sort((a: Doctor & { matchScore: number }, b: Doctor & { matchScore: number }) => (b.matchScore || 0) - (a.matchScore || 0));
    return ratedDoctors[0] || currentDoctors[0];
  };

  // Final Session Creation
  const createSession = async () => {
    if (!assignedDoctor) return;

    const consultation: Consultation = {
      id: `CONS-${Date.now()}`,
      patientId: patient.id || `PAT-${Date.now().toString().slice(-4)}`,
      doctorId: assignedDoctor.id,
      date: new Date().toISOString().split("T")[0],
      status: "active",
      images: [],
      intake,
    };

    const enrichedIntake: IntakeData = {
      ...intake,
      locationRisk: weatherData ? `${weatherData.riskFactor}: ${weatherData.riskDescription} (${weatherData.locationName})` : "Standard Environmental Risk (Warangal Region)",
    };

    const session: Session = {
      id: `SES-${Date.now()}`,
      patient: {
        ...patient,
        id: patient.id || `PAT-${Date.now().toString().slice(-4)}`,
        registeredDate: patient.registeredDate || new Date().toISOString(),
      },
      intake: enrichedIntake,
      vitals: {
        heartRate: null,
        heartRateSTS: null,
        spo2: null,
        spo2STS: null,
        temperature: null,
        temperatureSTS: null,
        timestamp: new Date().toISOString(),
      },
      consultation,
      doctor: assignedDoctor,
      aiAnalysis: null,
      yolo: null,
    };

    setSubmitting(true);
    setSubmissionError(null);

    try {
      await createConsultationRequest({
        id: consultation.id,
        doctorId: assignedDoctor.id,
        patientId: patient.id || `PAT-${Date.now().toString().slice(-4)}`,
        patientName: patient.name,
        patientAge: patient.age,
        patientGender: patient.gender,
        patientPhone: patient.phone,
        patientVillage: patient.village,
        patientDistrict: patient.district,
        intake: enrichedIntake,
        language: patient.language,
        symptoms: intake.symptoms,
        bodyParts: intake.bodyParts,
        specialty: assignedDoctor.specialty,
        urgency: "medium",
        timestamp: new Date().toISOString(),
      });
      console.log("✅ Consultation pushed to Firestore for doctor:", assignedDoctor.id);

      setCurrentSession(session);
      onSessionCreated(session);
      setStep("in-consultation");
    } catch (err) {
      console.error("❌ Firestore consultation push failed:", err);
      setSubmissionError("Failed to send consultation request. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // Reset workflow
  const resetFlow = () => {
    if (currentSession?.consultation?.id) {
      updateConsultationStatus(currentSession.consultation.id, "completed");
    }
    setSubmissionError(null);
    setSubmitting(false);
    setPatient({
      id: "",
      name: "",
      age: 0,
      gender: "Male",
      phone: "",
      language: "",
      village: "",
      district: "",
      registeredDate: "",
    });
    setIntake({
      bodyParts: [],
      duration: "",
      durationUnit: "days",
      symptoms: [],
      additionalSymptoms: [],
      previousTreatment: "",
      fever: false,
      allergies: "",
      familyHistory: "",
    });
    setCurrentSession(null);
    setSearchValue("");
    setSearchError("");
    setMatchedPatient(null);
    setPreviousConsultation(null);
    setOutcomeImprovement("");
    setWorseNewSymptoms([]);
    setWorseRashSpread(null);
    setWorseMedicationIrritation(null);
    setWorseMedicationNotes("");
    setActiveIntakeSubStep(0);
    setAdaptiveAnswers({});
    setStep("welcome");
  };

  // Filter lists for autocomplete
  const filteredLanguages = languageOptions.filter(l => 
    l.toLowerCase().includes(languageSearch.toLowerCase())
  );

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-6 animate-fade-in">
      {/* HEADER SECTION */}
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Patient Portal</h1>
          <p className="text-sm text-slate-400 font-medium mt-1">
            Rural Tele-Clinic Operating Desk • PHMDS Interface
          </p>
          <span className="text-[8px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded font-mono mt-1 inline-block">RBAC: patient • own data only</span>
        </div>

        <div className="flex items-center gap-3">
          {step !== "welcome" && (
            <Button variant="outline" onClick={resetFlow} className="text-xs py-1.5 h-8 font-semibold">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
            </Button>
          )}
          <Badge variant="outline" className="px-3 py-1 bg-indigo-50 border-indigo-200 text-indigo-700 font-bold uppercase tracking-wider text-[10px]">
            {step === "existing-patient-found" ? "Record Match" : step === "existing-patient-worse" ? "Contextual Intake" : step}
          </Badge>
        </div>
      </div>

      {/* 1. WELCOME SCREEN */}
      {step === "welcome" && (
        <Card className="p-8 border border-slate-200 bg-white shadow-xl hover:shadow-2xl transition-all duration-300">
          {/* Running Location Outbreak Predictor Widget */}
          {weatherData && (
            <div className="mb-6 p-4 rounded-xl border border-indigo-100 bg-indigo-50/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs animate-slide-up shadow-sm">
              <div className="flex items-start gap-2.5">
                <MapPin className="h-5 w-5 text-indigo-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-800">
                    Running Location: <span className="text-indigo-650 font-extrabold">{weatherData.locationName}</span> (Temp: {weatherData.temp}°C, Humidity: {weatherData.humidity}%)
                  </p>
                  <p className="text-slate-400 font-medium mt-1">
                    <span className="font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-150 uppercase text-[9px] mr-1.5">
                      {weatherData.riskFactor}
                    </span>
                    {weatherData.riskDescription}
                  </p>
                </div>
              </div>
              <button 
                onClick={detectLocationAndRisk}
                disabled={geoLoading}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-700 text-[10px] uppercase shadow-sm transition active:scale-95 shrink-0 flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`h-3 w-3 ${geoLoading ? "animate-spin" : ""}`} /> {geoLoading ? "Detecting..." : "Detect"}
              </button>
            </div>
          )}

          <div className="text-center max-w-2xl mx-auto mb-8">
            <h2 className="text-2xl font-bold text-slate-900">Consultation Dashboard</h2>
            <p className="text-slate-400 mt-2 text-sm leading-relaxed">
              Welcome to the Patient Health Monitoring & Diagnosis System. Register a new patient arriving at the kiosk or retrieve an existing profile.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <button
              onClick={() => setStep("new-patient")}
              className="group flex flex-col items-center gap-4 rounded-2xl border-2 border-slate-100 bg-white p-8 text-center transition-all duration-300 hover:border-indigo-500 hover:bg-indigo-50/50 hover:shadow-lg"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 transition-transform group-hover:scale-110 shadow-md">
                <UserPlus className="h-8 w-8" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">New Patient Registration</h3>
                <p className="mt-2 text-xs text-slate-400 max-w-[200px] leading-normal">
                  Initiate a brand new medical record and dynamic intake.
                </p>
              </div>
              <ChevronRight className="h-5 w-5 text-slate-400 mt-2 transition-transform group-hover:translate-x-1" />
            </button>

            <button
              onClick={() => setStep("lookup")}
              className="group flex flex-col items-center gap-4 rounded-2xl border-2 border-slate-100 bg-white p-8 text-center transition-all duration-300 hover:border-emerald-500 hover:bg-emerald-50/50 hover:shadow-lg"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 transition-transform group-hover:scale-110 shadow-md">
                <Search className="h-8 w-8" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Existing Patient Profile</h3>
                <p className="mt-2 text-xs text-slate-400 max-w-[200px] leading-normal">
                  Retrieve longitudinal patient records via ID, Phone, or Aadhaar.
                </p>
              </div>
              <ChevronRight className="h-5 w-5 text-slate-400 mt-2 transition-transform group-hover:translate-x-1" />
            </button>
          </div>
        </Card>
      )}

      {/* 2. LOOKUP SCREEN */}
      {step === "lookup" && (
        <Card className="p-8 bg-white border border-slate-200 shadow-xl max-w-xl mx-auto">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 bg-emerald-100 text-emerald-700 rounded-xl">
              <Search className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Patient Database Search</h2>
              <p className="text-xs text-slate-400">Search by ID, Phone, or Aadhaar number</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="relative">
              <input
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handlePatientLookup()}
                placeholder="PAT-001 or phone number"
                className="w-full rounded-xl border border-slate-200 p-4 text-sm font-medium focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 transition-all pl-11 shadow-inner"
              />
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            </div>

            {searchError && (
              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium animate-slide-up">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{searchError}</span>
              </div>
            )}

            <div className="flex flex-col gap-3 pt-4 sm:flex-row">
              <Button className="flex-1 font-bold py-3.5" onClick={handlePatientLookup}>
                Search Records <ChevronRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" className="font-bold py-3.5 border-slate-300" onClick={() => setStep("new-patient")}>
                Skip to New Registration
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* 3. EXISTING PATIENT RECORD FOUND SCREEN */}
      {step === "existing-patient-found" && matchedPatient && (
        <Card className="p-8 bg-white border border-slate-200 shadow-xl max-w-2xl mx-auto">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 bg-indigo-100 text-indigo-700 rounded-xl">
              <UserCheck className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Matching Profile Verified</h2>
              <p className="text-xs text-slate-400 font-medium">Record successfully loaded from PHMDS Local Registry</p>
            </div>
          </div>

          {/* Demographics Card */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-6 mb-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Patient Name</p>
                <p className="text-lg font-bold text-slate-800 mt-0.5">{matchedPatient.name}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Patient ID</p>
                <p className="text-sm font-mono font-semibold text-indigo-600 mt-0.5">{matchedPatient.id}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Age & Gender</p>
                <p className="text-sm font-semibold text-slate-700 mt-0.5">{matchedPatient.age} years • {matchedPatient.gender}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Location</p>
                <p className="text-sm font-semibold text-slate-700 mt-0.5">{matchedPatient.village}, {matchedPatient.district}</p>
              </div>
            </div>
          </div>

          {/* Longitudinal Memory */}
          {previousConsultation ? (
            <div className="border border-indigo-100 bg-indigo-50/30 rounded-2xl p-5 mb-8">
              <div className="flex items-center gap-2 text-indigo-800 font-bold text-sm mb-3">
                <Clock className="h-4 w-4" />
                Previous Consultation Memory (Visit Date: {previousConsultation.date})
              </div>
              <div className="grid gap-3 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-slate-400 uppercase font-semibold">Diagnosis:</span>{" "}
                  <span className="font-bold text-slate-700">{previousConsultation.diagnosis}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase font-semibold">Affected Area:</span>{" "}
                  <span className="font-semibold text-slate-700">{previousConsultation.intake?.bodyParts.join(", ")}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-slate-400 uppercase font-semibold">Prescribed Treatment:</span>{" "}
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {previousConsultation.prescription?.medicines.map((m, idx) => (
                      <span key={idx} className="bg-white border border-indigo-100 px-2 py-0.5 rounded text-indigo-700 font-medium">
                        {m.name} ({m.dose}) — {m.frequency}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-slate-100 rounded-xl text-center text-xs text-slate-400 mb-8">
              No previous consultation details found. Creating fresh session context.
            </div>
          )}

          {/* Contextual Intake Trigger */}
          <div className="text-center border-t border-slate-200 pt-6">
            <h3 className="text-base font-bold text-slate-800 mb-4">Did the skin symptoms improve since the last visit?</h3>
            <div className="grid gap-3 grid-cols-3">
              <button
                onClick={() => handleOutcomeSelection("better")}
                className="flex flex-col items-center justify-center p-4 rounded-xl border border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50 transition-all font-bold group shadow-sm hover:shadow"
              >
                <div className="p-2 bg-emerald-100 rounded-full mb-2 text-emerald-600 transition-transform group-hover:scale-110">
                  <TrendingDown className="h-5 w-5" />
                </div>
                <span className="text-xs">Yes, Better</span>
              </button>

              <button
                onClick={() => handleOutcomeSelection("same")}
                className="flex flex-col items-center justify-center p-4 rounded-xl border border-amber-200 bg-white text-amber-800 hover:bg-amber-50 transition-all font-bold group shadow-sm hover:shadow"
              >
                <div className="p-2 bg-amber-100 rounded-full mb-2 text-amber-600 transition-transform group-hover:scale-110">
                  <Minus className="h-5 w-5" />
                </div>
                <span className="text-xs">About Same</span>
              </button>

              <button
                onClick={() => handleOutcomeSelection("worse")}
                className="flex flex-col items-center justify-center p-4 rounded-xl border border-rose-200 bg-white text-rose-800 hover:bg-rose-50 transition-all font-bold group shadow-sm hover:shadow animate-pulse"
              >
                <div className="p-2 bg-rose-100 rounded-full mb-2 text-rose-600 transition-transform group-hover:scale-110">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <span className="text-xs">No, Worse</span>
              </button>
            </div>
          </div>
        </Card>
      )}

      {/* 4. EXISTING PATIENT WORSE FLOW (EXPANDED DYNAMIC INTAKE) */}
      {step === "existing-patient-worse" && (
        <Card className="p-8 bg-white border border-slate-200 shadow-xl max-w-xl mx-auto">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 bg-rose-100 text-rose-700 rounded-xl">
              <TrendingUp className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Contextual Flare-Up Intake</h2>
              <p className="text-xs text-slate-400">Documenting change in previous eczema condition</p>
            </div>
          </div>

          <div className="space-y-6">
            {/* Rash spreading question */}
            <div className="border-b border-slate-100 pb-4">
              <label className="block text-sm font-bold text-slate-800 mb-2">Has the rash spread to other body areas?</label>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setWorseRashSpread(true)}
                  className={`flex-1 py-2.5 rounded-lg border font-bold text-xs transition-all ${
                    worseRashSpread === true
                      ? "bg-rose-500 border-rose-600 text-white shadow-md"
                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  Yes, it spread
                </button>
                <button
                  type="button"
                  onClick={() => setWorseRashSpread(false)}
                  className={`flex-1 py-2.5 rounded-lg border font-bold text-xs transition-all ${
                    worseRashSpread === false
                      ? "bg-slate-800 border-slate-950 text-white shadow-md"
                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  No, same areas
                </button>
              </div>
            </div>

            {/* Side-effects of medication */}
            <div className="border-b border-slate-100 pb-4">
              <label className="block text-sm font-bold text-slate-800 mb-2">Did previous medication cause skin irritation?</label>
              <div className="flex gap-3 mb-3">
                <button
                  type="button"
                  onClick={() => setWorseMedicationIrritation(true)}
                  className={`flex-1 py-2.5 rounded-lg border font-bold text-xs transition-all ${
                    worseMedicationIrritation === true
                      ? "bg-rose-500 border-rose-600 text-white shadow-md"
                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  Yes, irritation
                </button>
                <button
                  type="button"
                  onClick={() => setWorseMedicationIrritation(false)}
                  className={`flex-1 py-2.5 rounded-lg border font-bold text-xs transition-all ${
                    worseMedicationIrritation === false
                      ? "bg-slate-800 border-slate-950 text-white shadow-md"
                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  No irritation
                </button>
              </div>

              {worseMedicationIrritation === true && (
                <textarea
                  value={worseMedicationNotes}
                  onChange={(e) => setWorseMedicationNotes(e.target.value)}
                  placeholder="Describe skin changes (burning, peeling, dryness, redness)..."
                  rows={2}
                  className="w-full rounded-lg border border-slate-200 p-3 text-xs focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 animate-slide-up"
                />
              )}
            </div>

            {/* New symptoms */}
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-3">Are there any new symptoms developed recently?</label>
              <div className="flex flex-wrap gap-2">
                {symptomsList.map((symptom) => {
                  const isChecked = worseNewSymptoms.includes(symptom);
                  return (
                    <button
                      key={symptom}
                      type="button"
                      onClick={() => {
                        setWorseNewSymptoms(prev =>
                          isChecked ? prev.filter(s => s !== symptom) : [...prev, symptom]
                        );
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition-all ${
                        isChecked
                          ? "bg-rose-55 border-rose-200 text-rose-700 shadow-inner scale-95"
                          : "bg-white border-slate-200 text-slate-400 hover:bg-slate-50"
                      }`}
                    >
                      {isChecked && <Check className="h-3 w-3" />}
                      {symptom}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Submit */}
            <div className="pt-4 flex gap-3">
              <Button variant="outline" className="flex-1 py-3 border-slate-300" onClick={() => setStep("existing-patient-found")}>
                Cancel
              </Button>
              <Button className="flex-1 py-3" onClick={handleWorseIntakeSubmit}>
                Submit & Summarize <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* 5. NEW PATIENT REGISTRATION SCREEN */}
      {step === "new-patient" && (
        <Card className="p-6 bg-white border border-slate-200 shadow-xl max-w-3xl mx-auto">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 bg-indigo-100 text-indigo-700 rounded-xl">
              <UserPlus className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">New Patient Registration</h2>
              <p className="text-xs text-slate-400 font-medium">Record demographic details of incoming patient</p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {/* ID */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Patient ID</label>
              <input
                placeholder="e.g. PAT-104 (or leave blank to auto-generate)"
                className="rounded-xl border border-slate-200 p-3.5 text-sm font-medium focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 transition-all shadow-sm"
                value={patient.id}
                onChange={(e) => setPatient({ ...patient, id: e.target.value })}
              />
            </div>

            {/* Name */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Full Name *</label>
              <input
                placeholder="Enter Full Name"
                required
                className="rounded-xl border border-slate-200 p-3.5 text-sm font-medium focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 transition-all shadow-sm"
                value={patient.name}
                onChange={(e) => setPatient({ ...patient, name: e.target.value })}
              />
            </div>

            {/* Age */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Age (Years) *</label>
              <input
                type="number"
                placeholder="Enter Age"
                required
                className="rounded-xl border border-slate-200 p-3.5 text-sm font-medium focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 transition-all shadow-sm"
                value={patient.age || ""}
                onChange={(e) => setPatient({ ...patient, age: Number(e.target.value) })}
              />
            </div>

            {/* Gender */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Gender</label>
              <select
                className="rounded-xl border border-slate-200 p-3.5 text-sm font-semibold focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 bg-white transition-all shadow-sm"
                value={patient.gender}
                onChange={(e) => setPatient({ ...patient, gender: e.target.value as Patient["gender"] })}
              >
                <option>Male</option>
                <option>Female</option>
                <option>Other</option>
              </select>
            </div>

            {/* Phone */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Contact Number *</label>
              <input
                placeholder="Enter Phone Number"
                required
                className="rounded-xl border border-slate-200 p-3.5 text-sm font-medium focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 transition-all shadow-sm"
                value={patient.phone}
                onChange={(e) => setPatient({ ...patient, phone: e.target.value })}
              />
            </div>

            {/* Language with suggestion dropdown */}
            <div className="flex flex-col gap-1.5 relative">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Primary Language *</label>
              <input
                placeholder="Search or Select Language"
                required
                className="rounded-xl border border-slate-200 p-3.5 text-sm font-medium focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 transition-all shadow-sm"
                value={patient.language}
                onFocus={() => {
                  setShowLanguageDropdown(true);
                  setLanguageSearch(patient.language);
                }}
                onChange={(e) => {
                  setPatient({ ...patient, language: e.target.value });
                  setLanguageSearch(e.target.value);
                }}
                onBlur={() => setTimeout(() => setShowLanguageDropdown(false), 200)}
              />
              {showLanguageDropdown && (
                <ul className="absolute left-0 right-0 top-full mt-1.5 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-2xl z-50 py-1.5 divide-y divide-slate-50 animate-slide-up">
                  {filteredLanguages.length > 0 ? (
                    filteredLanguages.map((lang) => (
                      <li
                        key={lang}
                        onMouseDown={() => {
                          setPatient({ ...patient, language: lang });
                          setLanguageSearch(lang);
                          setShowLanguageDropdown(false);
                        }}
                        className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-indigo-55 hover:text-indigo-700 cursor-pointer transition-colors"
                      >
                        {lang}
                      </li>
                    ))
                  ) : (
                    <li className="px-4 py-2.5 text-xs text-slate-400">No language matching "{languageSearch}"</li>
                  )}
                </ul>
              )}
            </div>

            {/* Village Input (Suggestions Removed) */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Village *</label>
              <input
                placeholder="Enter Village Name"
                required
                className="rounded-xl border border-slate-200 p-3.5 text-sm font-medium focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 transition-all shadow-sm"
                value={patient.village}
                onChange={(e) => {
                  setPatient({ ...patient, village: e.target.value });
                  if (patient.district) {
                    fetchLocationRisk(patient.district);
                  }
                }}
              />
            </div>

            {/* District/Town Input (Suggestions Removed) */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">District / Town *</label>
              <input
                placeholder="Enter District or Town Name"
                required
                className="rounded-xl border border-slate-200 p-3.5 text-sm font-medium focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 transition-all shadow-sm"
                value={patient.district}
                onChange={(e) => {
                  setPatient({ ...patient, district: e.target.value });
                }}
                onBlur={() => {
                  if (patient.district.trim()) {
                    fetchLocationRisk(patient.district);
                  }
                }}
              />
            </div>
          </div>

          <div className="mt-8 flex justify-end">
              <Button
              className="px-8 font-bold py-3.5"
              onClick={async () => {
                if (!patient.name || !patient.age || !patient.phone || !patient.language || !patient.village || !patient.district) {
                  alert("Please fill in all required (*) demographic fields.");
                  return;
                }
                // Save patient to Firebase for persistent record
                try {
                  const savedId = await registerPatientInFirebase(patient);
                  setPatient(prev => ({ ...prev, id: savedId }));
                  console.log("✅ Patient saved to Firebase:", savedId);
                } catch (e) {
                  console.warn("Firebase patient save failed, continuing locally:", e);
                }
                setStep("intake");
                setActiveIntakeSubStep(0);
              }}
            >
              Continue to Intake <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* 6. DYNAMIC DERMATOLOGY INTAKE WIZARD */}
      {step === "intake" && (
        intakeEnabled ? (
        <Card className="p-6 bg-white border border-slate-200 shadow-xl max-w-3xl mx-auto">
          {/* Stepper progress indicator */}
          <div className="mb-8 border-b border-slate-105 pb-5">
            <StepIndicator
              steps={["Body Region", "Duration", "Adaptive Details", "Symptoms", "Treatment History"]}
              current={activeIntakeSubStep}
            />
          </div>

          {/* SUB-STEP 0: AFFECTED BODY PART REGION SELECTOR */}
          {activeIntakeSubStep === 0 && (
            <div className="animate-fade-in">
              <h3 className="text-lg font-bold text-slate-900 mb-2">Where is the skin issue located?</h3>
              <p className="text-xs text-slate-505 mb-6 font-medium">Select all regions where skin lesions, rashes, or irritation are present.</p>

              <div className="grid gap-3 grid-cols-2 sm:grid-cols-3">
                {Object.keys(bodyPartQuestions).map((part) => {
                  const isSelected = intake.bodyParts.includes(part);
                  return (
                    <button
                      key={part}
                      type="button"
                      onClick={() => handleBodyPartToggle(part)}
                      className={`relative flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all font-semibold ${
                        isSelected
                          ? "bg-indigo-50 border-indigo-500 text-indigo-750 shadow-md scale-98"
                          : "bg-white border-slate-100 text-slate-400 hover:border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <span className="text-2xl mb-1">
                        {part === "Face" ? "👤" : part === "Scalp" ? "💇" : part === "Arms" ? "💪" : part === "Legs" ? "🦵" : part === "Back" ? "🧍" : part === "Hands" ? "✋" : part === "Feet" ? "🦶" : part === "Chest" ? "👕" : part === "Neck" ? "🧣" : "🩲"}
                      </span>
                      <span className="text-xs">{part}</span>
                      {isSelected && (
                        <div className="absolute top-2 right-2 h-4 w-4 bg-indigo-500 text-white rounded-full flex items-center justify-center text-[10px]">
                          ✓
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-8 flex justify-between border-t border-slate-100 pt-5">
                <Button variant="outline" className="px-6 font-semibold" onClick={() => setStep("new-patient")}>
                  Back
                </Button>
                <Button
                  className="px-8 font-bold"
                  onClick={() => {
                    if (intake.bodyParts.length === 0) {
                      alert("Please select at least one affected body area.");
                      return;
                    }
                    setActiveIntakeSubStep(1);
                  }}
                >
                  Continue <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* SUB-STEP 1: DURATION OF CONDITION */}
          {activeIntakeSubStep === 1 && (
            <div className="animate-fade-in">
              <h3 className="text-lg font-bold text-slate-900 mb-2">How long has the skin condition existed?</h3>
              <p className="text-xs text-slate-505 mb-6 font-medium">Input duration and select corresponding time unit.</p>

              <div className="flex flex-col gap-4 max-w-md mx-auto p-4 bg-slate-50 rounded-xl border border-slate-200">
                <div className="flex gap-2">
                  <input
                    type="number"
                    placeholder="e.g. 3"
                    value={intake.duration}
                    onChange={(e) => setIntake({ ...intake, duration: e.target.value })}
                    className="flex-1 rounded-xl border border-slate-200 p-3.5 text-sm font-semibold focus:outline-none focus:border-indigo-500 bg-white shadow-inner"
                  />
                  
                  <select
                    className="w-1/3 rounded-xl border border-slate-200 p-3.5 text-sm font-semibold focus:outline-none focus:border-indigo-500 bg-white shadow-sm"
                    value={intake.durationUnit}
                    onChange={(e) => setIntake({ ...intake, durationUnit: e.target.value })}
                  >
                    <option value="days">Days</option>
                    <option value="weeks">Weeks</option>
                    <option value="months">Months</option>
                    <option value="years">Years</option>
                  </select>
                </div>
              </div>

              <div className="mt-8 flex justify-between border-t border-slate-100 pt-5">
                <Button variant="outline" className="px-6 font-semibold" onClick={() => setActiveIntakeSubStep(0)}>
                  Back
                </Button>
                <Button
                  className="px-8 font-bold"
                  onClick={() => {
                    if (!intake.duration) {
                      alert("Please specify the duration.");
                      return;
                    }
                    setActiveIntakeSubStep(2);
                  }}
                >
                  Continue <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* SUB-STEP 2: ADAPTIVE REGION-SPECIFIC QUESTIONS */}
          {activeIntakeSubStep === 2 && (
            <div className="animate-fade-in">
              <h3 className="text-lg font-bold text-slate-900 mb-2">Adaptive Clinical Observations</h3>
              <p className="text-xs text-slate-505 mb-6 font-medium">Questions adapt dynamically based on your selected body regions: {intake.bodyParts.join(", ")}</p>

              <div className="space-y-6 max-h-96 overflow-y-auto pr-2">
                {intake.bodyParts.map((part) => {
                  const questions = bodyPartQuestions[part] || [];
                  if (questions.length === 0) return null;

                  return (
                    <div key={part} className="border border-indigo-100 rounded-xl bg-indigo-50/10 p-5">
                      <div className="flex items-center gap-2 mb-4">
                        <Badge variant="info" className="text-[10px] font-bold uppercase tracking-wider">{part} details</Badge>
                      </div>

                      <div className="space-y-4">
                        {questions.map((q) => {
                          const answerKey = `${part} - ${q}`;
                          const currentAnswer = adaptiveAnswers[answerKey];

                          return (
                            <div key={q} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                              <span className="text-xs font-semibold text-slate-700">{q}</span>
                              <div className="flex gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleAdaptiveToggle(answerKey, true)}
                                  className={`px-4 py-1.5 rounded-lg border font-bold text-[10px] tracking-wide transition-all ${
                                    currentAnswer === true
                                      ? "bg-indigo-650 border-indigo-700 text-white shadow-sm"
                                      : "bg-white border-slate-200 text-slate-400 hover:bg-slate-50"
                                  }`}
                                >
                                  Yes
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAdaptiveToggle(answerKey, false)}
                                  className={`px-4 py-1.5 rounded-lg border font-bold text-[10px] tracking-wide transition-all ${
                                    currentAnswer === false
                                      ? "bg-slate-800 border-slate-900 text-white shadow-sm"
                                      : "bg-white border-slate-200 text-slate-400 hover:bg-slate-50"
                                  }`}
                                >
                                  No
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-8 flex justify-between border-t border-slate-100 pt-5">
                <Button variant="outline" className="px-6 font-semibold" onClick={() => setActiveIntakeSubStep(1)}>
                  Back
                </Button>
                <Button className="px-8 font-bold" onClick={() => setActiveIntakeSubStep(3)}>
                  Continue <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* SUB-STEP 3: GENERAL SYMPTOMS SELECTION */}
          {activeIntakeSubStep === 3 && (
            <div className="animate-fade-in">
              <h3 className="text-lg font-bold text-slate-900 mb-2">What symptoms is the patient experiencing?</h3>
              <p className="text-xs text-slate-505 mb-6 font-medium">Select all applicable symptoms present on the skin.</p>

              <div className="flex flex-wrap gap-2.5 max-w-2xl mx-auto">
                {symptomsList.map((symptom) => {
                  const isSelected = intake.symptoms.includes(symptom);
                  return (
                    <button
                      key={symptom}
                      type="button"
                      onClick={() => handleSymptomToggle(symptom)}
                      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold border-2 transition-all ${
                        isSelected
                          ? "bg-emerald-50 border-emerald-500 text-emerald-700 shadow-sm scale-98"
                          : "bg-white border-slate-100 text-slate-400 hover:border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5" />}
                      {symptom}
                    </button>
                  );
                })}
              </div>

              <div className="mt-8 flex justify-between border-t border-slate-100 pt-5">
                <Button variant="outline" className="px-6 font-semibold" onClick={() => setActiveIntakeSubStep(2)}>
                  Back
                </Button>
                <Button
                  className="px-8 font-bold"
                  onClick={() => {
                    if (intake.symptoms.length === 0) {
                      alert("Please select at least one symptom.");
                      return;
                    }
                    setActiveIntakeSubStep(4);
                  }}
                >
                  Continue <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* SUB-STEP 4: TREATMENT HISTORY, FEVER, AND ALLERGIES */}
          {activeIntakeSubStep === 4 && (
            <div className="animate-fade-in space-y-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">Medical History & Prior Treatments</h3>
                <p className="text-xs text-slate-505 font-medium">Capture prior intervention efforts and systemic indicators.</p>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                {/* Fever */}
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">Fever Indicator</span>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setIntake({ ...intake, fever: true })}
                      className={`flex-1 py-3 rounded-xl border-2 font-bold text-xs transition-all ${
                        intake.fever
                          ? "bg-indigo-650 border-indigo-700 text-white shadow-md"
                          : "bg-white border-slate-100 text-slate-400 hover:bg-slate-50"
                      }`}
                    >
                      Yes, Fever Present
                    </button>
                    <button
                      type="button"
                      onClick={() => setIntake({ ...intake, fever: false })}
                      className={`flex-1 py-3 rounded-xl border-2 font-bold text-xs transition-all ${
                        !intake.fever
                          ? "bg-slate-800 border-slate-950 text-white shadow-md"
                          : "bg-white border-slate-100 text-slate-400 hover:bg-slate-50"
                      }`}
                    >
                      No, Fever Absent
                    </button>
                  </div>
                </div>

                {/* Allergies */}
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">Known Allergies</span>
                  <input
                    placeholder="e.g. Penicillin, nuts, latex (or None)"
                    value={intake.allergies}
                    onChange={(e) => setIntake({ ...intake, allergies: e.target.value })}
                    className="rounded-xl border border-slate-200 p-3.5 text-sm font-medium focus:outline-none focus:border-indigo-500 bg-white shadow-sm"
                  />
                </div>

                {/* Family History */}
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">Family Disease History</span>
                  <input
                    placeholder="e.g. Mother has eczema, asthma (or None)"
                    value={intake.familyHistory}
                    onChange={(e) => setIntake({ ...intake, familyHistory: e.target.value })}
                    className="rounded-xl border border-slate-200 p-3.5 text-sm font-medium focus:outline-none focus:border-indigo-500 bg-white shadow-sm"
                  />
                </div>

                {/* Previous Treatment Suggestions & Input */}
                <div className="flex flex-col gap-2 md:col-span-2">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">Previous Treatment Attempted</span>
                  <textarea
                    placeholder="Select from suggestions below or describe previous ointment/remedies applied..."
                    rows={3}
                    value={intake.previousTreatment}
                    onChange={(e) => setIntake({ ...intake, previousTreatment: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 p-3.5 text-sm font-medium focus:outline-none focus:border-indigo-500 bg-white shadow-sm"
                  />
                  
                  {/* Suggestions tags */}
                  <div className="flex flex-wrap gap-2 mt-2">
                    {treatmentSuggestions.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setIntake({ ...intake, previousTreatment: item })}
                        className="text-[10px] bg-slate-100 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 font-semibold px-2.5 py-1.5 rounded-lg border border-slate-200/50 transition-colors"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-8 flex justify-between border-t border-slate-100 pt-5">
                <Button variant="outline" className="px-6 font-semibold" onClick={() => setActiveIntakeSubStep(3)}>
                  Back
                </Button>
                <Button className="px-8 font-bold" onClick={finishIntakeWizard}>
                  Complete Intake <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </Card>
        ) : (
          <Card className="p-12 text-center bg-rose-50 border border-rose-200 shadow-xl max-w-xl mx-auto rounded-2xl">
            <AlertCircle className="h-16 w-16 text-rose-500 mx-auto mb-6" />
            <h2 className="text-2xl font-bold text-rose-800 mb-2">Intake Module Offline</h2>
            <p className="text-rose-600 font-medium mb-8">The dynamic intake module has been temporarily disabled by the clinic administration for maintenance.</p>
            <Button className="bg-rose-600 hover:bg-rose-700 text-white font-bold px-8 py-3" onClick={() => setStep("new-patient")}>
              <ArrowLeft className="h-4 w-4 mr-2" /> Return to Patient Registration
            </Button>
          </Card>
        )
      )}

      {/* 7. CLINICAL INTAKE REPORT SUMMARY (HUMANIZED) */}
      {step === "summary" && (
        <Card className="p-8 bg-white border border-slate-200 shadow-xl max-w-4xl mx-auto">
          <div className="flex items-center justify-between border-b border-slate-100 pb-5 mb-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-indigo-100 text-indigo-700 rounded-xl">
                <FileText className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">Clinical Intake Report</h2>
                <p className="text-xs text-slate-505 font-medium">Verify the formatted medical record before doctor matching</p>
              </div>
            </div>

            <Badge variant="outline" className="bg-emerald-50 border-emerald-200 text-emerald-700 font-bold px-3 py-1 text-[10px] uppercase">
              Ready for Consultation
            </Badge>
          </div>

          {/* Formatted Medical Record */}
          <div className="grid gap-6 md:grid-cols-2">
            {/* Demographics Card */}
            <div className="border border-slate-200 rounded-2xl p-6 bg-slate-50/50 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-16 h-16 bg-slate-200/10 rounded-bl-full flex items-center justify-center font-bold text-2xl text-slate-300">
                1
              </div>
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2 mb-4 uppercase tracking-wider flex items-center gap-2">
                <User className="h-4 w-4 text-indigo-500" /> Patient Profile
              </h3>
              
              <div className="space-y-3.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold uppercase">Full Name</span>
                  <span className="font-bold text-slate-800">{patient.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold uppercase">Patient ID</span>
                  <span className="font-mono font-bold text-indigo-600">{patient.id || "AUTO-GEN"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold uppercase">Age & Gender</span>
                  <span className="font-bold text-slate-800">{patient.age} Yrs • {patient.gender}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold uppercase">Contact Phone</span>
                  <span className="font-bold text-slate-800">{patient.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold uppercase">Preferred Language</span>
                  <span className="font-bold text-slate-850 bg-indigo-50 border border-indigo-100 text-indigo-700 px-2 py-0.5 rounded">
                    {patient.language}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold uppercase">Home Village</span>
                  <span className="font-bold text-slate-800">{patient.village}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold uppercase">District Region</span>
                  <span className="font-bold text-slate-800">{patient.district}</span>
                </div>
              </div>
            </div>

            {/* Clinical Details Card */}
            <div className="border border-slate-200 rounded-2xl p-6 bg-slate-50/50 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-16 h-16 bg-slate-200/10 rounded-bl-full flex items-center justify-center font-bold text-2xl text-slate-300">
                2
              </div>
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2 mb-4 uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-500" /> Intake Details
              </h3>

              <div className="space-y-4 text-xs">
                <div>
                  <span className="text-slate-400 font-semibold uppercase">Affected Regions</span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {intake.bodyParts.map((part) => (
                      <span key={part} className="bg-indigo-50 border border-indigo-100 text-indigo-700 px-2.5 py-0.5 rounded-full font-bold">
                        {part}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-slate-400 font-semibold uppercase">Onset Duration</span>
                    <p className="font-bold text-slate-800 mt-1">{intake.duration} {intake.durationUnit}</p>
                  </div>
                  <div>
                    <span className="text-slate-400 font-semibold uppercase">Fever Status</span>
                    <p className={`font-bold mt-1 ${intake.fever ? "text-rose-600" : "text-emerald-600"}`}>
                      {intake.fever ? "⚠️ Present" : "✓ Absent"}
                    </p>
                  </div>
                </div>

                <div>
                  <span className="text-slate-400 font-semibold uppercase">Documented Symptoms</span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {intake.symptoms.map((sym) => (
                      <span key={sym} className="bg-emerald-50 border border-emerald-100 text-emerald-700 px-2.5 py-0.5 rounded-md font-bold">
                        {sym}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-slate-400 font-semibold uppercase">Previous Ointments/Treatments Applied</span>
                  <p className="font-semibold text-slate-700 mt-1.5 leading-relaxed bg-white border border-slate-100 p-2.5 rounded-lg italic">
                    "{intake.previousTreatment || "None reported."}"
                  </p>
                </div>

                {intake.allergies && (
                  <div>
                    <span className="text-slate-400 font-semibold uppercase">Drug/Environmental Allergies</span>
                    <p className="font-bold text-rose-705 mt-1">{intake.allergies}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Adaptive Context Observations details (e.g. Scalp questions) */}
            {intake.additionalSymptoms && intake.additionalSymptoms.length > 0 && (
              <div className="border border-indigo-100 bg-indigo-50/20 rounded-2xl p-5 md:col-span-2">
                <h4 className="text-xs font-bold text-indigo-800 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                  <Activity className="h-4 w-4" /> Adaptive Questionnaire Context Log
                </h4>
                <div className="grid gap-2 text-xs sm:grid-cols-2">
                  {intake.additionalSymptoms.map((qa, idx) => {
                    const parts = qa.split(": ");
                    return (
                      <div key={idx} className="flex justify-between border-b border-indigo-50 pb-1.5 last:border-0 last:pb-0">
                        <span className="text-slate-400 font-medium">{parts[0]}</span>
                        <span className={`font-bold ${parts[1] === "Yes" ? "text-indigo-650" : "text-slate-450"}`}>{parts[1]}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Returning Patient Context Details */}
            {matchedPatient && outcomeImprovement && (
              <div className="border border-emerald-100 bg-emerald-50/20 rounded-2xl p-5 md:col-span-2">
                <h4 className="text-xs font-bold text-emerald-800 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                  <Clock className="h-4 w-4" /> Returning Visit Integration Details
                </h4>
                <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-400">
                  <div>
                    Condition Status:{" "}
                    <span className={`font-bold px-2 py-0.5 rounded ${
                      outcomeImprovement === "better" ? "bg-emerald-100 text-emerald-800" : 
                      outcomeImprovement === "same" ? "bg-amber-100 text-amber-800" : 
                      "bg-rose-100 text-rose-800"
                    }`}>
                      {outcomeImprovement.toUpperCase()}
                    </span>
                  </div>
                  {previousConsultation && (
                    <>
                      <div className="w-[1px] bg-slate-200 self-stretch my-0.5" />
                      <div>Last Diagnosis: <span className="font-bold text-slate-705">{previousConsultation.diagnosis}</span></div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="mt-8 flex flex-col gap-3 justify-end border-t border-slate-100 pt-6 sm:flex-row">
            <Button
              variant="outline"
              className="px-6 font-semibold border-slate-300"
              onClick={() => {
                if (matchedPatient) {
                  setStep("existing-patient-found");
                } else {
                  setStep("intake");
                  setActiveIntakeSubStep(4);
                }
              }}
            >
              Modify Intake
            </Button>
            
            <Button className="px-8 font-bold" onClick={startDoctorMatching}>
              Confirm & Request Doctor <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      )}

      {/* 8. DOCTOR MATCHING ENGINE RADAR ANIMATION SCREEN */}
      {step === "matching" && (
        <Card className="p-8 bg-white border border-slate-200 shadow-xl max-w-xl mx-auto relative overflow-hidden">
          {isMatchingRunning ? (
            // Scanning Engine active layout
            <div className="text-center py-6 flex flex-col items-center">
              {/* Radar pulse graphics */}
              <div className="relative w-36 h-36 mb-6 flex items-center justify-center">
                <div className="absolute inset-0 rounded-full border border-indigo-500/20 animate-ping" />
                <div className="absolute w-28 h-28 rounded-full border-2 border-indigo-500/30 animate-pulse duration-1000" />
                <div className="absolute w-20 h-20 rounded-full bg-indigo-500/10 flex items-center justify-center text-indigo-600 shadow-md">
                  <RefreshCw className="h-8 w-8 animate-spin duration-3000" />
                </div>
              </div>

              <h2 className="text-xl font-bold text-slate-900">Routing Consultation Request...</h2>
              <p className="text-xs text-indigo-550 font-semibold tracking-wider uppercase mt-1">Ride-Hailing Match Engine Active</p>
              
              <div className="w-full max-w-xs mt-6">
                <div className="flex justify-between items-center mb-1.5">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Search Progress</span>
                  <span className="text-xs font-bold text-indigo-650">{matchingProgress}%</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-2 bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-300 ease-out"
                    style={{ width: `${matchingProgress}%` }}
                  />
                </div>
              </div>

              {/* Running Engine Logs */}
              <div className="w-full bg-slate-950 border border-slate-700 rounded-xl p-4 mt-6 text-left font-mono text-[10px] text-emerald-400 leading-relaxed shadow-inner max-h-40 overflow-y-auto">
                {matchingLogs.map((log, index) => (
                  <p key={index} className="mb-1.5 animate-slide-up last:font-bold last:text-white">
                    {log}
                  </p>
                ))}
              </div>
            </div>
          ) : (
            // Matching Complete assigned doctor card
            <div className="animate-fade-in">
              <div className="text-center flex flex-col items-center mb-6">
                <div className="w-16 h-16 rounded-full bg-emerald-100 border border-emerald-205 flex items-center justify-center text-emerald-600 mb-3 shadow-sm">
                  <CheckCircle className="h-8 w-8" />
                </div>
                <h2 className="text-xl font-bold text-slate-900">Assigned Consultation Doctor</h2>
                <p className="text-xs text-slate-505 mt-1">Optimum clinician match found for the patient profile</p>
              </div>

              {assignedDoctor && (
                <div className="border border-slate-200 rounded-2xl p-6 bg-slate-50/50 shadow-sm relative overflow-hidden group">
                  <div className="absolute right-4 top-4 bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold px-3 py-1 rounded-full text-[10px] tracking-wide uppercase">
                    {assignedDoctor.matchScore}% Match Score
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="h-16 w-16 rounded-xl bg-slate-200 border border-slate-300 flex items-center justify-center font-bold text-2xl text-slate-505 shadow-inner shrink-0 transition-transform group-hover:scale-105">
                      👤
                    </div>
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-base">{assignedDoctor.name}</h3>
                      <p className="text-xs text-indigo-650 font-bold tracking-wide mt-0.5">{assignedDoctor.specialty} Specialist</p>
                      
                      <div className="flex items-center gap-4 mt-2.5 text-slate-400 text-[10px] font-semibold">
                        <span>⭐ {assignedDoctor.rating} Rating</span>
                        <div className="w-1 h-1 bg-slate-300 rounded-full" />
                        <span>💼 {assignedDoctor.experience} Yrs Exp</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 border-t border-slate-200/70 pt-4 text-xs text-slate-400 space-y-2">
                    <div className="flex justify-between">
                      <span className="font-medium text-slate-400">Supported Languages</span>
                      <span className="font-bold text-slate-800">{assignedDoctor.languages.join(", ")}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium text-slate-400">Current Doctor Queue</span>
                      <span className="font-bold text-slate-800">
                        {assignedDoctor.currentLoad} / {assignedDoctor.maxLoad} active cases
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {submissionError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-medium flex items-center gap-2">
                  <span className="flex-1">{submissionError}</span>
                  <button onClick={() => setSubmissionError(null)} className="text-rose-400 hover:text-rose-600 font-bold">✕</button>
                </div>
              )}
              <div className="mt-8 flex gap-3">
                <Button variant="outline" className="flex-1 py-3 border-slate-300 font-bold" onClick={startDoctorMatching}>
                  Re-Search Doctor
                </Button>
                <Button className="flex-1 py-3 font-bold" onClick={createSession} disabled={submitting}>
                  {submitting ? "Submitting..." : "Create Session Request"} {!submitting && <ChevronRight className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* 9. ACTIVE VIDEO CONSULTATION ROOM (PATIENT SIDE) */}
      {step === "in-consultation" && assignedDoctor && (
        <div className="animate-fade-in space-y-6 max-w-5xl mx-auto">
          {/* Header Status Bar */}
          <Card className="p-4 bg-gradient-to-r from-indigo-900 to-indigo-950 text-white border-0 shadow-lg rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
                <Video className="h-5 w-5 animate-pulse" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm tracking-tight text-indigo-50">Active Video Consultation Room</h3>
                <p className="text-[10px] text-indigo-300 font-semibold uppercase tracking-wider">
                  Connected to Dr. {assignedDoctor.name.replace(/^Dr\.\s*/i, '')} • {assignedDoctor.specialty}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/50 border border-emerald-900/50 px-2 py-0.5 rounded uppercase tracking-wider">
                Telemetry Synced
              </span>
              <Button
                variant="outline"
                className="py-1 h-7 text-[10px] font-bold border-indigo-800 text-indigo-300 bg-indigo-950/20 hover:bg-indigo-900/40 uppercase"
                onClick={onSwitchToDoctor}
              >
                Switch to Doctor View
              </Button>
            </div>
          </Card>

          {/* Doctor Status Banner */}
          {doctorJoined && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-semibold flex items-center gap-2 animate-slide-up">
              <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Doctor has joined the consultation
            </div>
          )}
          {!doctorJoined && consultationStatus === "active" && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700 font-medium flex items-center gap-2 animate-slide-up">
              <div className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
              Waiting for doctor to join...
            </div>
          )}

          {/* Consultation Grid */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Left: Video Streams */}
            <div className="lg:col-span-2 space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                {/* Patient WebRTC Video feed */}
                <div className="space-y-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Patient Local Camera Feed</span>
                  {webrtcEnabled ? (
                    <LocalWebRTCView consultationId={currentSession?.consultation?.id || "default_session"} />
                  ) : (
                    <div className="aspect-video bg-slate-900 rounded-2xl border border-slate-700 flex flex-col items-center justify-center p-6 text-center text-slate-400 shadow-inner">
                      <VideoOff className="h-12 w-12 text-slate-400 mb-4" />
                      <h3 className="font-bold text-slate-300">WebRTC Disabled</h3>
                      <p className="text-xs mt-1">Video calling is currently offline.</p>
                    </div>
                  )}
                </div>

                {/* Doctor Simulated Stream */}
                <div className="space-y-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Incoming Doctor Stream</span>
                  <Card className="relative flex aspect-video items-center justify-center overflow-hidden bg-slate-950 border border-slate-700 shadow-xl rounded-2xl group">
                    {doctorVideoEnabled ? (
                      /* Simulated Doctor Video Avatar */
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-indigo-950/40 to-slate-950 text-slate-350">
                        <div className="absolute w-32 h-32 rounded-full bg-indigo-500/5 animate-pulse duration-3000" />
                        <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-slate-800 border-2 border-indigo-500 text-white shadow-2xl mb-3">
                          <span className="text-2xl">👤</span>
                          <span className="absolute bottom-0 right-0 flex h-3.5 w-3.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500"></span>
                          </span>
                        </div>
                        <div className="text-center z-10">
                          <h4 className="font-extrabold text-sm text-slate-200">Dr. {assignedDoctor.name.replace(/^Dr\.\s*/i, '')}</h4>
                          <p className="text-[9px] text-indigo-400 font-bold tracking-widest uppercase mt-0.5">Dermatology Tele-Consultant</p>
                          <p className="text-[10px] text-slate-400 mt-2 bg-slate-900/80 px-2.5 py-0.5 rounded-full border border-slate-700 font-medium">
                            {doctorAudioEnabled ? "🎙️ Mic Connected" : "🔇 Mic Muted"} • 1080p Link
                          </p>
                        </div>
                        {/* Audio visualizer */}
                        {doctorAudioEnabled && (
                          <div className="absolute bottom-4 flex gap-1 h-4">
                            {[...Array(6)].map((_, i) => (
                              <div
                                key={i}
                                className="w-0.5 bg-indigo-400 rounded-full animate-pulse"
                                style={{
                                  height: `${Math.floor(Math.random() * 12) + 4}px`,
                                  animationDelay: `${i * 0.1}s`,
                                }}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      /* Camera Muted Feed */
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900 text-slate-350 select-none">
                        <div className="p-3.5 rounded-full bg-slate-850 border border-slate-700 mb-2">
                          <VideoOff className="h-8 w-8 text-rose-500" />
                        </div>
                        <h4 className="font-extrabold text-xs text-slate-300">Dr. {assignedDoctor.name.replace(/^Dr\.\s*/i, '')}</h4>
                        <p className="text-[9px] text-slate-400 tracking-wider uppercase mt-0.5">Camera feed disabled by remote user</p>
                        <p className="text-[10px] text-slate-550 mt-2 bg-slate-950 px-2.5 py-0.5 rounded-full border border-slate-700 font-bold">
                          {doctorAudioEnabled ? "🎙️ Mic Connected" : "🔇 Mic Muted"}
                        </p>
                      </div>
                    )}
                  </Card>
                </div>
              </div>

              {/* Shared Chat Console */}
              <Card className="p-4 bg-white border border-slate-200 shadow-sm flex flex-col gap-3">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                  <Volume2 className="h-4 w-4 text-indigo-500" /> Consult Assistant Speech-to-Text Transcript
                </h4>
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-105 min-h-[80px] max-h-28 overflow-y-auto text-xs text-slate-400 leading-relaxed flex items-center justify-center italic">
                  No transcript available
                </div>
              </Card>
            </div>

            {/* Right: Vitals sync */}
            <div className="space-y-4">
              {vitalsEnabled ? (
                <VitalsPanel sessionId={currentSession ? currentSession.id : ""} />
              ) : (
                <Card className="p-6 bg-slate-100 border border-slate-200 shadow-sm text-center">
                  <Activity className="h-8 w-8 text-slate-400 mx-auto mb-3" />
                  <h3 className="font-bold text-slate-700">Vitals Monitor Offline</h3>
                  <p className="text-xs text-slate-400 mt-1">IoT telemetry has been disabled.</p>
                </Card>
              )}

              <Card className="p-5 bg-white border border-slate-200 shadow-sm space-y-4">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide pb-2 border-b border-slate-100">
                  Telemetry & Case Details
                </h4>
                <div className="space-y-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-semibold">Consultation ID:</span>
                    <span className="font-mono font-bold text-slate-700">{currentSession ? currentSession.id : "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-semibold">Matched Doctor:</span>
                    <span className="font-bold text-slate-700">Dr. {assignedDoctor.name.replace(/^Dr\.\s*/i, '')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400 font-semibold">Running Region:</span>
                    <span className="font-bold text-slate-700">{patient.district || "—"}</span>
                  </div>
                  {weatherData && (
                    <div className="p-3 bg-amber-50/50 border border-amber-100 rounded-xl text-[11px] text-amber-800 leading-relaxed font-medium">
                      ⚠️ <strong>Regional Outbreak Precaution:</strong> {weatherData.riskFactor} is active in this clinic's operating area.
                    </div>
                  )}
                </div>
                <div className="pt-2">
                  <Button
                    variant="outline"
                    className="w-full font-bold py-3.5 border-rose-200 text-rose-600 hover:bg-rose-50 rounded-xl text-xs flex items-center justify-center gap-2"
                    onClick={resetFlow}
                  >
                    <PhoneOff className="h-4 w-4" /> End Consultation Call
                  </Button>
                </div>
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}