import { useState, useEffect } from "react";
import { 
  Stethoscope, 
  UserRound, 
  Shield, 
  Wifi, 
  Activity, 
  ArrowRight, 
  Heart, 
  Mail, 
  Phone, 
  Cpu, 
  Radio, 
  Building2,
  Clock,
  Sparkles,
  CheckCircle2,
  Zap,
  Users
} from "lucide-react";
import { useNavigate } from "react-router-dom";

type Language = "en" | "hi" | "kn";

interface TranslationContent {
  header: {
    systemStatus: string;
    selectLanguage: string;
  };
  hero: {
    badge: string;
    title: string;
    subtitle: string;
    rolePromptTitle: string;
    rolePromptSubtitle: string;
  };
  circuitSection: {
    badge: string;
    title: string;
    desc: string;
    specs: {
      mcu: string;
      pulse: string;
      temp: string;
      cloud: string;
    };
  };
  roles: {
    doctor: {
      badge: string;
      title: string;
      subheading: string;
      desc: string;
      tags: string[];
      action: string;
    };
    patient: {
      badge: string;
      title: string;
      subheading: string;
      desc: string;
      tags: string[];
      action: string;
    };
  };
  contact: {
    title: string;
    subtitle: string;
    emailLabel: string;
    emailValue: string;
    phoneLabel: string;
    phoneValue: string;
    tollFreeLabel: string;
    tollFreeValue: string;
    hoursLabel: string;
    hoursValue: string;
  };
  footer: {
    text: string;
    subtext: string;
    adminLink: string;
  };
}

