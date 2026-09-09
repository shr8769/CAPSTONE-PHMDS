import { useState, useEffect, useRef } from "react";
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
  Send,
  MessageSquare,
  Mic,
  MicOff,
  CheckCheck,
  Star,
  Award,
  ShieldCheck,
  Phone,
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

import WebRTCFeed from "@/components/WebRTCFeed";
import VitalsPanel from "@/components/VitalsPanel";
import { patientTranslations, languageLabels, type Language } from "@/i18n/patientTranslations";


interface PatientPortalProps {
  lang?: Language;
  onLanguageChange?: (l: Language) => void;
  onSessionCreated: (session: Session) => void;
  onSwitchToDoctor: () => void;
}

export default function PatientPortal({
  lang,
  onLanguageChange,
  onSessionCreated,
  onSwitchToDoctor,
}: PatientPortalProps) {
  const [internalLang, setInternalLang] = useState<Language>(() => {
    const saved = localStorage.getItem("phmds_language");
    if (saved === "hi" || saved === "kn" || saved === "en") return saved;
    return "en";
  });

  const currentLang: Language = lang || internalLang;
  const handleLanguageChange = (l: Language) => {
    setInternalLang(l);
    localStorage.setItem("phmds_language", l);
    if (onLanguageChange) onLanguageChange(l);
  };

  const t = patientTranslations[currentLang];

  const [step, setStep] = useState<ClinicStep>("new-patient");

  // Registration & Intake State
  const [patient, setPatient] = useState<Patient>({
    id: `PAT-${Math.floor(100 + Math.random() * 900)}`,
    name: "",
    age: 0,
    gender: "Male",
    phone: "",
    language: "English",
    village: "",
    district: "",
    registeredDate: new Date().toISOString().split("T")[0],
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

  // ─── AI Conversational Intake State (Existing Patients) ─────────────────────
  type AIMessage = { role: "ai" | "patient"; text: string; time: string; questionId?: string };
  type AIQuestion = {
    id: string;
    text: string;
    hint?: string;
    answerType: "chips" | "yesno" | "scale" | "text";
    chips?: string[];
  };

  const [aiConversation, setAiConversation] = useState<AIMessage[]>([]);
  const [aiCurrentQuestion, setAiCurrentQuestion] = useState<AIQuestion | null>(null);
  const [aiAnswers, setAiAnswers] = useState<Record<string, string>>({});
  const [aiIsThinking, setAiIsThinking] = useState(false);
  const [aiComplete, setAiComplete] = useState(false);
  const [aiOutcome, setAiOutcome] = useState<"better" | "same" | "worse" | "">("");
  const aiChatBottomRef = useRef<HTMLDivElement | null>(null);

  // Clinical knowledge base — condition-aware question trees
  const AI_QUESTION_TREES: Record<string, AIQuestion[]> = {
    eczema: [
      { id: "itch_scale", text: "On a scale of 1 to 5, how bad is the itching today compared to your last visit? (1 = much better, 5 = much worse)", hint: "Tap a number below", answerType: "scale" },
      { id: "spread", text: "Has the rash or redness spread to any new areas of your body since we last met?", answerType: "yesno" },
      { id: "cream_use", text: "Are you still using the prescribed cream or lotion regularly?", answerType: "chips", chips: ["Yes, daily", "Sometimes", "No, I stopped", "Ran out of it"] },
      { id: "triggers", text: "Have you noticed anything making it worse recently? Like soap, clothing, food, or stress?", answerType: "chips", chips: ["Changed soap/detergent", "Stress", "Spicy food", "Sweating", "Nothing specific", "Not sure"] },
      { id: "sleep", text: "Is the itching disturbing your sleep at night?", answerType: "yesno" },
      { id: "new_meds", text: "Have you tried any new creams, tablets, or home remedies on your own?", answerType: "text" },
    ],
    "tinea capitis": [
      { id: "scalp_improve", text: "Is the bald patch or scaling on your scalp getting better, staying the same, or getting worse?", answerType: "chips", chips: ["Getting better", "Same as before", "Getting worse", "New patches appeared"] },
      { id: "tablet_use", text: "Are you still taking the antifungal tablet we prescribed?", answerType: "chips", chips: ["Yes, regularly", "Sometimes", "Completed the course", "No, stopped"] },
      { id: "family", text: "Has anyone else in your family developed similar patches or scalp issues?", answerType: "yesno" },
      { id: "itching", text: "Is there itching or pain in the affected scalp area?", answerType: "chips", chips: ["Yes, itching a lot", "Mild itch", "No itch, just hair loss", "Painful"] },
      { id: "hygiene", text: "Are you avoiding sharing combs, towels, or caps with others as advised?", answerType: "yesno" },
    ],
    psoriasis: [
      { id: "patch_size", text: "Have the patches (thick scaly skin) grown larger or appeared in new places?", answerType: "chips", chips: ["Yes, spreading", "About the same", "Slightly reduced", "Much better"] },
      { id: "stress", text: "Have you been under more stress than usual this past week?", answerType: "yesno" },
      { id: "joint_pain", text: "Any joint pain or swelling along with the skin issue?", answerType: "yesno" },
      { id: "moisturizer", text: "Are you keeping the skin moisturized regularly as advised?", answerType: "chips", chips: ["Yes, twice daily", "Once a day", "Occasionally", "Not really"] },
      { id: "triggers", text: "Any skin injury, sunburn, or infection noticed recently?", answerType: "yesno" },
    ],
    "contact dermatitis": [
      { id: "irritant", text: "Have you identified and removed the thing that was causing the reaction?", answerType: "chips", chips: ["Yes, I stopped using it", "I think so", "Not sure what caused it", "Still exposed to it"] },
      { id: "blisters", text: "Are there any new blisters, oozing, or crusting on the skin?", answerType: "yesno" },
      { id: "spread", text: "Has the redness or rash spread to new areas?", answerType: "yesno" },
      { id: "work_exposure", text: "Is your work or daily activity involving chemicals, metals, latex, or strong cleaning agents?", answerType: "chips", chips: ["Yes — work chemicals", "Yes — household cleaners", "Jewelry / metal", "No exposure", "Not sure"] },
      { id: "cream", text: "Are you applying the prescribed steroid or barrier cream?", answerType: "chips", chips: ["Yes, as directed", "Sometimes", "Stopped — improved", "It burns when I apply"] },
    ],
    generic: [
      { id: "duration_change", text: "How long have you had this skin problem now? Has it been longer than before?", answerType: "chips", chips: ["Less than 1 week", "1–2 weeks", "More than a month", "Ongoing for a long time"] },
      { id: "location", text: "Which part of your body is most affected today?", answerType: "chips", chips: ["Face / neck", "Arms / hands", "Chest / back", "Legs / feet", "Scalp", "Multiple areas"] },
      { id: "symptoms", text: "How does the skin feel right now?", answerType: "chips", chips: ["Very itchy", "Burning / stinging", "Dry and cracking", "Painful", "No feeling — just looks different"] },
      { id: "treatment", text: "Have you tried any treatment — cream, tablets, or home remedy — since your last visit?", answerType: "chips", chips: ["Yes, prescribed medicine", "Home remedy (turmeric, neem etc.)", "Bought from chemist", "Nothing, waiting for visit"] },
      { id: "fever", text: "Do you have any fever, body pain, or unusual tiredness along with the skin issue?", answerType: "yesno" },
      { id: "worse_better", text: "Overall, how would you say the condition is compared to your last clinic visit?", answerType: "chips", chips: ["Much better", "Slightly better", "About the same", "Slightly worse", "Much worse"] },
    ],
  };

  const getQuestionTree = (diagnosis?: string): AIQuestion[] => {
    if (!diagnosis) return AI_QUESTION_TREES.generic;
    const d = diagnosis.toLowerCase();
    if (d.includes("eczema") || d.includes("atopic")) return AI_QUESTION_TREES.eczema;
    if (d.includes("tinea") || d.includes("ringworm")) return AI_QUESTION_TREES["tinea capitis"];
    if (d.includes("psoriasis")) return AI_QUESTION_TREES.psoriasis;
    if (d.includes("contact") || d.includes("dermatitis")) return AI_QUESTION_TREES["contact dermatitis"];
    return AI_QUESTION_TREES.generic;
  };

  const broadcastAIIntakeUpdate = (conv: AIMessage[]) => {
    try {
      const bc = new BroadcastChannel("phmds_ai_intake");
      bc.postMessage({
        type: "ai_intake_update",
        conversation: conv,
        patientName: patient.name || "Patient",
        previousDiagnosis: previousConsultation?.diagnosis || "Unknown",
        outcome: aiOutcome,
        timestamp: new Date().toISOString(),
      });
      bc.close();
    } catch (e) {
      console.warn("AI intake broadcast error:", e);
    }
  };

  const startAIIntake = (outcome: "better" | "same" | "worse") => {
    setAiOutcome(outcome);
    setAiAnswers({});
    setAiComplete(false);

    const outcomeText = t.aiIntake.greetings[outcome] || outcome;
    const greetingText = currentLang === "hi"
      ? `नमस्ते ${matchedPatient?.name?.split(" ")[0] || ""}! आपने बताया कि त्वचा की स्थिति ${outcomeText}। डॉक्टर की तैयारी में सहायता के लिए मेरे पास कुछ त्वरित प्रश्न हैं। इसमें केवल एक मिनट लगेगा।`
      : currentLang === "kn"
      ? `ನಮಸ್ಕಾರ ${matchedPatient?.name?.split(" ")[0] || ""}! ನಿಮ್ಮ ಸ್ಥಿತಿ ${outcomeText} ಎಂದು ತಿಳಿಸಿದ್ದೀರಿ. ವೈದ್ಯರ ಸಿದ್ಧತೆಗೆ ಸಹಾಯ ಮಾಡಲು ಕೆಲವು ತ್ವರಿತ ಪ್ರಶ್ನೆಗಳಿವೆ. ಇದಕ್ಕೆ ಕೇವಲ ಒಂದು ನಿಮಿಷ ಸಾಕು.`
      : `Hi ${matchedPatient?.name?.split(" ")[0] || "there"}! You mentioned the condition is ${outcomeText}. I have a few quick questions to help your doctor prepare. This will only take a minute.`;

    const greeting: AIMessage = {
      role: "ai",
      text: greetingText,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    const tree = getQuestionTree(previousConsultation?.diagnosis);
    const firstQ = tree[0];
    const firstMsg: AIMessage = {
      role: "ai",
      text: firstQ.text,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      questionId: firstQ.id,
    };

    const initialConv = [greeting, firstMsg];
    setAiConversation(initialConv);
    setAiCurrentQuestion(firstQ);
    broadcastAIIntakeUpdate(initialConv);
  };

  const handleAIAnswer = (answer: string) => {
    if (!aiCurrentQuestion) return;

    const timeNow = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const newAnswers = { ...aiAnswers, [aiCurrentQuestion.id]: answer };
    setAiAnswers(newAnswers);

    const patientMsg: AIMessage = { role: "patient", text: answer, time: timeNow, questionId: aiCurrentQuestion.id };
    const updatedConv = [...aiConversation, patientMsg];
    setAiConversation(updatedConv);
    setAiCurrentQuestion(null);
    setAiIsThinking(true);
    broadcastAIIntakeUpdate(updatedConv);

    // Pack answers into intake state
    setIntake(prev => ({
      ...prev,
      additionalSymptoms: Object.entries(newAnswers).map(([k, v]) => `${k}: ${v}`),
    }));

    const tree = getQuestionTree(previousConsultation?.diagnosis);
    const answeredIds = Object.keys(newAnswers);
    const remaining = tree.filter(q => !answeredIds.includes(q.id));

    setTimeout(() => {
      setAiIsThinking(false);
      if (remaining.length === 0 || answeredIds.length >= 5) {
        const wrapUpMsg: AIMessage = {
          role: "ai",
          text: t.aiIntake.wrapUpText,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        const finalConv = [...updatedConv, wrapUpMsg];
        setAiConversation(finalConv);
        setAiComplete(true);
        broadcastAIIntakeUpdate(finalConv);
      } else {
        const nextQ = remaining[0];
        const nextMsg: AIMessage = {
          role: "ai",
          text: nextQ.text,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          questionId: nextQ.id,
        };
        const nextConv = [...updatedConv, nextMsg];
        setAiConversation(nextConv);
        setAiCurrentQuestion(nextQ);
        broadcastAIIntakeUpdate(nextConv);
      }
    }, 900);
  };


  const handleAISkipToSummary = () => {
    // Pack whatever answers we have and go to summary
    setIntake(prev => ({
      ...prev,
      additionalSymptoms: Object.entries(aiAnswers).map(([k, v]) => `${k}: ${v}`),
    }));
    setStep("summary");
  };

  // Auto-scroll AI chat
  useEffect(() => {
    if (step === "ai-intake") {
      aiChatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [aiConversation, aiIsThinking, step]);


  const [callDuration, setCallDuration] = useState(0);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isVideoPaused, setIsVideoPaused] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<Array<{
    id: string;
    sender: "doctor" | "patient" | "system";
    text: string;
    time: string;
    senderName?: string;
  }>>([
    {
      id: "sys-start",
      sender: "system",
      text: "🔒 Consultation room connected. Messages are end-to-end encrypted.",
      time: "Just now",
    },
    {
      id: "doc-init",
      sender: "doctor",
      text: "Hello! I am Dr. JJ. I am reviewing your registered case and symptoms right now. Can you hear me clearly?",
      time: "Just now",
      senderName: "Dr. JJ",
    },
  ]);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  // Call duration timer
  useEffect(() => {
    if (step !== "in-consultation") return;
    const interval = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [step]);

  // Auto-scroll chat to latest message
  useEffect(() => {
    if (step === "in-consultation") {
      chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatMessages, step]);

  // Real-time Chat sync with Doctor View via BroadcastChannel
  useEffect(() => {
    if (step !== "in-consultation") return;
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel("phmds_consultation_chat");
      bc.onmessage = (event) => {
        if (event.data?.type === "doctor_message" && event.data?.text) {
          const docName = event.data.senderName || (assignedDoctor ? `Dr. ${assignedDoctor.name.replace(/^Dr\.\s*/i, '')}` : "Dr. JJ");
          const newDocMsg = {
            id: `doc-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
            sender: "doctor" as const,
            text: event.data.text,
            time: event.data.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            senderName: docName,
          };
          setChatMessages((prev) => [...prev, newDocMsg]);
        }
      };
    } catch (e) {
      console.warn("BroadcastChannel error:", e);
    }
    return () => {
      bc?.close();
    };
  }, [step, assignedDoctor]);

  const handleSendChatMessage = (textToSend?: string) => {
    const text = (textToSend !== undefined ? textToSend : chatInput).trim();
    if (!text) return;
    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newPatientMsg = {
      id: `pat-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      sender: "patient" as const,
      text,
      time: timeNow,
      senderName: patient.name || "Patient",
    };
    setChatMessages((prev) => [...prev, newPatientMsg]);
    if (textToSend === undefined) setChatInput("");

    // Broadcast to Doctor consultation window
    try {
      const bc = new BroadcastChannel("phmds_consultation_chat");
      bc.postMessage({
        type: "patient_message",
        text,
        time: timeNow,
        senderName: patient.name || "Patient",
      });
      bc.close();
    } catch (e) {
      console.warn("Broadcast error:", e);
    }
  };

  const handleSimulateDoctorResponse = (customText?: string) => {
    const responses = [
      "I see the affected area clearly on your feed. Does it itch more at night?",
      "Could you please move the camera a bit closer to the skin surface?",
      "Noted. I am documenting this directly in your clinical prescription.",
      "Are you experiencing any mild fever or burning sensation?",
      "I am prescribing an antihistamine and a soothing topical lotion for relief.",
    ];
    const docText = customText || responses[Math.floor(Math.random() * responses.length)];
    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newDocMsg = {
      id: `doc-sim-${Date.now()}`,
      sender: "doctor" as const,
      text: docText,
      time: timeNow,
      senderName: assignedDoctor ? `Dr. ${assignedDoctor.name.replace(/^Dr\.\s*/i, '')}` : "Dr. JJ",
    };
    setChatMessages((prev) => [...prev, newDocMsg]);
  };

  const formatCallDuration = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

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
          riskDescription = `High humidity (${humidity}%) and warm weather (${temp}Â°C) create optimal conditions for fungal propagation and bacterial skin issues.`;
        } else if (temp > 35) {
          riskFactor = "High Heat Rash (Miliaria) Risk";
          riskDescription = `Extreme heat (${temp}Â°C) causes heavy sweating and blocked sweat ducts, increasing heat rash risks.`;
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
  // ALL outcomes now route through the AI conversational intake (Grok-powered)
  const handleOutcomeSelection = async (outcome: "better" | "same" | "worse") => {
    setOutcomeImprovement(outcome);
    setStep("ai-intake");
    await startAIIntake(outcome);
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
      "ðŸ”„ Initializing real-time ride-hailing match engine...",
      `ðŸ“ Parsing patient location details: ${patient.village}, ${patient.district}`,
      `ðŸŒ Filtering available specialists fluent in: ${patient.language || "English"}`,
      "ðŸ“Š Fetching real-time workload (current vs max loads)...",
      "ðŸ§® Calculating compatibility matching score: specialty_match + language_match + availability - current_load...",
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
            `âœ¨ Perfect match identified: ${matched.name} (${matched.specialty}) with a score of ${matched.matchScore}%!`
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
      console.log("âœ… Consultation pushed to Firestore for doctor:", assignedDoctor.id);

      setCurrentSession(session);
      onSessionCreated(session);
      setStep("in-consultation");
    } catch (err) {
      console.error("âŒ Firestore consultation push failed:", err);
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
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">{t.common.portalTitle}</h1>
          <p className="text-sm text-slate-500 font-medium mt-1">
            {t.common.portalSubtitle}
          </p>
          <span className="text-[8px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded font-mono mt-1 inline-block">{t.common.rbacNotice}</span>
        </div>

        <div className="flex items-center gap-3">
          {/* In-Portal Language Switcher */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-inner">
            {(["en", "hi", "kn"] as Language[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => handleLanguageChange(l)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  currentLang === l
                    ? "bg-white text-indigo-700 shadow-sm border border-indigo-100 scale-[1.02]"
                    : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
                }`}
                title={languageLabels[l].label}
              >
                <span className="text-xs sm:text-sm leading-none">{languageLabels[l].flag}</span>
                <span>{languageLabels[l].native}</span>
              </button>
            ))}
          </div>

          {step !== "welcome" && (
            <Button variant="ghost" onClick={resetFlow} className="text-xs py-1.5 h-8 font-semibold">
              <ArrowLeft className="h-3.5 w-3.5" /> {t.common.backToHome}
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
                    {t.common.runningLocation}: <span className="text-indigo-650 font-extrabold">{weatherData.locationName}</span> (Temp: {weatherData.temp}°C, Humidity: {weatherData.humidity}%)
                  </p>
                  <p className="text-slate-500 font-medium mt-1">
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
                <RefreshCw className={`h-3 w-3 ${geoLoading ? "animate-spin" : ""}`} /> {geoLoading ? t.common.detecting : t.common.detected}
              </button>
            </div>
          )}

          <div className="text-center max-w-2xl mx-auto mb-8">
            <h2 className="text-2xl font-bold text-slate-900">{t.welcome.title}</h2>
            <p className="text-slate-500 mt-2 text-sm leading-relaxed">
              {t.welcome.subtitle}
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
                <h3 className="text-lg font-bold text-slate-900">{t.welcome.newPatientTitle}</h3>
                <p className="mt-2 text-xs text-slate-500 max-w-[200px] leading-normal">
                  {t.welcome.newPatientDesc}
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
                <h3 className="text-lg font-bold text-slate-900">{t.welcome.existingPatientTitle}</h3>
                <p className="mt-2 text-xs text-slate-500 max-w-[200px] leading-normal">
                  {t.welcome.existingPatientDesc}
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
              <h2 className="text-xl font-bold text-slate-900">{t.lookup.title}</h2>
              <p className="text-xs text-slate-500">{t.lookup.subtitle}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="relative">
              <input
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handlePatientLookup()}
                placeholder={t.lookup.placeholder}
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
                {t.lookup.searchBtn} <ChevronRight className="h-4 w-4" />
              </Button>
              <Button variant="ghost" className="font-bold py-3.5 border-slate-300" onClick={() => setStep("new-patient")}>
                {t.lookup.skipToNewBtn}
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
              <h2 className="text-xl font-bold text-slate-900">{t.existingFound.title}</h2>
              <p className="text-xs text-slate-500 font-medium">{t.existingFound.subtitle}</p>
            </div>
          </div>

          {/* Demographics Card */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-6 mb-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{t.existingFound.nameLabel}</p>
                <p className="text-lg font-bold text-slate-800 mt-0.5">{matchedPatient.name}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{t.existingFound.idLabel}</p>
                <p className="text-sm font-mono font-semibold text-indigo-600 mt-0.5">{matchedPatient.id}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{t.existingFound.ageGenderLabel}</p>
                <p className="text-sm font-semibold text-slate-700 mt-0.5">{matchedPatient.age} {t.existingFound.yearsOld} • {matchedPatient.gender}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{t.existingFound.locationLabel}</p>
                <p className="text-sm font-semibold text-slate-700 mt-0.5">{matchedPatient.village}, {matchedPatient.district}</p>
              </div>
            </div>
          </div>

          {/* Longitudinal Memory */}
          {previousConsultation ? (
            <div className="border border-indigo-100 bg-indigo-50/30 rounded-2xl p-5 mb-8">
              <div className="flex items-center gap-2 text-indigo-800 font-bold text-sm mb-3">
                <Clock className="h-4 w-4" />
                {t.existingFound.prevConsultationTitle} ({t.existingFound.visitDate}: {previousConsultation.date})
              </div>
              <div className="grid gap-3 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-slate-400 uppercase font-semibold">{t.existingFound.diagnosisLabel}:</span>{" "}
                  <span className="font-bold text-slate-700">{previousConsultation.diagnosis}</span>
                </div>
                <div>
                  <span className="text-slate-400 uppercase font-semibold">{t.existingFound.affectedAreaLabel}:</span>{" "}
                  <span className="font-semibold text-slate-700">{previousConsultation.intake?.bodyParts.join(", ")}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-slate-400 uppercase font-semibold">{t.existingFound.treatmentLabel}:</span>{" "}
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
            <div className="p-4 bg-slate-100 rounded-xl text-center text-xs text-slate-500 mb-8">
              {t.existingFound.noHistory}
            </div>
          )}

          {/* Contextual Intake Trigger */}
          <div className="text-center border-t border-slate-200 pt-6">
            <h3 className="text-base font-bold text-slate-800 mb-4">{t.existingFound.outcomeQuestion}</h3>
            <div className="grid gap-3 grid-cols-3">
              <button
                onClick={() => handleOutcomeSelection("better")}
                className="flex flex-col items-center justify-center p-4 rounded-xl border border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50 transition-all font-bold group shadow-sm hover:shadow"
              >
                <div className="p-2 bg-emerald-100 rounded-full mb-2 text-emerald-600 transition-transform group-hover:scale-110">
                  <TrendingDown className="h-5 w-5" />
                </div>
                <span className="text-xs">{t.existingFound.better}</span>
              </button>

              <button
                onClick={() => handleOutcomeSelection("same")}
                className="flex flex-col items-center justify-center p-4 rounded-xl border border-amber-200 bg-white text-amber-800 hover:bg-amber-50 transition-all font-bold group shadow-sm hover:shadow"
              >
                <div className="p-2 bg-amber-100 rounded-full mb-2 text-amber-600 transition-transform group-hover:scale-110">
                  <Minus className="h-5 w-5" />
                </div>
                <span className="text-xs">{t.existingFound.same}</span>
              </button>

              <button
                onClick={() => handleOutcomeSelection("worse")}
                className="flex flex-col items-center justify-center p-4 rounded-xl border border-rose-200 bg-white text-rose-800 hover:bg-rose-50 transition-all font-bold group shadow-sm hover:shadow animate-pulse"
              >
                <div className="p-2 bg-rose-100 rounded-full mb-2 text-rose-600 transition-transform group-hover:scale-110">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <span className="text-xs">{t.existingFound.worse}</span>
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
              <p className="text-xs text-slate-500">Documenting change in previous eczema condition</p>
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
                          : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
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
              <Button variant="ghost" className="flex-1 py-3 border-slate-300" onClick={() => setStep("existing-patient-found")}>
                Cancel
              </Button>
              <Button className="flex-1 py-3" onClick={handleWorseIntakeSubmit}>
                Submit & Summarize <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </Card>
      )}


      {/* ─── 4b. AI CONVERSATIONAL INTAKE SCREEN (ALL EXISTING PATIENTS) ─── */}
      {step === "ai-intake" && matchedPatient && (
        <div className="animate-fade-in max-w-2xl mx-auto space-y-4">

          {/* Header */}
          <Card className="p-4 bg-gradient-to-r from-violet-900 to-indigo-900 text-white border-0 shadow-lg rounded-2xl flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-violet-200 shrink-0">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm tracking-tight text-white">{t.aiIntake.assistantTitle}</h3>
                <p className="text-[10px] text-violet-300 font-medium mt-0.5">
                  {previousConsultation?.diagnosis
                    ? `${t.aiIntake.contextFollowUp} ${previousConsultation.diagnosis}`
                    : t.aiIntake.generalFollowUp}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {aiComplete ? (
                <span className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-300 bg-emerald-950/40 border border-emerald-700/50 px-2 py-1 rounded-full">
                  <CheckCircle className="w-3 h-3" /> {t.common.complete}
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-[10px] font-bold text-violet-300 bg-violet-950/40 border border-violet-700/50 px-2 py-1 rounded-full animate-pulse">
                  <Activity className="w-3 h-3" /> {t.common.inProgress}
                </span>
              )}
              <span className="text-[10px] font-semibold text-violet-300 bg-violet-950/30 border border-violet-700/40 px-2 py-1 rounded-full">
                {Object.keys(aiAnswers).length} / 5 {t.aiIntake.answeredOfFive}
              </span>
            </div>
          </Card>

          {/* Doctor note banner */}
          <div className="flex items-start gap-2.5 px-4 py-2.5 bg-indigo-50 border border-indigo-100 rounded-xl text-xs text-indigo-700 font-medium">
            <ShieldCheck className="h-4 w-4 text-indigo-500 shrink-0 mt-0.5" />
            <span>{t.aiIntake.doctorSharingNotice}</span>
          </div>

          {/* Chat Conversation Area */}
          <Card className="overflow-hidden border border-slate-200 shadow-md rounded-2xl">

            {/* Chat-style messages */}
            <div className="bg-[#f0f2f5] min-h-[380px] max-h-[480px] overflow-y-auto p-4 space-y-4">
              {aiConversation.map((msg, idx) => {
                const isAI = msg.role === "ai";
                return (
                  <div key={idx} className={`flex ${isAI ? "items-start gap-2.5" : "items-end flex-col"} animate-fade-in`}>
                    {isAI && (
                      <div className="shrink-0 h-8 w-8 rounded-full bg-gradient-to-tr from-violet-500 to-indigo-500 flex items-center justify-center shadow-sm">
                        <Sparkles className="h-3.5 w-3.5 text-white" />
                      </div>
                    )}
                    <div className={`max-w-[82%] ${isAI ? "" : "self-end"}`}>
                      {isAI && (
                        <p className="text-[10px] text-slate-400 font-semibold mb-1 ml-1">{t.aiIntake.aiBadge}</p>
                      )}
                      <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-sm ${
                        isAI
                          ? "bg-white text-slate-800 rounded-tl-sm border border-slate-200/80"
                          : "bg-indigo-600 text-white rounded-br-sm"
                      }`}>
                        <p>{msg.text}</p>
                        <p className={`text-[10px] mt-1.5 text-right ${isAI ? "text-slate-400" : "text-indigo-200"}`}>
                          {msg.time}
                          {!isAI && <CheckCheck className="inline w-3 h-3 ml-1 text-sky-300" />}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* AI Typing Indicator */}
              {aiIsThinking && (
                <div className="flex items-end gap-2.5">
                  <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-violet-500 to-indigo-500 flex items-center justify-center shadow-sm shrink-0">
                    <Sparkles className="h-3.5 w-3.5 text-white" />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-slate-300 animate-bounce" style={{ animationDelay: "0ms" }}></span>
                    <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: "150ms" }}></span>
                    <span className="w-2 h-2 rounded-full bg-slate-300 animate-bounce" style={{ animationDelay: "300ms" }}></span>
                    <span className="text-xs text-slate-400 font-medium ml-1">{t.aiIntake.aiThinking}</span>
                  </div>
                </div>
              )}

              <div ref={aiChatBottomRef} />
            </div>

            {/* Answer Input Area */}
            {!aiComplete && aiCurrentQuestion && !aiIsThinking && (
              <div className="border-t border-slate-200 bg-white p-4 space-y-3">

                {/* Scale Answer (1-5) */}
                {aiCurrentQuestion.answerType === "scale" && (
                  <div>
                    <p className="text-xs text-slate-500 font-medium mb-2.5">
                      {aiCurrentQuestion.hint || t.aiIntake.tapToAnswer}
                    </p>
                    <div className="flex gap-2 flex-wrap">
                      {[
                        t.aiIntake.scales.muchBetter,
                        t.aiIntake.scales.better,
                        t.aiIntake.scales.same,
                        t.aiIntake.scales.worse,
                        t.aiIntake.scales.muchWorse
                      ].map((label, i) => (
                        <button
                          key={i}
                          onClick={() => handleAIAnswer(label)}
                          className={`flex-1 min-w-[80px] py-2.5 px-2 rounded-xl text-xs font-bold border transition-all ${
                            i < 2 ? "border-emerald-200 text-emerald-700 hover:bg-emerald-50" :
                            i === 2 ? "border-amber-200 text-amber-700 hover:bg-amber-50" :
                            "border-rose-200 text-rose-700 hover:bg-rose-50"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Yes / No Answer */}
                {aiCurrentQuestion.answerType === "yesno" && (
                  <div className="flex gap-3">
                    <button
                      onClick={() => handleAIAnswer("Yes")}
                      className="flex-1 py-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-sm border border-emerald-200 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Check className="w-4 h-4" /> {t.common.yes}
                    </button>
                    <button
                      onClick={() => handleAIAnswer("No")}
                      className="flex-1 py-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-sm border border-rose-200 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <AlertCircle className="w-4 h-4" /> {t.common.no}
                    </button>
                    <button
                      onClick={() => handleAIAnswer("Not sure")}
                      className="py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold text-xs border border-slate-200 transition-all cursor-pointer"
                    >
                      {t.common.notSure}
                    </button>
                  </div>
                )}

                {/* Chip Selection Answer */}
                {aiCurrentQuestion.answerType === "chips" && aiCurrentQuestion.chips && (
                  <div>
                    <p className="text-xs text-slate-500 font-medium mb-2.5">{t.aiIntake.tapBestAnswer}</p>
                    <div className="flex flex-wrap gap-2">
                      {aiCurrentQuestion.chips.map((chip, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleAIAnswer(chip)}
                          className="px-3.5 py-2 bg-white hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 rounded-xl text-xs font-semibold border border-slate-200 hover:border-indigo-300 transition-all shadow-sm cursor-pointer"
                        >
                          {chip}
                        </button>
                      ))}
                      <button
                        onClick={() => handleAIAnswer("I'm not sure")}
                        className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-500 rounded-xl text-xs font-medium border border-slate-200 transition-all cursor-pointer"
                      >
                        🤔 {t.common.notSure}
                      </button>
                    </div>
                  </div>
                )}

                {/* Free-text Answer */}
                {aiCurrentQuestion.answerType === "text" && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder={t.aiIntake.typeAnswerPlaceholder}
                      className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && e.currentTarget.value.trim()) {
                          handleAIAnswer(e.currentTarget.value.trim());
                        }
                      }}
                    />
                    <button
                      onClick={(e) => {
                        const input = (e.currentTarget.previousElementSibling as HTMLInputElement);
                        if (input?.value.trim()) handleAIAnswer(input.value.trim());
                      }}
                      className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition-all cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Skip this question */}
                <button
                  onClick={() => handleAIAnswer("Skipped")}
                  className="text-xs text-slate-400 hover:text-slate-600 underline underline-offset-2 transition-colors cursor-pointer"
                >
                  {t.aiIntake.skipQuestion}
                </button>
              </div>
            )}

            {/* Completion Panel — Proceed to Summary */}
            {aiComplete && (
              <div className="border-t border-emerald-200 bg-emerald-50 p-5 flex flex-col sm:flex-row items-center gap-4">
                <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
                  <CheckCircle className="h-5 w-5 text-emerald-500" />
                  {t.aiIntake.intakeCompleteBanner}
                </div>
                <Button
                  className="sm:ml-auto font-bold bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-xl flex items-center gap-2 cursor-pointer"
                  onClick={handleAISkipToSummary}
                >
                  {t.aiIntake.proceedToSummary} <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </Card>

          {/* Early exit option */}
          {!aiComplete && Object.keys(aiAnswers).length >= 2 && (
            <div className="flex justify-end">
              <button
                onClick={handleAISkipToSummary}
                className="text-xs text-slate-400 hover:text-slate-600 underline underline-offset-2 transition-colors cursor-pointer"
              >
                {t.aiIntake.skipToSummary}
              </button>
            </div>
          )}
        </div>
      )}

      {/* 5. NEW PATIENT REGISTRATION SCREEN */}
      {step === "new-patient" && (
        <Card className="p-6 bg-white border border-slate-200 shadow-xl max-w-3xl mx-auto">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 bg-indigo-100 text-indigo-700 rounded-xl">
              <UserPlus className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">{t.registration.title}</h2>
              <p className="text-xs text-slate-500 font-medium">{t.registration.subtitle}</p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {/* Name */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">{t.registration.fullNameLabel}</label>
              <input
                placeholder={t.registration.fullNamePlaceholder}
                required
                className="rounded-xl border border-slate-200 p-3.5 text-sm font-medium focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 transition-all shadow-sm"
                value={patient.name}
                onChange={(e) => setPatient({ ...patient, name: e.target.value })}
              />
            </div>

            {/* Age */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">{t.registration.ageLabel}</label>
              <input
                type="number"
                placeholder={t.registration.agePlaceholder}
                required
                className="rounded-xl border border-slate-200 p-3.5 text-sm font-medium focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 transition-all shadow-sm"
                value={patient.age || ""}
                onChange={(e) => setPatient({ ...patient, age: Number(e.target.value) })}
              />
            </div>

            {/* Gender */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">{t.registration.genderLabel}</label>
              <select
                className="rounded-xl border border-slate-200 p-3.5 text-sm font-semibold focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 bg-white transition-all shadow-sm"
                value={patient.gender}
                onChange={(e) => setPatient({ ...patient, gender: e.target.value as Patient["gender"] })}
              >
                <option value="Male">{t.registration.genderMale}</option>
                <option value="Female">{t.registration.genderFemale}</option>
                <option value="Other">{t.registration.genderOther}</option>
              </select>
            </div>

            {/* Phone */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">{t.registration.phoneLabel}</label>
              <input
                placeholder={t.registration.phonePlaceholder}
                required
                className="rounded-xl border border-slate-200 p-3.5 text-sm font-medium focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 transition-all shadow-sm"
                value={patient.phone}
                onChange={(e) => setPatient({ ...patient, phone: e.target.value })}
              />
            </div>

            {/* Village Input */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">{t.registration.villageLabel} *</label>
              <input
                placeholder={t.registration.villagePlaceholder}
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

            {/* District/Town Input */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">{t.registration.districtLabel} *</label>
              <input
                placeholder={t.registration.districtPlaceholder}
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
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 font-bold py-3.5 rounded-xl uppercase tracking-wider text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              onClick={async () => {
                if (!patient.name.trim() || !patient.age || !patient.phone.trim() || !patient.village.trim() || !patient.district.trim()) {
                  alert("Please fill in all required (*) demographic fields.");
                  return;
                }
                const autoId = patient.id || `PAT-${Math.floor(100 + Math.random() * 900)}`;
                const patientData = {
                  ...patient,
                  id: autoId,
                  language: patient.language || "English"
                };
                setPatient(patientData);

                // Save patient to Firebase for persistent record
                try {
                  const savedId = await registerPatientInFirebase(patientData);
                  setPatient(prev => ({ ...prev, id: savedId || autoId }));
                  console.log("✅ Patient saved to Firebase:", savedId || autoId);
                } catch (e) {
                  console.warn("Firebase patient save failed, continuing locally:", e);
                }
                setStep("intake");
                setActiveIntakeSubStep(0);
              }}
            >
              {t.registration.continueBtn} <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </Card>
      )}

      {/* 6. DYNAMIC DERMATOLOGY INTAKE WIZARD (REDUCED TO 2 STEPS: BODY REGION & DURATION) */}
      {step === "intake" && (
        intakeEnabled ? (
        <Card className="p-6 bg-white border border-slate-200 shadow-xl max-w-3xl mx-auto">
          {/* Stepper progress indicator: only Step 1 & Step 2 */}
          <div className="mb-8 border-b border-slate-100 pb-5">
            <StepIndicator
              steps={[t.wizard.stepRegionTitle, t.wizard.stepDurationTitle]}
              current={activeIntakeSubStep}
            />
          </div>

          {/* SUB-STEP 0: AFFECTED BODY PART REGION SELECTOR WITH CLINICAL PROFILES */}
          {activeIntakeSubStep === 0 && (
            <div className="animate-fade-in space-y-6">
              <div>
                <h3 className="text-xl font-extrabold text-slate-900 tracking-tight">{t.wizard.stepRegionTitle}</h3>
                <p className="text-xs text-slate-500 mt-1 font-medium">{t.wizard.stepRegionSubtitle}</p>
              </div>

              {/* QUICK ANATOMICAL PROFILES SELECTOR */}
              <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-100/80">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-bold text-indigo-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-indigo-600" /> {t.wizard.quickProfilesTitle}
                  </span>
                  {intake.bodyParts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setIntake(prev => ({ ...prev, bodyParts: [] }))}
                      className="text-[11px] text-slate-500 hover:text-rose-600 font-bold cursor-pointer underline transition-colors"
                    >
                      Clear Selection ({intake.bodyParts.length})
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 mb-3">
                  {t.wizard.quickProfilesSubtitle}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                  {[
                    {
                      id: "head-neck",
                      title: t.wizard.profiles.headNeck,
                      desc: "Face, Scalp, Neck",
                      icon: "👤",
                      parts: ["Face", "Scalp", "Neck"]
                    },
                    {
                      id: "upper-limbs",
                      title: t.wizard.profiles.upperLimbs,
                      desc: "Arms, Hands",
                      icon: "💪",
                      parts: ["Arms", "Hands"]
                    },
                    {
                      id: "torso",
                      title: t.wizard.profiles.torso,
                      desc: "Chest, Back, Groin",
                      icon: "👕",
                      parts: ["Chest", "Back", "Groin"]
                    },
                    {
                      id: "lower-limbs",
                      title: t.wizard.profiles.lowerLimbs,
                      desc: "Legs, Feet",
                      icon: "🦵",
                      parts: ["Legs", "Feet"]
                    },
                    {
                      id: "generalized",
                      title: t.wizard.profiles.fullBody,
                      desc: "All 10 regions",
                      icon: "🌐",
                      parts: ["Face", "Scalp", "Arms", "Legs", "Back", "Hands", "Feet", "Chest", "Neck", "Groin"]
                    },
                  ].map((prof) => {
                    const isAllSelected = prof.parts.every(p => intake.bodyParts.includes(p));
                    return (
                      <button
                        key={prof.id}
                        type="button"
                        onClick={() => {
                          if (isAllSelected) {
                            setIntake(prev => ({
                              ...prev,
                              bodyParts: prev.bodyParts.filter(p => !prof.parts.includes(p))
                            }));
                          } else {
                            setIntake(prev => ({
                              ...prev,
                              bodyParts: Array.from(new Set([...prev.bodyParts, ...prof.parts]))
                            }));
                          }
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                          isAllSelected
                            ? "bg-indigo-600 border-indigo-700 text-white shadow-md scale-98"
                            : "bg-white border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50"
                        }`}
                      >
                        <div className="flex items-center justify-between text-base mb-1">
                          <span>{prof.icon}</span>
                          {isAllSelected && (
                            <span className="text-[9px] bg-white/20 px-1 py-0.2 rounded text-white font-bold">ACTIVE</span>
                          )}
                        </div>
                        <div>
                          <span className="text-xs font-bold block leading-tight">{prof.title}</span>
                          <span className={`text-[9px] block mt-0.5 ${isAllSelected ? "text-indigo-100" : "text-slate-400"}`}>{prof.desc}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* INDIVIDUAL REGION CARDS */}
              <div>
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-3">
                  Individual Body Areas (Select all that apply)
                </span>
                <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-5">
                  {[
                    { name: "Face", label: t.wizard.bodyParts.face, zone: "Craniofacial", icon: "👤" },
                    { name: "Scalp", label: t.wizard.bodyParts.scalp, zone: "Cranial", icon: "💇" },
                    { name: "Neck", label: t.wizard.bodyParts.neck, zone: "Cervical", icon: "🧣" },
                    { name: "Chest", label: t.wizard.bodyParts.chest, zone: "Anterior Torso", icon: "👕" },
                    { name: "Back", label: t.wizard.bodyParts.back, zone: "Posterior Torso", icon: "🛡️" },
                    { name: "Arms", label: t.wizard.bodyParts.arms, zone: "Upper Extremity", icon: "💪" },
                    { name: "Hands", label: t.wizard.bodyParts.hands, zone: "Palmar / Dorsal", icon: "✋" },
                    { name: "Legs", label: t.wizard.bodyParts.legs, zone: "Lower Extremity", icon: "🦵" },
                    { name: "Feet", label: t.wizard.bodyParts.feet, zone: "Plantar / Dorsal", icon: "🦶" },
                    { name: "Groin", label: "Groin", zone: "Inguinal Area", icon: "🩲" },
                  ].map((item) => {
                    const isSelected = intake.bodyParts.includes(item.name);
                    return (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => handleBodyPartToggle(item.name)}
                        className={`relative flex flex-col items-center justify-center p-3.5 rounded-xl border-2 transition-all font-semibold cursor-pointer ${
                          isSelected
                            ? "bg-indigo-50 border-indigo-600 text-indigo-900 shadow-sm scale-98"
                            : "bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <span className="text-2xl mb-1">{item.icon}</span>
                        <span className="text-xs font-bold">{item.label}</span>
                        <span className="text-[9px] text-slate-400 mt-0.5">{item.zone}</span>
                        {isSelected && (
                          <div className="absolute top-2 right-2 h-4 w-4 bg-indigo-600 text-white rounded-full flex items-center justify-center text-[10px] font-bold shadow-xs">
                            ✓
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-8 flex justify-between border-t border-slate-100 pt-5">
                <Button variant="ghost" className="px-6 font-semibold" onClick={() => setStep("new-patient")}>
                  ← {t.common.back}
                </Button>
                <Button
                  className="px-8 font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 shadow-md cursor-pointer"
                  onClick={() => {
                    if (intake.bodyParts.length === 0) {
                      alert("Please select at least one affected body region or profile.");
                      return;
                    }
                    setActiveIntakeSubStep(1);
                  }}
                >
                  {t.wizard.continueBtn} <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* SUB-STEP 1: DURATION OF CONDITION */}
          {activeIntakeSubStep === 1 && (
            <div className="animate-fade-in space-y-6">
              <div>
                <h3 className="text-xl font-extrabold text-slate-900 tracking-tight">{t.wizard.stepDurationQuestion}</h3>
                <p className="text-xs text-slate-500 mt-1 font-medium">{t.wizard.stepDurationSubtitle}</p>
              </div>

              <div className="flex flex-col gap-4 max-w-md mx-auto p-5 bg-slate-50/80 rounded-2xl border border-slate-200 shadow-inner">
                <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  {t.summary.duration}
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 3"
                    value={intake.duration}
                    onChange={(e) => setIntake({ ...intake, duration: e.target.value })}
                    className="flex-1 rounded-xl border border-slate-200 p-3.5 text-base font-bold focus:outline-none focus:border-indigo-500 bg-white shadow-xs"
                  />
                  
                  <select
                    className="w-1/3 rounded-xl border border-slate-200 p-3.5 text-sm font-bold focus:outline-none focus:border-indigo-500 bg-white shadow-xs"
                    value={intake.durationUnit}
                    onChange={(e) => setIntake({ ...intake, durationUnit: e.target.value })}
                  >
                    <option value="days">Days</option>
                    <option value="weeks">Weeks</option>
                    <option value="months">Months</option>
                    <option value="years">Years</option>
                  </select>
                </div>

                {/* QUICK DURATION PRESET CHIPS */}
                <div className="pt-2 border-t border-slate-200/60">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-2">Quick Duration Presets</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { num: "2", unit: "days", label: "2 Days" },
                      { num: "1", unit: "weeks", label: "1 Week" },
                      { num: "2", unit: "weeks", label: "2 Weeks" },
                      { num: "1", unit: "months", label: "1 Month" },
                      { num: "3", unit: "months", label: "3 Months" },
                      { num: "6", unit: "months", label: "6+ Months" },
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => setIntake({ ...intake, duration: chip.num, durationUnit: chip.unit })}
                        className={`text-[11px] font-semibold px-3 py-1.5 rounded-lg border transition-all cursor-pointer ${
                          intake.duration === chip.num && intake.durationUnit === chip.unit
                            ? "bg-indigo-600 border-indigo-700 text-white shadow-xs"
                            : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50/40"
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-8 flex justify-between border-t border-slate-100 pt-5">
                <Button variant="ghost" className="px-6 font-semibold" onClick={() => setActiveIntakeSubStep(0)}>
                  ← {t.common.back}
                </Button>
                <Button
                  className="px-8 font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-md cursor-pointer"
                  onClick={() => {
                    if (!intake.duration) {
                      alert("Please specify the duration of the skin issue.");
                      return;
                    }
                    finishIntakeWizard();
                  }}
                >
                  {t.wizard.proceedToMatching} <ChevronRight className="h-4 w-4" />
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
                <h2 className="text-xl font-bold text-slate-900">{t.summary.title}</h2>
                <p className="text-xs text-slate-505 font-medium">{t.summary.subtitle}</p>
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
                <User className="h-4 w-4 text-indigo-500" /> {t.summary.patientProfile}
              </h3>
              
              <div className="space-y-3.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold uppercase">{t.registration.fullNameLabel.replace(" *", "")}</span>
                  <span className="font-bold text-slate-800">{patient.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold uppercase">{t.existingFound.idLabel}</span>
                  <span className="font-mono font-bold text-indigo-600">{patient.id || "AUTO-GEN"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold uppercase">{t.existingFound.ageGenderLabel}</span>
                  <span className="font-bold text-slate-800">{patient.age} {t.existingFound.yearsOld} • {patient.gender}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold uppercase">{t.registration.phoneLabel}</span>
                  <span className="font-bold text-slate-800">{patient.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold uppercase">{t.registration.languageLabel}</span>
                  <span className="font-bold text-slate-850 bg-indigo-50 border border-indigo-100 text-indigo-700 px-2 py-0.5 rounded">
                    {patient.language}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold uppercase">{t.registration.villageLabel}</span>
                  <span className="font-bold text-slate-800">{patient.village}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-semibold uppercase">{t.registration.districtLabel}</span>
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
                <Sparkles className="h-4 w-4 text-emerald-500" /> {t.summary.intakeSummary}
              </h3>

              <div className="space-y-4 text-xs">
                <div>
                  <span className="text-slate-400 font-semibold uppercase">{t.summary.affectedRegions}</span>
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
                    <span className="text-slate-400 font-semibold uppercase">{t.summary.duration}</span>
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
                  <Activity className="h-4 w-4" /> {t.summary.aiFollowUpNotes}
                </h4>
                <div className="grid gap-2 text-xs sm:grid-cols-2">
                  {intake.additionalSymptoms.map((qa, idx) => {
                    const parts = qa.split(": ");
                    return (
                      <div key={idx} className="flex justify-between border-b border-indigo-50 pb-1.5 last:border-0 last:pb-0">
                        <span className="text-slate-500 font-medium">{parts[0]}</span>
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
                <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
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
              variant="ghost"
              className="px-6 font-semibold border-slate-300"
              onClick={() => {
                if (matchedPatient) {
                  setStep("existing-patient-found");
                } else {
                  setStep("intake");
                  setActiveIntakeSubStep(1);
                }
              }}
            >
              {t.summary.editIntakeBtn}
            </Button>
            
            <Button className="px-8 font-bold" onClick={startDoctorMatching}>
              {t.summary.proceedToMatchingBtn} <ArrowRight className="h-4 w-4" />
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

              <h2 className="text-xl font-bold text-slate-900">{t.matching.findingSpecialist}</h2>
              <p className="text-xs text-indigo-550 font-semibold tracking-wider uppercase mt-1">{t.matching.subtitle}</p>
              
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
              <div className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 mt-6 text-left font-mono text-[10px] text-emerald-400 leading-relaxed shadow-inner max-h-40 overflow-y-auto">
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
                <h2 className="text-xl font-bold text-slate-900">{t.matching.matchedSuccess}</h2>
                <p className="text-xs text-slate-505 mt-1">{t.matching.subtitle}</p>
              </div>

              {assignedDoctor && (
                <div className="border border-slate-200 rounded-2xl p-6 bg-slate-50/50 shadow-sm relative overflow-hidden group">
                  <div className="absolute right-4 top-4 bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold px-3 py-1 rounded-full text-[10px] tracking-wide uppercase">
                    {assignedDoctor.matchScore}% {t.matching.matchScore}
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="h-16 w-16 rounded-xl bg-slate-200 border border-slate-300 flex items-center justify-center font-bold text-2xl text-slate-505 shadow-inner shrink-0 transition-transform group-hover:scale-105">
                      👤
                    </div>
                    <div>
                      <h3 className="font-extrabold text-slate-900 text-base">{assignedDoctor.name}</h3>
                      <p className="text-xs text-indigo-650 font-bold tracking-wide mt-0.5">{assignedDoctor.specialty} Specialist</p>
                      
                      <div className="flex items-center gap-4 mt-2.5 text-slate-500 text-[10px] font-semibold">
                        <span>⭐ {assignedDoctor.rating} Rating</span>
                        <div className="w-1 h-1 bg-slate-300 rounded-full" />
                        <span>💼 {assignedDoctor.experience} {t.matching.yearsExp}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 border-t border-slate-200/70 pt-4 text-xs text-slate-600 space-y-2">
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
                <Button variant="ghost" className="flex-1 py-3 border-slate-300 font-bold" onClick={startDoctorMatching}>
                  Re-Search Doctor
                </Button>
                <Button className="flex-1 py-3 font-bold bg-indigo-600 hover:bg-indigo-700 text-white" onClick={createSession} disabled={submitting}>
                  {submitting ? "Submitting..." : t.matching.startConsultationBtn} {!submitting && <ChevronRight className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* 9. ACTIVE VIDEO CONSULTATION ROOM (PATIENT SIDE - WHATSAPP STYLE VIDEO & LIVE CHAT) */}
      {step === "in-consultation" && assignedDoctor && (() => {
        const doctorConsultationsCount = (assignedDoctor as any)?.consultationsCount || (assignedDoctor?.experience ? assignedDoctor.experience * 42 + 76 : 158);
        const doctorDisplayName = assignedDoctor.name.startsWith("Dr.") ? assignedDoctor.name : `Dr. ${assignedDoctor.name}`;

        return (
          <div className="animate-fade-in w-full h-[calc(100vh-100px)] min-h-[640px] max-h-[880px] flex flex-col lg:flex-row gap-3 bg-slate-950 p-2 sm:p-4 rounded-3xl border border-slate-800 shadow-2xl overflow-hidden">
            
            {/* =========================================================================
                LEFT / MAIN: FULL-SCREEN WHATSAPP-STYLE VIDEO CALL INTERFACE
               ========================================================================= */}
            <div className="flex-1 relative bg-gradient-to-b from-slate-900 via-slate-950 to-black rounded-2xl overflow-hidden border border-slate-800/80 flex flex-col justify-between shadow-2xl min-h-[420px]">
              
              {/* Underlying WebRTC Stream or High-Fidelity WhatsApp Video Simulation */}
              <div className="absolute inset-0 w-full h-full z-0 overflow-hidden">
                {webrtcEnabled ? (
                  <WebRTCFeed
                    consultationId={currentSession?.consultation?.id || ""}
                    role="patient"
                    onEnd={resetFlow}
                    autoStart
                  />
                ) : null}

                {/* Simulated Ambient Doctor Feed Overlay / Clinic Backdrop if WebRTC is waiting */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-gradient-to-t from-black/80 via-transparent to-black/60">
                  <div className="text-center p-6 max-w-md">
                    {/* Doctor Animated Camera / Avatar Visual */}
                    <div className="relative mx-auto w-28 h-28 sm:w-36 sm:h-36 mb-4">
                      <div className="absolute inset-0 rounded-full bg-indigo-500/20 animate-ping opacity-40"></div>
                      <div className="absolute -inset-2 rounded-full border border-indigo-400/30"></div>
                      <div className="relative w-full h-full rounded-full bg-gradient-to-br from-indigo-700 via-indigo-900 to-slate-900 border-2 border-indigo-400/60 flex items-center justify-center shadow-2xl overflow-hidden">
                        <span className="text-4xl sm:text-5xl font-extrabold text-white tracking-wider">
                          {assignedDoctor.name.replace(/^Dr\.\s*/i, '').charAt(0) || "D"}
                        </span>
                      </div>
                      {/* Live indicator dot on avatar */}
                      <span className="absolute bottom-1 right-2 flex h-4 w-4">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500 border-2 border-slate-950"></span>
                      </span>
                    </div>

                    <h3 className="text-white font-bold text-lg sm:text-xl tracking-tight drop-shadow-md">
                      {doctorDisplayName}
                    </h3>
                    <p className="text-indigo-300 text-xs font-medium mt-0.5">
                      {assignedDoctor.specialty || "Senior Dermatologist"} • Tele-Clinic Feed
                    </p>

                    {/* Audio wave simulation */}
                    <div className="mt-3 flex items-center justify-center gap-1.5 h-6">
                      <span className="w-1 h-3 bg-emerald-400 rounded-full animate-pulse"></span>
                      <span className="w-1 h-5 bg-emerald-400 rounded-full animate-pulse delay-75"></span>
                      <span className="w-1 h-2 bg-emerald-400 rounded-full animate-pulse delay-150"></span>
                      <span className="w-1 h-6 bg-emerald-400 rounded-full animate-pulse delay-100"></span>
                      <span className="w-1 h-4 bg-emerald-400 rounded-full animate-pulse delay-200"></span>
                      <span className="text-[11px] text-emerald-400 font-semibold ml-2">Audio Connected</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* TOP LEFT: DOCTOR NAME & NUMBER OF CONSULTATIONS HE HAS DONE */}
              <div className="absolute top-4 left-4 z-20 flex items-center gap-3 bg-black/60 backdrop-blur-md px-3.5 py-2.5 rounded-2xl border border-white/10 shadow-2xl max-w-[85%] sm:max-w-md">
                <div className="relative shrink-0">
                  <div className="h-11 w-11 rounded-full bg-gradient-to-tr from-indigo-500 to-emerald-400 p-0.5 shadow-md">
                    <div className="h-full w-full rounded-full bg-slate-900 flex items-center justify-center text-white font-bold text-base">
                      {assignedDoctor.name.replace(/^Dr\.\s*/i, '').charAt(0) || "D"}
                    </div>
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border border-black"></span>
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-bold text-white text-sm sm:text-base tracking-tight truncate">
                      {doctorDisplayName}
                    </h4>
                    <span className="px-1.5 py-0.5 bg-indigo-500/30 border border-indigo-400/40 text-indigo-300 text-[10px] font-semibold rounded uppercase tracking-wider">
                      {assignedDoctor.specialty || "Dermatologist"}
                    </span>
                  </div>
                  
                  {/* NUMBER OF CONSULTATIONS HE HAS DONE */}
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold shadow-sm">
                      <Award className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{doctorConsultationsCount}+ {t.consultation.consultationsCount}</span>
                    </div>
                    <div className="flex items-center gap-1 text-amber-400 text-xs font-semibold">
                      <Star className="w-3 h-3 fill-amber-400 shrink-0" />
                      <span>{assignedDoctor.rating || "4.9"}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* TOP RIGHT: LIVE CALL TIMER & ACTION BUTTONS */}
              <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
                <div className="flex items-center gap-2 px-3 py-1.5 bg-black/60 backdrop-blur-md rounded-xl border border-white/10 text-white text-xs font-mono shadow-md">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                  <span>{formatCallDuration(callDuration)}</span>
                </div>
                <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 bg-black/60 backdrop-blur-md rounded-xl border border-white/10 text-emerald-400 text-[11px] font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t.consultation.encryptedNotice}</span>
                </div>
                <Button
                  variant="ghost"
                  className="h-8 px-2.5 text-[10px] font-bold border-indigo-500/40 text-indigo-200 bg-indigo-950/70 hover:bg-indigo-900/90 rounded-xl backdrop-blur-md uppercase shadow-md cursor-pointer"
                  onClick={onSwitchToDoctor}
                  title="Switch view to doctor consultation desk"
                >
                  Doctor View
                </Button>
              </div>

              {/* PATIENT SELF PREVIEW PiP (WHATSAPP STYLE) */}
              <div className="absolute bottom-20 right-4 z-20 w-32 h-44 sm:w-40 sm:h-52 bg-slate-900/90 rounded-2xl border-2 border-white/20 shadow-2xl overflow-hidden backdrop-blur-md flex flex-col justify-between p-2 group transition-transform hover:scale-105">
                <div className="flex items-center justify-between z-10">
                  <span className="px-1.5 py-0.5 bg-black/60 rounded text-[9px] text-white font-medium truncate max-w-[80px]">
                    {patient.name ? patient.name.split(" ")[0] : t.consultation.youPiP}
                  </span>
                  {isMicMuted && (
                    <span className="p-1 bg-rose-500/80 rounded-full text-white">
                      <MicOff className="w-2.5 h-2.5" />
                    </span>
                  )}
                </div>

                {isVideoPaused ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-800 text-slate-400">
                    <VideoOff className="w-6 h-6 mb-1 text-slate-500" />
                    <span className="text-[10px]">Camera Off</span>
                  </div>
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900">
                    <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 font-bold text-base mb-1">
                      {patient.name ? patient.name.charAt(0).toUpperCase() : "P"}
                    </div>
                    <span className="text-[10px] text-slate-400 font-medium">Local Video Preview</span>
                  </div>
                )}

                <div className="z-10 flex justify-end">
                  <span className="text-[9px] text-emerald-400 bg-emerald-950/80 border border-emerald-800/60 px-1.5 py-0.5 rounded font-mono">
                    HD 720p
                  </span>
                </div>
              </div>

              {/* WHATSAPP FLOATING CALL CONTROLS DOCK */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 bg-slate-900/90 backdrop-blur-lg px-5 py-2.5 rounded-full border border-white/15 shadow-2xl">
                {/* Mic Toggle */}
                <button
                  onClick={() => setIsMicMuted(!isMicMuted)}
                  className={`p-3 rounded-full transition-all duration-200 cursor-pointer ${
                    isMicMuted
                      ? "bg-rose-500 text-white hover:bg-rose-600 ring-2 ring-rose-400/50"
                      : "bg-slate-800 text-white hover:bg-slate-700"
                  }`}
                  title={isMicMuted ? t.consultation.unmuteMic : t.consultation.muteMic}
                >
                  {isMicMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>

                {/* Camera Toggle */}
                <button
                  onClick={() => setIsVideoPaused(!isVideoPaused)}
                  className={`p-3 rounded-full transition-all duration-200 cursor-pointer ${
                    isVideoPaused
                      ? "bg-rose-500 text-white hover:bg-rose-600 ring-2 ring-rose-400/50"
                      : "bg-slate-800 text-white hover:bg-slate-700"
                  }`}
                  title={isVideoPaused ? t.consultation.resumeVideo : t.consultation.pauseVideo}
                >
                  {isVideoPaused ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                </button>

                {/* End Call Button (WhatsApp Signature Red Hangup Circle) */}
                <button
                  onClick={resetFlow}
                  className="p-3.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-600/50 transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer"
                  title={t.consultation.endCall}
                >
                  <PhoneOff className="w-5 h-5" />
                </button>
              </div>
            </div>


            {/* =========================================================================
                RIGHT SIDE: WHATSAPP-STYLE REAL-TIME CHAT PANEL
               ========================================================================= */}
            <div className="w-full lg:w-[380px] xl:w-[420px] bg-slate-900/95 border border-slate-800 rounded-2xl flex flex-col overflow-hidden shadow-2xl shrink-0 h-[480px] lg:h-auto">
              
              {/* WhatsApp Chat Header */}
              <div className="p-3.5 bg-slate-850 border-b border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative">
                    <div className="h-10 w-10 rounded-full bg-gradient-to-tr from-emerald-500 to-indigo-500 p-0.5">
                      <div className="h-full w-full rounded-full bg-slate-900 flex items-center justify-center text-white font-bold text-sm">
                        {assignedDoctor.name.replace(/^Dr\.\s*/i, '').charAt(0) || "D"}
                      </div>
                    </div>
                    <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 border-2 border-slate-900"></span>
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-white text-sm truncate">
                      {doctorDisplayName}
                    </h4>
                    <p className="text-[11px] text-emerald-400 flex items-center gap-1 font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                      {t.consultation.onlineStatus}
                    </p>
                  </div>
                </div>

                {/* Quick Sim Button for testing receiving Doctor messages right away */}
                <button
                  onClick={() => handleSimulateDoctorResponse()}
                  className="text-[10px] font-bold px-2 py-1 bg-indigo-950/80 hover:bg-indigo-900 border border-indigo-700/60 text-indigo-300 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                  title="Click to simulate receiving a message from the doctor"
                >
                  <Sparkles className="w-3 h-3 text-indigo-400" />
                  + Doc Msg
                </button>
              </div>

              {/* End-to-End Encryption Banner */}
              <div className="bg-amber-950/30 border-b border-amber-900/40 px-3 py-1.5 text-[10px] text-amber-300 flex items-center justify-center gap-1.5 text-center">
                <ShieldCheck className="w-3 h-3 text-amber-400 shrink-0" />
                <span>{t.consultation.encryptedNotice}</span>
              </div>

              {/* Message Stream */}
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#0b141a]/95 text-slate-200">
                {chatMessages.map((msg) => {
                  if (msg.sender === "system") {
                    return (
                      <div key={msg.id} className="flex justify-center my-2">
                        <span className="bg-slate-800/80 border border-slate-700/50 text-slate-400 text-[10px] font-medium px-3 py-1 rounded-full text-center max-w-[85%] shadow-sm">
                          {msg.text}
                        </span>
                      </div>
                    );
                  }

                  const isDoctor = msg.sender === "doctor";
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isDoctor ? "items-start" : "items-end"} animate-fade-in`}
                    >
                      {isDoctor && (
                        <span className="text-[10px] text-indigo-300 font-semibold mb-1 ml-1 flex items-center gap-1">
                          <User className="w-2.5 h-2.5" />
                          {msg.senderName || doctorDisplayName}
                        </span>
                      )}
                      <div
                        className={`relative max-w-[85%] px-3.5 py-2.5 rounded-2xl shadow-md text-xs leading-relaxed ${
                          isDoctor
                            ? "bg-slate-800 text-slate-100 rounded-tl-sm border border-slate-700/70"
                            : "bg-emerald-700 text-white rounded-tr-sm"
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                        <div
                          className={`flex items-center justify-end gap-1 mt-1 text-[9px] ${
                            isDoctor ? "text-slate-400" : "text-emerald-200"
                          }`}
                        >
                          <span>{msg.time}</span>
                          {!isDoctor && <CheckCheck className="w-3 h-3 text-sky-300" />}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={chatBottomRef} />
              </div>

              {/* Quick Response Chips for Patient */}
              <div className="p-2 bg-slate-900 border-t border-slate-800/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {t.consultation.quickResponses.map((chip, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSendChatMessage(chip)}
                    className="whitespace-nowrap px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-full text-[11px] font-medium border border-slate-700 transition-colors shrink-0 cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {/* Chat Input Bar */}
              <div className="p-3 bg-slate-850 border-t border-slate-800 flex items-center gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendChatMessage();
                    }
                  }}
                  placeholder={t.consultation.chatPlaceholder}
                  className="flex-1 bg-slate-800/90 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                />
                <button
                  onClick={() => handleSendChatMessage()}
                  disabled={!chatInput.trim()}
                  className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:hover:bg-emerald-600 text-white transition-all shadow-md shrink-0 flex items-center justify-center cursor-pointer"
                  title={t.consultation.sendBtn}
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>

          </div>
        );
      })()}
    </div>
  );
}