const translations: Record<Language, TranslationContent> = {
  en: {
    header: {
      systemStatus: "Live IoT Telemetry Active",
      selectLanguage: "Language",
    },
    hero: {
      badge: "IoT & AI-Driven Healthcare Framework",
      title: "Patient Health Monitoring and Diagnosis System",
      subtitle: "An integrated Internet of Things (IoT) and AI-driven healthcare platform designed for continuous physiological telemetry, real-time biomedical diagnostics, and seamless rural tele-consultations between patients and specialist physicians.",
      rolePromptTitle: "Select Portal Role",
      rolePromptSubtitle: "Choose your workspace to access the clinical console or patient suite",
    },
    circuitSection: {
      badge: "Embedded System Architecture",
      title: "Real-Time IoT Sensor & Circuit",
      desc: "ESP32 microcontroller circuit architecture interfacing multi-channel biometric sensors for continuous vital signs capture (Heart Rate, SpO₂, Core Temperature, and Blood Pressure) transmitted via secure cloud telemetry.",
      specs: {
        mcu: "ESP32 32-Bit Dual-Core MCU (2.4GHz Wi-Fi/BLE)",
        pulse: "MAX30102 High-Sensitivity Pulse Oximeter & HR Sensor",
        temp: "MLX90614 Non-Contact Infrared Medical Thermometer",
        cloud: "Real-time Low-Latency Telemetry with Sensor Trust Rating",
      },
    },
    roles: {
      doctor: {
        badge: "Physician Access",
        title: "I am a Doctor",
        subheading: "Clinical Workstation",
        desc: "Dual-stream tele-consultation video, real-time IoT patient vitals telemetry, AI diagnostic assistance, ICD-10 coding, and digital e-prescription generator.",
        tags: ["Dual-Stream HUD", "IoT Vitals Live", "AI Diagnostics", "Digital E-Rx"],
        action: "Enter Doctor Console",
      },
      patient: {
        badge: "Patient Access",
        title: "I am a Patient",
        subheading: "Tele-Consultation Hub",
        desc: "Connect directly with certified specialist doctors. Submit clinical symptoms, capture real-time biometric vitals via IoT health kiosk, and receive verified prescriptions.",
        tags: ["Symptom Intake", "Live Sensor Vitals", "Tele-Consultation", "Instant Prescription"],
        action: "Join Patient Hub",
      },
    },
    contact: {
      title: "24/7 Clinical & Technical Helpdesk",
      subtitle: "Direct assistance with tele-consultations, IoT device telemetry, or portal access.",
      emailLabel: "Official Support Email",
      emailValue: "capstone@gmail.com",
      phoneLabel: "Helpline Number",
      phoneValue: "+91 98765 43210",
      tollFreeLabel: "Toll-Free Tele-Clinic Helpline",
      tollFreeValue: "1800-425-7463 (PHMD)",
      hoursLabel: "Operating Hours",
      hoursValue: "24 Hours x 7 Days Live Support",
    },
    footer: {
      text: "Patient Health Monitoring and Diagnosis System (PHMDS)",
      subtext: "National Rural Tele-Medicine & Clinical Decision Support Architecture",
      adminLink: "Admin Dashboard",
    },
  },

  hi: {
    header: {
      systemStatus: "लाइव आईओटी टेलीमेट्री सक्रिय",
      selectLanguage: "भाषा",
    },
    hero: {
      badge: "आईओटी एवं एआई-संचालित प्राथमिक स्वास्थ्य सेवा प्रणाली",
      title: "रोगी स्वास्थ्य निगरानी एवं निदान प्रणाली",
      subtitle: "एक एकीकृत इंटरनेट ऑफ थिंग्स (IoT) और एआई-संचालित स्वास्थ्य मंच, जो निरंतर शारीरिक टेलीमेट्री, वास्तविक समय बायोमेडिकल निदान और विशेषज्ञ डॉक्टरों के साथ ग्रामीण टेली-परामर्श के लिए निर्मित है।",
      rolePromptTitle: "पोर्टल भूमिका चुनें",
      rolePromptSubtitle: "क्लिनिकल कंसोल या मरीज सूट तक पहुँचने के लिए अपना विकल्प चुनें",
    },
    circuitSection: {
      badge: "एम्बेडेड सिस्टम आर्किटेक्चर",
      title: "रियल-टाइम आईओटी सेंसर एवं सर्किट",
      desc: "मल्टी-चैनल बायोमेट्रिक सेंसर (हार्ट रेट, SpO₂, तापमान और ब्लड प्रेशर) से लैस ESP32 माइक्रोकंट्रोलर सर्किट, जो सुरक्षित क्लाउड द्वारा लाइव डेटा पहुंचाता है।",
      specs: {
        mcu: "ESP32 32-बिट डुअल-कोर MCU (2.4GHz वाई-फाई)",
        pulse: "MAX30102 पल्स ऑक्सीमीटर और हार्ट रेट सेंसर",
        temp: "MLX90614 संपर्क रहित इन्फ्रारेड मेडिकल थर्मामीटर",
        cloud: "सेंसर ट्रस्ट सत्यापन के साथ रियल-टाइम क्लाउड टेलीमेट्री",
      },
    },
    roles: {
      doctor: {
        badge: "डॉक्टर प्रवेश",
        title: "मैं एक डॉक्टर हूँ",
        subheading: "क्लिनिकल वर्कस्टेशन",
        desc: "ड्यूल-स्ट्रीम वीडियो परामर्श, लाइव आईओटी बायोमेट्रिक्स टेलीमेट्री, एआई नैदानिक सहायता, ICD-10 कोडिंग और डिजिटल ई-पर्चे के साथ डॉक्टर कंसोल में प्रवेश करें।",
        tags: ["ड्यूल-स्ट्रीम HUD", "लाइव आईओटी वाइटल्स", "एआई डायग्नोस्टिक्स", "डिजिटल ई-पर्चा"],
        action: "डॉक्टर कंसोल खोलें",
      },
      patient: {
        badge: "मरीज प्रवेश",
        title: "मैं एक मरीज हूँ",
        subheading: "मरीज टेली-परामर्श",
        desc: "विशेषज्ञ डॉक्टरों से सीधे संपर्क करें। लक्षण दर्ज करें, आईओटी कियोस्क से लाइव बायोमेट्रिक वाइटल्स मापें और तुरंत डिजिटल प्रिस्क्रिप्शन प्राप्त करें।",
        tags: ["लक्षण पंजीकरण", "लाइव सेंसर वाइटल्स", "टेली-परामर्श", "त्वरित डिजिटल पर्चा"],
        action: "मरीज परामर्श शुरू करें",
      },
    },
    contact: {
      title: "24/7 क्लिनिकल एवं तकनीकी सहायता केंद्र",
      subtitle: "टेली-परामर्श, आईओटी डिवाइस कैलिब्रेशन या क्लिनिकल पोर्टल सहायता के लिए तुरंत संपर्क करें।",
      emailLabel: "आधिकारिक सहायता ईमेल",
      emailValue: "capstone@gmail.com",
      phoneLabel: "हेल्पलाइन नंबर",
      phoneValue: "+91 98765 43210",
      tollFreeLabel: "टोल-फ्री टेली-क्लिनिक हेल्पलाइन",
      tollFreeValue: "1800-425-7463 (PHMD)",
      hoursLabel: "कार्य समय",
      hoursValue: "24 घंटे x 7 दिन निरंतर लाइव सहायता",
    },
    footer: {
      text: "रोगी स्वास्थ्य निगरानी एवं निदान प्रणाली (PHMDS)",
      subtext: "राष्ट्रीय ग्रामीण टेली-मेडिसिन एवं क्लिनिकल निर्णय सहायता आर्किटेक्चर",
      adminLink: "एडमिन डैशबोर्ड",
    },
  },

  kn: {
    header: {
      systemStatus: "ಲೈವ್ ಐಒಟಿ ಟೆಲಿಮೆಟ್ರಿ ಸಕ್ರಿಯ",
      selectLanguage: "ಭಾಷೆ",
    },
    hero: {
      badge: "ಐಒಟಿ ಮತ್ತು ಎಐ-ಚಾಲಿತ ಪ್ರಾಥಮಿಕ ಆರೋಗ್ಯ ರಕ್ಷಣೆ ವ್ಯವಸ್ಥೆ",
      title: "ರೋಗಿಯ ಆರೋಗ್ಯ ಮೇಲ್ವಿಚಾರಣೆ ಮತ್ತು ರೋಗನಿರ್ಣಯ ವ್ಯವಸ್ಥೆ",
      subtitle: "ನಿರಂತರ ಶಾರೀರಿಕ ಟೆಲಿಮೆಟ್ರಿ, ನೈಜ-ಸಮಯದ ಬಯೋಮೆಡಿಕಲ್ ರೋಗನಿರ್ಣಯ ಮತ್ತು ತಜ್ಞ ವೈದ್ಯರೊಂದಿಗೆ ನೇರ ಗ್ರಾಮೀಣ ಟೆಲಿ-ಸಮಾಲೋಚನೆಗಾಗಿ ವಿನ್ಯಾಸಗೊಳಿಸಲಾದ ಸುಧಾರಿತ IoT ಮತ್ತು AI ಆರೋಗ್ಯ ವೇದಿಕೆ.",
      rolePromptTitle: "ಪೋರ್ಟಲ್ ಪಾತ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ",
      rolePromptSubtitle: "ಕ್ಲಿನಿಕಲ್ ಕನ್ಸೋಲ್ ಅಥವಾ ರೋಗಿಯ ಸಮಾಲೋಚನೆ ಪ್ರವೇಶಿಸಲು ಆಯ್ಕೆಮಾಡಿ",
    },
    circuitSection: {
      badge: "ಎಂಬೆಡೆಡ್ ಸಿಸ್ಟಮ್ ಆರ್ಕಿಟೆಕ್ಚರ್",
      title: "ನೈಜ-ಸಮಯದ ಐಒಟಿ ಸಂವೇದಕ ಮತ್ತು ಸರ್ಕ್ಯೂಟ್",
      desc: "ನಾಡಿಬಡಿತ, ರಕ್ತದ ಆಮ್ಲಜನಕ (SpO₂), ತಾಪಮಾನ ಮತ್ತು ರಕ್ತದೊತ್ತಡವನ್ನು ನಿರಂತರವಾಗಿ ಅಳೆದು ವೈದ್ಯರ ಕನ್ಸೋಲ್‌ಗೆ ಕಳುಹಿಸುವ ESP32 ಮೈಕ್ರೋಕಂಟ್ರೋಲರ್ ಸರ್ಕ್ಯೂಟ್ ವಿನ್ಯಾಸ.",
      specs: {
        mcu: "ESP32 32-ಬಿಟ್ ಡ್ಯುಯಲ್-ಕೋರ್ MCU (2.4GHz ವೈ-ಫೈ)",
        pulse: "MAX30102 ಹೈ-ಸೆನ್ಸಿಟಿವಿಟಿ ಪಲ್ಸ್ ಆಕ್ಸಿಮೀಟರ್ & HR ಸೆನ್ಸರ್",
        temp: "MLX90614 ಸಂಪರ್ಕರಹಿತ ಇನ್‌ಫ್ರಾರೆಡ್ ಥರ್ಮಾಮೀಟರ್",
        cloud: "ಸೆನ್ಸರ್ ಟ್ರಸ್ಟ್ ಸ್ಕೋರ್‌ನೊಂದಿಗೆ ನೈಜ-ಸಮಯದ ಕ್ಲೌಡ್ ಟೆಲಿಮೆಟ್ರಿ",
      },
    },
    roles: {
      doctor: {
        badge: "ವೈದ್ಯರ ಪ್ರವೇಶ",
        title: "ನಾನು ವೈದ್ಯ",
        subheading: "ಕ್ಲಿನಿಕಲ್ ವರ್ಕ್‌ಸ್ಟೇಷನ್",
        desc: "ಡ್ಯುಯಲ್-ಸ್ಟ್ರೀಮ್ ವೀಡಿಯೊ ಸಮಾಲೋಚನೆ, ನೈಜ-ಸಮಯದ ಐಒಟಿ ವೈಟಲ್ಸ್ ಮೇಲ್ವಿಚಾರಣೆ, ಎಐ ರೋಗನಿರ್ಣಯ ಬೆಂಬಲ, ICD-10 ಕೋಡಿಂಗ್ ಮತ್ತು ಡಿಜಿಟಲ್ ಇ-ಪ್ರಿಸ್ಕ್ರಿಪ್ಷನ್ ನಿರ್ವಹಣೆ.",
        tags: ["ಡ್ಯುಯಲ್-ಸ್ಟ್ರೀಮ್ HUD", "ಲೈವ್ ಐಒಟಿ ವೈಟಲ್ಸ್", "ಎಐ ರೋಗನಿರ್ಣಯ", "ಡಿಜಿಟಲ್ ಇ-ಪ್ರಿಸ್ಕ್ರಿಪ್ಷನ್"],
        action: "ವೈದ್ಯರ ಕನ್ಸೋಲ್‌ಗೆ ಪ್ರವೇಶಿಸಿ",
      },
      patient: {
        badge: "ರೋಗಿಯ ಪ್ರವೇಶ",
        title: "ನಾನು ರೋಗಿ",
        subheading: "ಟೆಲಿ-ಸಮಾಲೋಚನಾ ಕೇಂದ್ರ",
        desc: "ತಜ್ಞ ವೈದ್ಯರೊಂದಿಗೆ ನೇರವಾಗಿ ಸಮಾಲೋಚಿಸಿ. ರೋಗಲಕ್ಷಣಗಳನ್ನು ನಮೂದಿಸಿ, ಐಒಟಿ ಕಿಯೋಸ್ಕ್ ಮೂಲಕ ಲೈವ್ ಬಯೋಮೆಟ್ರಿಕ್ ವೈಟಲ್ಸ್ ಅಳೆಯಿರಿ ಮತ್ತು ಪರಿಶೀಲಿಸಿದ ಡಿಜಿಟಲ್ ಪ್ರಿಸ್ಕ್ರಿಪ್ಷನ್ ಪಡೆಯಿರಿ.",
        tags: ["ರೋಗಲಕ್ಷಣ ದಾಖಲೆ", "ಲೈವ್ ಸಂವೇದಕ ವೈಟಲ್ಸ್", "ಟೆಲಿ-ಸಮಾಲೋಚನೆ", "ತ್ವರಿತ ಡಿಜಿಟಲ್ ಚೀಟಿ"],
        action: "ರೋಗಿಯ ಕೇಂದ್ರಕ್ಕೆ ಸೇರಿ",
      },
    },
    contact: {
      title: "24/7 ಕ್ಲಿನಿಕಲ್ ಮತ್ತು ತಾಂತ್ರಿಕ ಸಹಾಯವಾಣಿ",
      subtitle: "ಟೆಲಿ-ಸಮಾಲೋಚನೆ, ಐಒಟಿ ಸಾಧನ ಮಾಪನಾಂಕ ನಿರ್ಣಯ ಅಥವಾ ಪೋರ್ಟಲ್ ಪ್ರವೇಶಕ್ಕೆ ತಕ್ಷಣದ ಸಹಾಯ ಪಡೆಯಿರಿ.",
      emailLabel: "ಅಧಿಕೃತ ಬೆಂಬಲ ಇಮೇಲ್",
      emailValue: "capstone@gmail.com",
      phoneLabel: "ಸಹಾಯವಾಣಿ ಸಂಖ್ಯೆ",
      phoneValue: "+91 98765 43210",
      tollFreeLabel: "ಉಚಿತ ಟೆಲಿ-ಕ್ಲಿನಿಕ್ ಸಹಾಯವಾಣಿ",
      tollFreeValue: "1800-425-7463 (PHMD)",
      hoursLabel: "ಕಾರ್ಯನಿರ್ವಹಣೆಯ ಸಮಯ",
      hoursValue: "24 ಗಂಟೆಗಳು x 7 ದಿನಗಳು ಲೈವ್ ಬೆಂಬಲ",
    },
    footer: {
      text: "ರೋಗಿಯ ಆರೋಗ್ಯ ಮೇಲ್ವಿಚಾರಣೆ ಮತ್ತು ರೋಗನಿರ್ಣಯ ವ್ಯವಸ್ಥೆ (PHMDS)",
      subtext: "ರಾಷ್ಟ್ರೀಯ ಗ್ರಾಮೀಣ ಟೆಲಿ-ಮೆಡಿಸಿನ್ ಮತ್ತು ಕ್ಲಿನಿಕಲ್ ನಿರ್ಧಾರ ಬೆಂಬಲ ಆರ್ಕಿಟೆಕ್ಚರ್",
      adminLink: "ಅಡ್ಮಿನ್ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
    },
  },
};

const languageLabels: Record<Language, { label: string; native: string; flag: string }> = {
  en: { label: "English", native: "English", flag: "🇬🇧" },
  hi: { label: "Hindi", native: "हिन्दी", flag: "🇮🇳" },
  kn: { label: "Kannada", native: "ಕನ್ನಡ", flag: "🇮🇳" },
};

export default function LandingPage() {
  const navigate = useNavigate();
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem("phmds_language");
    if (saved === "hi" || saved === "kn" || saved === "en") return saved;
    return "en";
  });

  useEffect(() => {
    localStorage.setItem("phmds_language", lang);
  }, [lang]);

  const t = translations[lang];

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-stone-900 relative selection:bg-orange-500/20 selection:text-orange-950 font-sans overflow-x-hidden">
      
      {/* Warm Ambient Cream & Soft Orange Lighting */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-40 -left-40 w-[350px] sm:w-[550px] h-[350px] sm:h-[550px] bg-orange-200/30 rounded-full blur-[100px] sm:blur-[140px]" />
        <div className="absolute top-1/3 -right-40 w-[350px] sm:w-[600px] h-[350px] sm:h-[600px] bg-amber-100/50 rounded-full blur-[110px] sm:blur-[160px]" />
        <div className="absolute -bottom-40 left-1/3 w-[350px] sm:w-[650px] h-[350px] sm:h-[650px] bg-orange-100/40 rounded-full blur-[110px] sm:blur-[150px]" />
        {/* Subtle dot pattern */}
        <div 
          className="absolute inset-0 opacity-[0.22]" 
          style={{
            backgroundImage: "radial-gradient(circle at 1px 1px, #ea580c 1px, transparent 0)",
            backgroundSize: "28px 28px"
          }} 
        />
      </div>

      <div className="relative z-10 flex flex-col min-h-screen">
        
        {/* TOP NAVIGATION BAR */}
        <header className="sticky top-0 z-50 backdrop-blur-xl bg-[#FFFDF9]/90 border-b border-orange-100 shadow-xs">
          <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-2">
            
            {/* Logo and System Subtitle */}
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-orange-500 via-amber-500 to-orange-600 flex items-center justify-center text-white shadow-md shadow-orange-500/25 ring-2 ring-orange-400/30 shrink-0">
                <Heart className="w-5 h-5 sm:w-6 sm:h-6 fill-white/20" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="text-lg sm:text-xl font-black tracking-tight text-stone-900">PHMDS</span>
                  <span className="px-2 py-0.5 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider rounded-md bg-orange-100 text-orange-700 border border-orange-200">
                    v1.0
                  </span>
                </div>
                <p className="text-[10px] sm:text-xs text-stone-500 font-medium truncate hidden xs:block sm:block">
                  Patient Health Monitoring & Diagnosis
                </p>
              </div>
            </div>

            {/* Right: Language Selector */}
            <div className="flex items-center shrink-0">
              <div className="flex items-center p-0.5 sm:p-1 bg-white border border-orange-200 rounded-lg sm:rounded-xl shadow-xs">
                {(["en", "hi", "kn"] as Language[]).map((l) => (
                  <button
                    key={l}
                    onClick={() => setLang(l)}
                    className={`px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs font-bold rounded-md sm:rounded-lg transition-all duration-200 flex items-center gap-1 cursor-pointer min-h-[36px] sm:min-h-[38px] ${
                      lang === l
                        ? "bg-gradient-to-r from-orange-500 to-amber-600 text-white shadow-sm shadow-orange-500/25"
                        : "text-stone-600 hover:text-orange-600 hover:bg-orange-50/70"
                    }`}
                    title={languageLabels[l].label}
                  >
                    <span className="text-xs sm:text-sm leading-none">{languageLabels[l].flag}</span>
                    <span>{languageLabels[l].native}</span>
                  </button>
                ))}
              </div>
            </div>

          </div>
        </header>

        {/* MAIN BODY: HORIZONTAL DESKTOP / ADAPTIVE MOBILE LAYOUT */}
        <main className="flex-1 max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-6 sm:py-10">
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-start">
            
            {/* ============================================================ */}
            {/* LEFT COLUMN: TITLE, CONTEXT, LIVE STATUS & CONTACT HELPDESK */}
            {/* ============================================================ */}
            <div className="lg:col-span-5 flex flex-col space-y-5 sm:space-y-6">
              
              {/* Main Branding Card */}
              <div className="bg-white/90 backdrop-blur-md rounded-2xl sm:rounded-3xl border-2 border-orange-200/80 p-5 sm:p-8 shadow-lg shadow-orange-950/5">
                
                {/* Category Badge */}
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100/90 border border-orange-200 text-orange-800 mb-3.5 shadow-xs">
                  <Sparkles className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-bold tracking-wide">
                    {t.hero.badge}
                  </span>
                </div>

                {/* Main System Title (Left-aligned) */}
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-stone-900 tracking-tight leading-[1.18] mb-3 sm:mb-4">
                  <span className="bg-gradient-to-r from-orange-600 via-amber-600 to-orange-700 bg-clip-text text-transparent">
                    {t.hero.title}
                  </span>
                </h1>

                {/* Biomedical & IoT Description Context */}
                <p className="text-stone-600 text-xs sm:text-sm leading-relaxed mb-5 font-normal">
                  {t.hero.subtitle}
                </p>

                {/* Real-Time Telemetry Status Pill */}
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] sm:text-xs font-semibold">
                  <Activity className="w-3.5 h-3.5 text-emerald-600 animate-pulse shrink-0" />
                  <span>{t.header.systemStatus}</span>
                </div>

              </div>

              {/* Contact & Helpdesk Card */}
              <div className="bg-gradient-to-br from-orange-600 via-amber-600 to-orange-700 rounded-2xl sm:rounded-3xl p-5 sm:p-7 text-white shadow-xl shadow-orange-600/20 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-36 h-36 bg-white/10 rounded-bl-full pointer-events-none" />

                <div className="relative z-10">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-black uppercase tracking-wider mb-2.5">
                    <Clock className="w-3 h-3" />
                    <span>{t.contact.hoursValue}</span>
                  </div>

                  <h3 className="text-base sm:text-xl font-black tracking-tight mb-1">
                    {t.contact.title}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-orange-100 mb-4 sm:mb-5 leading-relaxed font-normal">
                    {t.contact.subtitle}
                  </p>

                  <div className="space-y-2.5 sm:space-y-3">
                    {/* Support Email */}
                    <a 
                      href="mailto:capstone@gmail.com"
                      className="p-2.5 sm:p-3 rounded-xl bg-white/15 backdrop-blur-md border border-white/20 hover:bg-white/25 active:scale-[0.99] transition-all flex items-center gap-3 group min-h-[44px]"
                    >
                      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-white text-orange-600 flex items-center justify-center font-black shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                        <Mail className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[9px] sm:text-[10px] font-bold text-orange-200 uppercase tracking-wider block">
                          {t.contact.emailLabel}
                        </span>
                        <span className="text-xs sm:text-sm font-black text-white truncate block underline decoration-white/40">
                          {t.contact.emailValue}
                        </span>
                      </div>
                    </a>

                    {/* Support Phone */}
                    <a 
                      href="tel:+919876543210"
                      className="p-2.5 sm:p-3 rounded-xl bg-white/15 backdrop-blur-md border border-white/20 hover:bg-white/25 active:scale-[0.99] transition-all flex items-center gap-3 group min-h-[44px]"
                    >
                      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-white text-amber-600 flex items-center justify-center font-black shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                        <Phone className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[9px] sm:text-[10px] font-bold text-orange-200 uppercase tracking-wider block">
                          {t.contact.phoneLabel}
                        </span>
                        <span className="text-xs sm:text-sm font-black text-white truncate block">
                          {t.contact.phoneValue}
                        </span>
                      </div>
                    </a>
                  </div>

                </div>
              </div>

            </div>

            {/* ============================================================ */}
            {/* RIGHT COLUMN: PORTAL ROLES & REAL-TIME CIRCUIT SYSTEM LAYOUT */}
            {/* ============================================================ */}
            <div className="lg:col-span-7 flex flex-col space-y-5 sm:space-y-6">
              
              {/* Header for Roles */}
              <div>
                <h2 className="text-lg sm:text-xl font-black text-stone-900 tracking-tight flex items-center gap-2">
                  <Users className="w-4.5 h-4.5 text-orange-600 shrink-0" />
                  {t.hero.rolePromptTitle}
                </h2>
                <p className="text-[11px] sm:text-xs text-stone-500 mt-0.5">
                  {t.hero.rolePromptSubtitle}
                </p>
              </div>

              {/* 2-Column Role Cards Layout */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                
                {/* 1. DOCTOR ROLE CARD */}
                <div
                  onClick={() => navigate("/doctor")}
                  className="group relative rounded-2xl border-2 border-orange-200/90 bg-white/95 backdrop-blur-md p-4 sm:p-6 flex flex-col justify-between transition-all duration-300 hover:border-orange-500 hover:shadow-xl hover:shadow-orange-500/15 hover:-translate-y-1 active:scale-[0.99] cursor-pointer shadow-md shadow-orange-950/5 overflow-hidden"
                >
                  <div className="absolute top-0 right-0 w-28 sm:w-32 h-28 sm:h-32 bg-gradient-to-bl from-orange-100/70 to-transparent rounded-bl-full pointer-events-none transition-transform group-hover:scale-110" />

                  <div>
                    {/* Badge & Icon */}
                    <div className="flex items-center justify-between mb-3.5">
                      <span className="px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider bg-orange-100 text-orange-800 border border-orange-200 flex items-center gap-1">
                        <Shield className="w-3 h-3 text-orange-600" />
                        {t.roles.doctor.badge}
                      </span>
                      <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-tr from-orange-600 to-amber-600 flex items-center justify-center text-white shadow-md shadow-orange-500/30 group-hover:scale-105 transition-all">
                        <Stethoscope className="w-5 h-5 sm:w-5.5 sm:h-5.5" />
                      </div>
                    </div>

                    <h3 className="text-base sm:text-lg font-black text-stone-900 mb-0.5 tracking-tight group-hover:text-orange-600 transition-colors">
                      {t.roles.doctor.title}
                    </h3>
                    <p className="text-[10px] sm:text-[11px] font-bold text-orange-600/90 uppercase tracking-wider mb-2">
                      {t.roles.doctor.subheading}
                    </p>
                    <p className="text-xs text-stone-600 leading-relaxed mb-3.5 font-normal">
                      {t.roles.doctor.desc}
                    </p>

                    {/* Tags */}
                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {t.roles.doctor.tags.map((tag, idx) => (
                        <span 
                          key={idx} 
                          className="text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-md bg-orange-50 text-orange-900 border border-orange-200/80"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* CTA */}
                  <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                    <span className="text-[10px] font-bold text-stone-400">UID: DR-4192</span>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-orange-600 to-amber-600 group-hover:from-orange-500 group-hover:to-amber-500 text-white text-[11px] sm:text-xs font-bold shadow-md shadow-orange-600/25 transition-all group-hover:gap-2">
                      <span>{t.roles.doctor.action}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </div>

                {/* 2. PATIENT ROLE CARD */}
                <div
                  onClick={() => navigate("/patient")}
                  className="group relative rounded-2xl border-2 border-amber-200/90 bg-white/95 backdrop-blur-md p-4 sm:p-6 flex flex-col justify-between transition-all duration-300 hover:border-amber-500 hover:shadow-xl hover:shadow-amber-500/15 hover:-translate-y-1 active:scale-[0.99] cursor-pointer shadow-md shadow-amber-950/5 overflow-hidden"
                >
                  <div className="absolute top-0 right-0 w-28 sm:w-32 h-28 sm:h-32 bg-gradient-to-bl from-amber-100/70 to-transparent rounded-bl-full pointer-events-none transition-transform group-hover:scale-110" />

                  <div>
                    {/* Badge & Icon */}
                    <div className="flex items-center justify-between mb-3.5">
                      <span className="px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-200 flex items-center gap-1">
                        <Heart className="w-3 h-3 text-amber-600" />
                        {t.roles.patient.badge}
                      </span>
                      <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-tr from-amber-600 to-orange-500 flex items-center justify-center text-white shadow-md shadow-amber-500/30 group-hover:scale-105 transition-all">
                        <UserRound className="w-5 h-5 sm:w-5.5 sm:h-5.5" />
                      </div>
                    </div>

                    <h3 className="text-base sm:text-lg font-black text-stone-900 mb-0.5 tracking-tight group-hover:text-amber-700 transition-colors">
                      {t.roles.patient.title}
                    </h3>
                    <p className="text-[10px] sm:text-[11px] font-bold text-amber-700/90 uppercase tracking-wider mb-2">
                      {t.roles.patient.subheading}
                    </p>
                    <p className="text-xs text-stone-600 leading-relaxed mb-3.5 font-normal">
                      {t.roles.patient.desc}
                    </p>

                    {/* Tags */}
                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {t.roles.patient.tags.map((tag, idx) => (
                        <span 
                          key={idx} 
                          className="text-[9px] sm:text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-950 border border-amber-200/80"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* CTA */}
                  <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                    <span className="text-[10px] font-bold text-stone-400">OTP Auth</span>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-600 to-orange-600 group-hover:from-amber-500 group-hover:to-orange-500 text-white text-[11px] sm:text-xs font-bold shadow-md shadow-amber-600/25 transition-all group-hover:gap-2">
                      <span>{t.roles.patient.action}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </div>

              </div>

              {/* SINGLE INTEGRATED CIRCUIT & HARDWARE SYSTEM LAYOUT (RIGHT) */}
              <div className="rounded-2xl sm:rounded-3xl bg-white/95 border-2 border-orange-200/80 p-4 sm:p-7 shadow-xl shadow-orange-950/5">
                
                {/* Circuit Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5 sm:mb-4">
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider bg-orange-100 text-orange-800 border border-orange-200 inline-block mb-1">
                      {t.circuitSection.badge}
                    </span>
                    <h3 className="text-base sm:text-lg font-black text-stone-900 tracking-tight">
                      {t.circuitSection.title}
                    </h3>
                  </div>
                  <div className="self-start sm:self-auto flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 sm:py-1 rounded-full border border-emerald-200">
                    <Radio className="w-3 h-3 text-emerald-600 animate-pulse" />
                    <span>I2C Sensors Active</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 items-center">
                  
                  {/* Circuit Image */}
                  <div className="md:col-span-5">
                    <div className="relative rounded-xl sm:rounded-2xl overflow-hidden border border-orange-200 shadow-md bg-stone-900 group">
                      <img 
                        src="https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=700&q=80" 
                        alt="IoT Biomedical Circuit and Sensor Controller" 
                        className="w-full h-36 sm:h-44 object-cover group-hover:scale-105 transition-transform duration-500 opacity-90"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent flex flex-col justify-between p-2 sm:p-2.5">
                        <span className="self-start px-2 py-0.5 rounded bg-orange-600/90 text-white text-[9px] sm:text-[10px] font-black uppercase tracking-wider flex items-center gap-1 backdrop-blur-xs">
                          <Cpu className="w-3 h-3" /> ESP32 Edge Core
                        </span>

                        <div className="bg-stone-900/90 backdrop-blur-md rounded-lg p-1.5 sm:p-2 border border-stone-700 text-[9px] sm:text-[10px] text-stone-200 font-bold space-y-0.5">
                          <div className="flex justify-between">
                            <span>MAX30102 Oximeter</span>
                            <span className="text-emerald-400">99% SpO₂</span>
                          </div>
                          <div className="flex justify-between">
                            <span>MLX90614 Temp</span>
                            <span className="text-amber-400">98.6 °F</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Specification Bullets */}
                  <div className="md:col-span-7 space-y-1.5 sm:space-y-2">
                    <div className="flex items-start gap-2 p-2 rounded-lg sm:rounded-xl bg-orange-50/70 border border-orange-100">
                      <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-orange-600 shrink-0 mt-0.5" />
                      <span className="text-[11px] sm:text-xs font-semibold text-stone-800">{t.circuitSection.specs.mcu}</span>
                    </div>
                    <div className="flex items-start gap-2 p-2 rounded-lg sm:rounded-xl bg-orange-50/70 border border-orange-100">
                      <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-orange-600 shrink-0 mt-0.5" />
                      <span className="text-[11px] sm:text-xs font-semibold text-stone-800">{t.circuitSection.specs.pulse}</span>
                    </div>
                    <div className="flex items-start gap-2 p-2 rounded-lg sm:rounded-xl bg-orange-50/70 border border-orange-100">
                      <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-orange-600 shrink-0 mt-0.5" />
                      <span className="text-[11px] sm:text-xs font-semibold text-stone-800">{t.circuitSection.specs.temp}</span>
                    </div>
                    <div className="flex items-start gap-2 p-2 rounded-lg sm:rounded-xl bg-orange-50/70 border border-orange-100">
                      <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-orange-600 shrink-0 mt-0.5" />
                      <span className="text-[11px] sm:text-xs font-semibold text-stone-800">{t.circuitSection.specs.cloud}</span>
                    </div>
                  </div>

                </div>

              </div>

            </div>

          </div>

        </main>

        {/* FOOTER */}
        <footer className="border-t border-orange-200/80 bg-white/95 py-5 sm:py-6 px-3.5 sm:px-8 mt-auto">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4">
            
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-orange-100 border border-orange-300 flex items-center justify-center text-orange-600 font-bold shrink-0">
                <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-orange-500/20" />
              </div>
              <div>
                <p className="text-[11px] sm:text-xs font-bold text-stone-800">
                  {t.footer.text}
                </p>
                <p className="text-[10px] sm:text-[11px] text-stone-500">
                  {t.footer.subtext} • Support: <span className="font-semibold text-orange-600">capstone@gmail.com</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-4 text-[11px] sm:text-xs font-bold text-stone-600">
              <button 
                onClick={() => navigate("/admin")} 
                className="hover:text-orange-600 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <Building2 className="w-3.5 h-3.5 text-orange-500" />
                <span>{t.footer.adminLink}</span>
              </button>
              <span className="text-stone-300">•</span>
              <span>Helpline: +91 98765 43210</span>
            </div>

          </div>
        </footer>

      </div>
    </div>
  );
}
