export type Language = "en" | "hi" | "kn";

export interface PatientTranslations {
  // Common / Header
  common: {
    systemTitle: string;
    systemSubtitle: string;
    portalTitle: string;
    portalSubtitle: string;
    rbacNotice: string;
    backToHome: string;
    logOut: string;
    sessionActive: string;
    selectLanguage: string;
    yes: string;
    no: string;
    notSure: string;
    cancel: string;
    submit: string;
    next: string;
    back: string;
    skip: string;
    complete: string;
    inProgress: string;
    detected: string;
    detecting: string;
    runningLocation: string;
  };

  // Auth / Login Page
  auth: {
    title: string;
    subtitle: string;
    phoneLabel: string;
    phonePlaceholder: string;
    sendOtpBtn: string;
    sendingOtp: string;
    skipOtpBtn: string;
    smsDispatchedTitle: string;
    smsDispatchedDesc: string;
    smsDispatchedSub: string;
    enterOtpLabel: string;
    verifyOtpBtn: string;
    verifying: string;
    changePhone: string;
    securityNote: string;
  };

  // Welcome Screen
  welcome: {
    title: string;
    subtitle: string;
    newPatientTitle: string;
    newPatientDesc: string;
    existingPatientTitle: string;
    existingPatientDesc: string;
  };

  // Patient Lookup
  lookup: {
    title: string;
    subtitle: string;
    placeholder: string;
    searchBtn: string;
    skipToNewBtn: string;
    notFoundError: string;
  };

  // Existing Patient Found
  existingFound: {
    title: string;
    subtitle: string;
    nameLabel: string;
    idLabel: string;
    ageGenderLabel: string;
    locationLabel: string;
    yearsOld: string;
    prevConsultationTitle: string;
    visitDate: string;
    diagnosisLabel: string;
    affectedAreaLabel: string;
    treatmentLabel: string;
    noHistory: string;
    outcomeQuestion: string;
    better: string;
    same: string;
    worse: string;
  };

  // AI Conversational Intake
  aiIntake: {
    assistantTitle: string;
    contextFollowUp: string;
    generalFollowUp: string;
    answeredOfFive: string;
    doctorSharingNotice: string;
    aiBadge: string;
    aiThinking: string;
    tapToAnswer: string;
    tapBestAnswer: string;
    typeAnswerPlaceholder: string;
    skipQuestion: string;
    intakeCompleteBanner: string;
    proceedToSummary: string;
    skipToSummary: string;
    scales: {
      muchBetter: string;
      better: string;
      same: string;
      worse: string;
      muchWorse: string;
    };
    greetings: {
      better: string;
      same: string;
      worse: string;
    };
    wrapUpText: string;
  };

  // New Patient Form
  registration: {
    title: string;
    subtitle: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    ageLabel: string;
    agePlaceholder: string;
    genderLabel: string;
    genderMale: string;
    genderFemale: string;
    genderOther: string;
    phoneLabel: string;
    phonePlaceholder: string;
    languageLabel: string;
    languagePlaceholder: string;
    villageLabel: string;
    villagePlaceholder: string;
    districtLabel: string;
    districtPlaceholder: string;
    continueBtn: string;
  };

  // Intake Wizard
  wizard: {
    stepRegionTitle: string;
    stepRegionSubtitle: string;
    quickProfilesTitle: string;
    quickProfilesSubtitle: string;
    stepDurationTitle: string;
    stepDurationSubtitle: string;
    stepDurationQuestion: string;
    continueBtn: string;
    proceedToMatching: string;
    selectedAreas: string;
    durationSelected: string;
    profiles: {
      headNeck: string;
      upperLimbs: string;
      torso: string;
      lowerLimbs: string;
      fullBody: string;
    };
    bodyParts: {
      face: string;
      scalp: string;
      neck: string;
      chest: string;
      back: string;
      arms: string;
      hands: string;
      legs: string;
      feet: string;
    };
    durations: {
      lessThanWeek: string;
      oneToTwoWeeks: string;
      oneMonth: string;
      threeMonthsPlus: string;
      chronic: string;
    };
  };

  // Summary Screen
  summary: {
    title: string;
    subtitle: string;
    patientProfile: string;
    intakeSummary: string;
    affectedRegions: string;
    duration: string;
    aiFollowUpNotes: string;
    locationRiskAssessment: string;
    proceedToMatchingBtn: string;
    editIntakeBtn: string;
  };

  // Doctor Matching
  matching: {
    title: string;
    subtitle: string;
    findingSpecialist: string;
    matchedSuccess: string;
    matchScore: string;
    startConsultationBtn: string;
    yearsExp: string;
    consultationsDone: string;
  };

  // Video Consultation Room
  consultation: {
    liveDoctor: string;
    consultationsCount: string;
    experience: string;
    encryptedNotice: string;
    muteMic: string;
    unmuteMic: string;
    pauseVideo: string;
    resumeVideo: string;
    endCall: string;
    chatTitle: string;
    onlineStatus: string;
    chatPlaceholder: string;
    sendBtn: string;
    quickResponses: string[];
    connectingDoctor: string;
    youPiP: string;
  };
}

export const patientTranslations: Record<Language, PatientTranslations> = {
  en: {
    common: {
      systemTitle: "PHMDS Patient Portal",
      systemSubtitle: "Rural Tele-Clinic Operating Desk • PHMDS Interface",
      portalTitle: "Patient Portal",
      portalSubtitle: "Rural Tele-Clinic Operating Desk • PHMDS Interface",
      rbacNotice: "RBAC: Patient • Own Data Only",
      backToHome: "Back to Home",
      logOut: "Log Out",
      sessionActive: "Session Active",
      selectLanguage: "Language",
      yes: "Yes",
      no: "No",
      notSure: "Not sure",
      cancel: "Cancel",
      submit: "Submit",
      next: "Next",
      back: "Back",
      skip: "Skip",
      complete: "Complete",
      inProgress: "In Progress",
      detected: "Detect",
      detecting: "Detecting...",
      runningLocation: "Running Location",
    },
    auth: {
      title: "PHMDS Patient Portal",
      subtitle: "PRIMARY HEALTHCARE MEDICAL DECISION SUPPORT SYSTEM",
      phoneLabel: "Phone Number",
      phonePlaceholder: "Enter 10-digit phone number",
      sendOtpBtn: "Send SMS OTP via Firebase",
      sendingOtp: "Requesting Firebase SMS...",
      skipOtpBtn: "Continue to Patient Details (Skip OTP for now) →",
      smsDispatchedTitle: "SMS Verification Dispatched",
      smsDispatchedDesc: "A 6-digit verification code was sent to the SIM card of",
      smsDispatchedSub: "Please check the SMS inbox on your mobile phone and enter the 6-digit code below.",
      enterOtpLabel: "Enter 6-Digit SMS Code",
      verifyOtpBtn: "Verify SMS Code & Login",
      verifying: "Verifying with Firebase...",
      changePhone: "← Change phone number / Resend SMS",
      securityNote: "Phone numbers are securely verified and stored directly in your Firebase Cloud Firestore database.",
    },
    welcome: {
      title: "Consultation Dashboard",
      subtitle: "Welcome to the Patient Health Monitoring & Diagnosis System. Register a new patient arriving at the kiosk or retrieve an existing profile.",
      newPatientTitle: "New Patient Registration",
      newPatientDesc: "Initiate a brand new medical record and dynamic intake.",
      existingPatientTitle: "Existing Patient Profile",
      existingPatientDesc: "Retrieve longitudinal patient records via ID, Phone, or Aadhaar.",
    },
    lookup: {
      title: "Patient Database Search",
      subtitle: "Search by ID, Phone, or Aadhaar number",
      placeholder: "PAT-001 or phone number",
      searchBtn: "Search Records",
      skipToNewBtn: "Skip to New Registration",
      notFoundError: "No patient record found matching that criteria. Please check or register as a new patient.",
    },
    existingFound: {
      title: "Matching Profile Verified",
      subtitle: "Record successfully loaded from PHMDS Local Registry",
      nameLabel: "Patient Name",
      idLabel: "Patient ID",
      ageGenderLabel: "Age & Gender",
      locationLabel: "Location",
      yearsOld: "years",
      prevConsultationTitle: "Previous Consultation Memory",
      visitDate: "Visit Date",
      diagnosisLabel: "Diagnosis",
      affectedAreaLabel: "Affected Area",
      treatmentLabel: "Prescribed Treatment",
      noHistory: "No previous consultation details found. Creating fresh session context.",
      outcomeQuestion: "Did the skin symptoms improve since the last visit?",
      better: "Yes, Better",
      same: "About Same",
      worse: "No, Worse",
    },
    aiIntake: {
      assistantTitle: "AI Health Intake Assistant",
      contextFollowUp: "Contextual follow-up for",
      generalFollowUp: "Smart follow-up questionnaire — general health",
      answeredOfFive: "answered",
      doctorSharingNotice: "Your answers are being shared with your assigned doctor in real-time so they can prepare before the call.",
      aiBadge: "PHMDS Health AI",
      aiThinking: "AI is thinking...",
      tapToAnswer: "Tap to answer:",
      tapBestAnswer: "Tap the best answer:",
      typeAnswerPlaceholder: "Type your answer here...",
      skipQuestion: "Skip this question",
      intakeCompleteBanner: "Intake complete! Your doctor has received all your answers.",
      proceedToSummary: "Proceed to Summary",
      skipToSummary: "Skip remaining questions and go to summary →",
      scales: {
        muchBetter: "1 – Much Better",
        better: "2 – Better",
        same: "3 – Same",
        worse: "4 – Worse",
        muchWorse: "5 – Much Worse",
      },
      greetings: {
        better: "getting better 🎉",
        same: "about the same 😐",
        worse: "getting worse 😟",
      },
      wrapUpText: "Thank you! I have everything I need. Your answers have been sent to your doctor. You can now proceed to confirm the consultation. 🩺",
    },
    registration: {
      title: "New Patient Registration",
      subtitle: "Record demographic details of incoming patient",
      fullNameLabel: "Full Name *",
      fullNamePlaceholder: "Enter Full Name",
      ageLabel: "Age (Years) *",
      agePlaceholder: "Enter Age",
      genderLabel: "Gender",
      genderMale: "Male",
      genderFemale: "Female",
      genderOther: "Other",
      phoneLabel: "Phone Number",
      phonePlaceholder: "10-digit mobile number",
      languageLabel: "Preferred Language",
      languagePlaceholder: "Select language",
      villageLabel: "Village / Town",
      villagePlaceholder: "Enter Village",
      districtLabel: "District",
      districtPlaceholder: "Enter District",
      continueBtn: "Continue to Symptom Intake",
    },
    wizard: {
      stepRegionTitle: "Step 1: Select Affected Body Area",
      stepRegionSubtitle: "Select anatomical profiles or individual body parts where symptoms appear.",
      quickProfilesTitle: "⚡ Quick Anatomical Profiles",
      quickProfilesSubtitle: "One-tap presets to instantly select common symptom zones",
      stepDurationTitle: "Step 2: Symptom Duration",
      stepDurationSubtitle: "How long has the patient been experiencing these skin symptoms?",
      stepDurationQuestion: "How long have you noticed these symptoms?",
      continueBtn: "Continue to Duration",
      proceedToMatching: "Proceed to Doctor Matching",
      selectedAreas: "Selected Areas",
      durationSelected: "Duration Selected",
      profiles: {
        headNeck: "Head & Neck",
        upperLimbs: "Upper Limbs",
        torso: "Torso & Trunk",
        lowerLimbs: "Lower Limbs",
        fullBody: "Full Body / All",
      },
      bodyParts: {
        face: "Face",
        scalp: "Scalp",
        neck: "Neck",
        chest: "Chest",
        back: "Back",
        arms: "Arms",
        hands: "Hands",
        legs: "Legs",
        feet: "Feet",
      },
      durations: {
        lessThanWeek: "< 1 Week (Acute)",
        oneToTwoWeeks: "1 - 2 Weeks",
        oneMonth: "1 Month (Sub-acute)",
        threeMonthsPlus: "3+ Months (Chronic)",
        chronic: "Chronic / Recurring",
      },
    },
    summary: {
      title: "Consultation Pre-Check Summary",
      subtitle: "Review patient demographic & clinical intake before specialist matching",
      patientProfile: "Patient Profile",
      intakeSummary: "Clinical Intake Summary",
      affectedRegions: "Affected Body Regions",
      duration: "Duration of Symptoms",
      aiFollowUpNotes: "AI Follow-Up Q&A Transcript",
      locationRiskAssessment: "Regional Outbreak Risk Assessment",
      proceedToMatchingBtn: "Confirm & Match Specialist Doctor",
      editIntakeBtn: "Edit Intake",
    },
    matching: {
      title: "Matching Best Specialist Doctor",
      subtitle: "Intelligent algorithm searching available dermatologists & physicians",
      findingSpecialist: "Matching with verified medical specialist...",
      matchedSuccess: "Perfect specialist match found!",
      matchScore: "Match Score",
      startConsultationBtn: "Start Tele-Consultation Now",
      yearsExp: "Years Exp",
      consultationsDone: "Consultations Done",
    },
    consultation: {
      liveDoctor: "Assigned Doctor",
      consultationsCount: "Consultations Done",
      experience: "Years Exp",
      encryptedNotice: "End-to-End Encrypted Medical Feed",
      muteMic: "Mute Mic",
      unmuteMic: "Unmute Mic",
      pauseVideo: "Pause Video",
      resumeVideo: "Resume Video",
      endCall: "End Consultation",
      chatTitle: "Consultation Chat",
      onlineStatus: "Online • Video Active",
      chatPlaceholder: "Type your message to doctor...",
      sendBtn: "Send",
      quickResponses: ["Yes doctor", "No pain", "Itching a lot", "Since 3 days"],
      connectingDoctor: "Connecting Doctor Feed...",
      youPiP: "You (Patient)",
    },
  },

  hi: {
    common: {
      systemTitle: "पीएचएमडीएस मरीज पोर्टल",
      systemSubtitle: "ग्रामीण टेली-क्लिनिक ऑपरेटिंग डेस्क • PHMDS इंटरफ़ेस",
      portalTitle: "मरीज पोर्टल",
      portalSubtitle: "ग्रामीण टेली-क्लिनिक ऑपरेटिंग डेस्क • PHMDS इंटरफ़ेस",
      rbacNotice: "RBAC: मरीज • केवल स्वयं का डेटा",
      backToHome: "होम पर वापस जाएं",
      logOut: "लॉग आउट",
      sessionActive: "सत्र सक्रिय है",
      selectLanguage: "भाषा",
      yes: "हाँ",
      no: "नहीं",
      notSure: "पक्का नहीं",
      cancel: "रद्द करें",
      submit: "जमा करें",
      next: "आगे बढ़ें",
      back: "पीछे जाएं",
      skip: "छोड़ें",
      complete: "पूर्ण",
      inProgress: "प्रगति पर है",
      detected: "जांचें",
      detecting: "खोज रहा है...",
      runningLocation: "वर्तमान स्थान",
    },
    auth: {
      title: "पीएचएमडीएस मरीज पोर्टल",
      subtitle: "प्राथमिक स्वास्थ्य चिकित्सा निर्णय समर्थन प्रणाली",
      phoneLabel: "मोबाइल नंबर",
      phonePlaceholder: "10 अंकों का मोबाइल नंबर दर्ज करें",
      sendOtpBtn: "फायरबेस द्वारा एसएमएस ओटीपी भेजें",
      sendingOtp: "एसएमएस ओटीपी भेजा जा रहा है...",
      skipOtpBtn: "मरीज विवरण पर जाएं (ओटीपी छोड़ें) →",
      smsDispatchedTitle: "एसएमएस सत्यापन कोड भेजा गया",
      smsDispatchedDesc: "6-अंकों का सत्यापन कोड इस नंबर पर भेजा गया है:",
      smsDispatchedSub: "कृपया अपने मोबाइल का एसएमएस इनबॉक्स देखें और नीचे 6 अंकों का कोड दर्ज करें।",
      enterOtpLabel: "6 अंकों का एसएमएस कोड दर्ज करें",
      verifyOtpBtn: "कोड सत्यापित करें और लॉगिन करें",
      verifying: "सत्यापित किया जा रहा है...",
      changePhone: "← नंबर बदलें / दोबारा एसएमएस भेजें",
      securityNote: "फोन नंबर सुरक्षित रूप से सत्यापित हैं और आपके फायरबेस क्लाउड डेटाबेस में संग्रहीत हैं।",
    },
    welcome: {
      title: "परामर्श डैशबोर्ड",
      subtitle: "रोगी स्वास्थ्य निगरानी और निदान प्रणाली में आपका स्वागत है। कियोस्क पर नए मरीज का पंजीकरण करें या पुराने मरीज का प्रोफाइल खोजें।",
      newPatientTitle: "नया मरीज पंजीकरण",
      newPatientDesc: "एक नया मेडिकल रिकॉर्ड और लक्षण पंजीकरण शुरू करें।",
      existingPatientTitle: "पुराना मरीज प्रोफाइल",
      existingPatientDesc: "आईडी, फोन नंबर या आधार द्वारा मरीज का पिछला रिकॉर्ड खोजें।",
    },
    lookup: {
      title: "मरीज डेटाबेस खोज",
      subtitle: "आईडी, फोन नंबर या आधार नंबर द्वारा खोजें",
      placeholder: "PAT-001 या 10 अंकों का फोन नंबर",
      searchBtn: "रिकॉर्ड खोजें",
      skipToNewBtn: "नए पंजीकरण पर जाएं",
      notFoundError: "इस विवरण से कोई मरीज रिकॉर्ड नहीं मिला। कृपया पुनः जांचें या नया पंजीकरण करें।",
    },
    existingFound: {
      title: "मरीज प्रोफाइल सत्यापित",
      subtitle: "PHMDS स्थानीय रजिस्ट्री से रिकॉर्ड सफलतापूर्वक लोड किया गया",
      nameLabel: "मरीज का नाम",
      idLabel: "मरीज आईडी",
      ageGenderLabel: "आयु और लिंग",
      locationLabel: "स्थान",
      yearsOld: "वर्ष",
      prevConsultationTitle: "पिछले परामर्श का विवरण",
      visitDate: "परामर्श तिथि",
      diagnosisLabel: "निदान (बीमारी)",
      affectedAreaLabel: "प्रभावित अंग",
      treatmentLabel: "दी गई दवाइयाँ",
      noHistory: "कोई पिछला परामर्श विवरण नहीं मिला। नया सत्र शुरू किया जा रहा है।",
      outcomeQuestion: "क्या पिछली मुलाकात के बाद से त्वचा के लक्षणों में सुधार हुआ है?",
      better: "हाँ, सुधार हुआ है",
      same: "लगभग वैसा ही है",
      worse: "नहीं, बढ़ गया है",
    },
    aiIntake: {
      assistantTitle: "एआई स्वास्थ्य सहायक",
      contextFollowUp: "लक्षण जांच संदर्भ:",
      generalFollowUp: "स्मार्ट अनुवर्ती प्रश्नावली — सामान्य स्वास्थ्य",
      answeredOfFive: "उत्तर दिए गए",
      doctorSharingNotice: "आपके उत्तर आपके डॉक्टर के साथ वास्तविक समय में साझा किए जा रहे हैं ताकि वे कॉल से पहले तैयारी कर सकें।",
      aiBadge: "PHMDS हेल्थ एआई",
      aiThinking: "एआई सोच रहा है...",
      tapToAnswer: "उत्तर देने के लिए चुनें:",
      tapBestAnswer: "उचित विकल्प चुनें:",
      typeAnswerPlaceholder: "अपना उत्तर यहाँ टाइप करें...",
      skipQuestion: "यह सवाल छोड़ें",
      intakeCompleteBanner: "पूछताछ पूरी हुई! आपके डॉक्टर को सभी उत्तर प्राप्त हो चुके हैं।",
      proceedToSummary: "विवरण सारांश पर जाएं",
      skipToSummary: "शेष प्रश्न छोड़ें और सारांश पर जाएं →",
      scales: {
        muchBetter: "1 – बहुत बेहतर",
        better: "2 – बेहतर",
        same: "3 – पहले जैसा",
        worse: "4 – अधिक खराब",
        muchWorse: "5 – बहुत अधिक खराब",
      },
      greetings: {
        better: "सुधार हो रहा है 🎉",
        same: "पहले जैसा ही है 😐",
        worse: "स्थिति बिगड़ रही है 😟",
      },
      wrapUpText: "धन्यवाद! मुझे सभी आवश्यक जानकारी मिल गई है। आपके उत्तर डॉक्टर तक पहुँचा दिए गए हैं। आप परामर्श की पुष्टि के लिए आगे बढ़ सकते हैं। 🩺",
    },
    registration: {
      title: "नया मरीज पंजीकरण",
      subtitle: "मरीज का बुनियादी विवरण दर्ज करें",
      fullNameLabel: "पूरा नाम *",
      fullNamePlaceholder: "पूरा नाम दर्ज करें",
      ageLabel: "आयु (वर्ष) *",
      agePlaceholder: "आयु दर्ज करें",
      genderLabel: "लिंग",
      genderMale: "पुरुष",
      genderFemale: "महिला",
      genderOther: "अन्य",
      phoneLabel: "मोबाइल नंबर",
      phonePlaceholder: "10 अंकों का मोबाइल नंबर",
      languageLabel: "पसंदीदा भाषा",
      languagePlaceholder: "भाषा चुनें",
      villageLabel: "गाँव / शहर",
      villagePlaceholder: "गाँव का नाम",
      districtLabel: "ज़िला",
      districtPlaceholder: "ज़िला का नाम",
      continueBtn: "लक्षण दर्ज करने के लिए आगे बढ़ें",
    },
    wizard: {
      stepRegionTitle: "चरण 1: प्रभावित अंग चुनें",
      stepRegionSubtitle: "उन शारीरिक भागों का चयन करें जहाँ त्वचा की समस्या दिखाई दे रही है।",
      quickProfilesTitle: "⚡ त्वरित शारीरिक प्रोफाइल",
      quickProfilesSubtitle: "एक क्लिक में सामान्य लक्षण क्षेत्रों का चयन करें",
      stepDurationTitle: "चरण 2: लक्षणों की अवधि",
      stepDurationSubtitle: "मरीज को यह समस्या कितने समय से हो रही है?",
      stepDurationQuestion: "आप कितने समय से इन लक्षणों को महसूस कर रहे हैं?",
      continueBtn: "अवधि चुनने के लिए आगे बढ़ें",
      proceedToMatching: "डॉक्टर मैचिंग शुरू करें",
      selectedAreas: "चयनित क्षेत्र",
      durationSelected: "चयनित अवधि",
      profiles: {
        headNeck: "सिर और गर्दन",
        upperLimbs: "हाथ और बाहें",
        torso: "धड़ और छाती",
        lowerLimbs: "पैर और तलवे",
        fullBody: "पूरा शरीर / सभी",
      },
      bodyParts: {
        face: "चेहरा",
        scalp: "सिर (स्कैल्प)",
        neck: "गर्दन",
        chest: "छाती",
        back: "पीठ",
        arms: "बाहें",
        hands: "हाथ",
        legs: "पैर",
        feet: "तलवे",
      },
      durations: {
        lessThanWeek: "< 1 सप्ताह (तीव्र)",
        oneToTwoWeeks: "1 - 2 सप्ताह",
        oneMonth: "1 महीना",
        threeMonthsPlus: "3+ महीने (दीर्घकालिक)",
        chronic: "लंबे समय से / बार-बार",
      },
    },
    summary: {
      title: "परामर्श पूर्व सारांश",
      subtitle: "विशेषज्ञ डॉक्टर मैचिंग से पहले मरीज के विवरण और लक्षणों की समीक्षा करें",
      patientProfile: "मरीज का प्रोफाइल",
      intakeSummary: "क्लिनिकल लक्षण सारांश",
      affectedRegions: "प्रभावित शारीरिक भाग",
      duration: "लक्षणों की अवधि",
      aiFollowUpNotes: "एआई अनुवर्ती बातचीत रिकॉर्ड",
      locationRiskAssessment: "क्षेत्रीय बीमारी जोखिम मूल्यांकन",
      proceedToMatchingBtn: "पुष्टि करें और विशेषज्ञ डॉक्टर खोजें",
      editIntakeBtn: "लक्षण बदलें",
    },
    matching: {
      title: "उपयुक्त विशेषज्ञ डॉक्टर की खोज",
      subtitle: "बुद्धिमान एल्गोरिथम उपलब्ध त्वचा रोग विशेषज्ञों की खोज कर रहा है",
      findingSpecialist: "सत्यापित विशेषज्ञ डॉक्टर से कनेक्ट किया जा रहा है...",
      matchedSuccess: "उत्कृष्ट डॉक्टर मैच मिल गया!",
      matchScore: "मैच स्कोर",
      startConsultationBtn: "टेली-परामर्श अभी शुरू करें",
      yearsExp: "वर्षों का अनुभव",
      consultationsDone: "परामर्श संपन्न",
    },
    consultation: {
      liveDoctor: "नियुक्त डॉक्टर",
      consultationsCount: "परामर्श संपन्न",
      experience: "वर्ष अनुभव",
      encryptedNotice: "सुरक्षित एंड-टू-एंड एन्क्रिप्टेड मेडिकल फीड",
      muteMic: "माइक म्यूट करें",
      unmuteMic: "माइक चालू करें",
      pauseVideo: "वीडियो रोकें",
      resumeVideo: "वीडियो चालू करें",
      endCall: "परामर्श समाप्त करें",
      chatTitle: "परामर्श चैट",
      onlineStatus: "ऑनलाइन • वीडियो सक्रिय",
      chatPlaceholder: "डॉक्टर को संदेश लिखें...",
      sendBtn: "भेजें",
      quickResponses: ["हाँ डॉक्टर", "दर्द नहीं है", "बहुत खुजली है", "3 दिन से है"],
      connectingDoctor: "डॉक्टर का वीडियो कनेक्ट हो रहा है...",
      youPiP: "आप (मरीज)",
    },
  },

  kn: {
    common: {
      systemTitle: "ಪಿಎಚ್‌ಎಂಡಿಎಸ್ ರೋಗಿ ಪೋರ್ಟಲ್",
      systemSubtitle: "ಗ್ರಾಮೀಣ ಟೆಲಿ-ಕ್ಲಿನಿಕ್ ಆಪರೇಟಿಂಗ್ ಡೆಸ್ಕ್ • PHMDS ಇಂಟರ್ಫೇಸ್",
      portalTitle: "ರೋಗಿ ಪೋರ್ಟಲ್",
      portalSubtitle: "ಗ್ರಾಮೀಣ ಟೆಲಿ-ಕ್ಲಿನಿಕ್ ಆಪರೇಟಿಂಗ್ ಡೆಸ್ಕ್ • PHMDS ಇಂಟರ್ಫೇಸ್",
      rbacNotice: "RBAC: ರೋಗಿ • ಸ್ವಂತ ಡೇಟಾ ಮಾತ್ರ",
      backToHome: "ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ",
      logOut: "ಲಾಗ್ ಔಟ್",
      sessionActive: "ಸೆಷನ್ ಸಕ್ರಿಯವಾಗಿದೆ",
      selectLanguage: "ಭಾಷೆ",
      yes: "ಹೌದು",
      no: "ಇಲ್ಲ",
      notSure: "ಖಚಿತವಿಲ್ಲ",
      cancel: "ರದ್ದುಮಾಡಿ",
      submit: "ಸಲ್ಲಿಸಿ",
      next: "ಮುಂದೆ",
      back: "ಹಿಂದೆ",
      skip: "ಬಿಟ್ಟುಬಿಡಿ",
      complete: "ಪೂರ್ಣಗೊಂಡಿದೆ",
      inProgress: "ಪ್ರಗತಿಯಲ್ಲಿದೆ",
      detected: "ಪತ್ತೆಹಚ್ಚಿ",
      detecting: "ಪತ್ತೆಹಚ್ಚಲಾಗುತ್ತಿದೆ...",
      runningLocation: "ಪ್ರಸ್ತುತ ಸ್ಥಳ",
    },
    auth: {
      title: "ಪಿಎಚ್‌ಎಂಡಿಎಸ್ ರೋಗಿ ಪೋರ್ಟಲ್",
      subtitle: "ಪ್ರಾಥಮಿಕ ಆರೋಗ್ಯ ವೈದ್ಯಕೀಯ ನಿರ್ಧಾರ ಬೆಂಬಲ ವ್ಯವಸ್ಥೆ",
      phoneLabel: "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ",
      phonePlaceholder: "10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ",
      sendOtpBtn: "ಫೈರ್‌ಬೇಸ್ ಮೂಲಕ ಎಸ್‌ಎಂಎಸ್ ಒಟಿಪಿ ಕಳುಹಿಸಿ",
      sendingOtp: "ಎಸ್‌ಎಂಎಸ್ ಒಟಿಪಿ ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...",
      skipOtpBtn: "ರೋಗಿಯ ವಿವರಗಳಿಗೆ ಮುಂದುವರಿಯಿರಿ (ಒಟಿಪಿ ಬಿಟ್ಟುಬಿಡಿ) →",
      smsDispatchedTitle: "ಎಸ್‌ಎಂಎಸ್ ಪರಿಶೀಲನಾ ಕೋಡ್ ಕಳುಹಿಸಲಾಗಿದೆ",
      smsDispatchedDesc: "6-ಅಂಕಿಯ ಪರಿಶೀಲನಾ ಕೋಡ್ ಅನ್ನು ಈ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಗೆ ಕಳುಹಿಸಲಾಗಿದೆ:",
      smsDispatchedSub: "ದಯವಿಟ್ಟು ನಿಮ್ಮ ಮೊಬೈಲ್‌ನ ಎಸ್‌ಎಂಎಸ್ ಇನ್‌ಬಾಕ್ಸ್ ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಕೆಳಗೆ 6-ಅಂಕಿಯ ಕೋಡ್ ಅನ್ನು ನಮೂದಿಸಿ.",
      enterOtpLabel: "6-ಅಂಕಿಯ ಎಸ್‌ಎಂಎಸ್ ಕೋಡ್ ನಮೂದಿಸಿ",
      verifyOtpBtn: "ಕೋಡ್ ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಲಾಗಿನ್ ಮಾಡಿ",
      verifying: "ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...",
      changePhone: "← ಸಂಖ್ಯೆ ಬದಲಾಯಿಸಿ / ಪುನಃ ಎಸ್‌ಎಂಎಸ್ ಕಳುಹಿಸಿ",
      securityNote: "ಮೊಬೈಲ್ ಸಂಖ್ಯೆಗಳನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಪರಿಶೀಲಿಸಲಾಗುತ್ತದೆ ಮತ್ತು ನಿಮ್ಮ ಫೈರ್‌ಬೇಸ್ ಕ್ಲೌಡ್ ಡೇಟಾಬೇಸ್‌ನಲ್ಲಿ ಸಂಗ್ರಹಿಸಲಾಗುತ್ತದೆ.",
    },
    welcome: {
      title: "ಸಮಾಲೋಚನಾ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
      subtitle: "ರೋಗಿಯ ಆರೋಗ್ಯ ಮೇಲ್ವಿಚಾರಣೆ ಮತ್ತು ರೋಗನಿರ್ಣಯ ವ್ಯವಸ್ಥೆಗೆ ಸುಸ್ವಾಗತ. ಹೊಸ ರೋಗಿಯನ್ನು ನೋಂದಾಯಿಸಿ ಅಥವಾ ಹಳೆಯ ರೋಗಿಯ ದಾಖಲೆಯನ್ನು ಹುಡುಕಿ.",
      newPatientTitle: "ಹೊಸ ರೋಗಿ ನೋಂದಣಿ",
      newPatientDesc: "ಹೊಸ ವೈದ್ಯಕೀಯ ದಾಖಲೆ ಮತ್ತು ರೋಗಲಕ್ಷಣ ದಾಖಲಾತಿ ಪ್ರಾರಂಭಿಸಿ.",
      existingPatientTitle: "ಹಳೆಯ ರೋಗಿ ಪ್ರೊಫೈಲ್",
      existingPatientDesc: "ಐಡಿ, ಫೋನ್ ಸಂಖ್ಯೆ ಅಥವಾ ಆಧಾರ್ ಮೂಲಕ ಹಿಂದಿನ ದಾಖಲೆಗಳನ್ನು ಹುಡುಕಿ.",
    },
    lookup: {
      title: "ರೋಗಿ ಡೇಟಾಬೇಸ್ ಹುಡುಕಾಟ",
      subtitle: "ಐಡಿ, ಫೋನ್ ಅಥವಾ ಆಧಾರ್ ಸಂಖ್ಯೆಯ ಮೂಲಕ ಹುಡುಕಿ",
      placeholder: "PAT-001 ಅಥವಾ 10 ಅಂಕಿಯ ಫೋನ್ ಸಂಖ್ಯೆ",
      searchBtn: "ದಾಖಲೆಗಳನ್ನು ಹುಡುಕಿ",
      skipToNewBtn: "ಹೊಸ ನೋಂದಣಿಗೆ ಹೋಗಿ",
      notFoundError: "ಈ ವಿವರಗಳಿಗೆ ಯಾವುದೇ ರೋಗಿಯ ದಾಖಲೆ ಕಂಡುಬಂದಿಲ್ಲ. ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ ಅಥವಾ ಹೊಸ ರೋಗಿಯಾಗಿ ನೋಂದಾಯಿಸಿ.",
    },
    existingFound: {
      title: "ಹೊಂದಿಕೆಯಾಗುವ ಪ್ರೊಫೈಲ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ",
      subtitle: "PHMDS ಸ್ಥಳೀಯ ರಿಜಿಸ್ಟ್ರಿಯಿಂದ ದಾಖಲೆ ಯಶಸ್ವಿಯಾಗಿ ಲೋಡ್ ಆಗಿದೆ",
      nameLabel: "ರೋಗಿಯ ಹೆಸರು",
      idLabel: "ರೋಗಿ ಐಡಿ",
      ageGenderLabel: "ವಯಸ್ಸು ಮತ್ತು ಲಿಂಗ",
      locationLabel: "ಸ್ಥಳ",
      yearsOld: "ವರ್ಷಗಳು",
      prevConsultationTitle: "ಹಿಂದಿನ ಸಮಾಲೋಚನೆ ವಿವರ",
      visitDate: "ಭೇಟಿ ದಿನಾಂಕ",
      diagnosisLabel: "ರೋಗನಿರ್ಣಯ",
      affectedAreaLabel: "ಬಾಧಿತ ಭಾಗ",
      treatmentLabel: "ನೀಡಲಾದ ಚಿಕಿತ್ಸೆ",
      noHistory: "ಹಿಂದಿನ ಸಮಾಲೋಚನೆ ವಿವರಗಳು ಲಭ್ಯವಿಲ್ಲ. ಹೊಸ ಸೆಷನ್ ಪ್ರಾರಂಭಿಸಲಾಗುತ್ತಿದೆ.",
      outcomeQuestion: "ಹಿಂದಿನ ಭೇಟಿಯ ನಂತರ ಚರ್ಮದ ಲಕ್ಷಣಗಳಲ್ಲಿ ಸುಧಾರಣೆ ಕಂಡುಬಂದಿದೆಯೇ?",
      better: "ಹೌದು, ಸುಧಾರಿಸಿದೆ",
      same: "ಹಾಗೆಯೇ ಇದೆ",
      worse: "ಇಲ್ಲ, ಹೆಚ್ಚಾಗಿದೆ",
    },
    aiIntake: {
      assistantTitle: "ಎಐ ಆರೋಗ್ಯ ಸಹಾಯಕ",
      contextFollowUp: "ರೋಗಲಕ್ಷಣ ಅನುಸರಣೆ:",
      generalFollowUp: "ಸ್ಮಾರ್ಟ್ ಪ್ರಶ್ನಾವಳಿ — ಸಾಮಾನ್ಯ ಆರೋಗ್ಯ",
      answeredOfFive: "ಉತ್ತರಿಸಲಾಗಿದೆ",
      doctorSharingNotice: "ನಿಮ್ಮ ಉತ್ತರಗಳನ್ನು ವೈದ್ಯರೊಂದಿಗೆ ನೈಜ ಸಮಯದಲ್ಲಿ ಹಂಚಿಕೊಳ್ಳಲಾಗುತ್ತಿದೆ ಇದರಿಂದ ಅವರು ಕರೆಗೆ ಮುಂಚಿತವಾಗಿ ಸಿದ್ಧರಾಗಬಹುದು.",
      aiBadge: "PHMDS ಹೆಲ್ತ್ ಎಐ",
      aiThinking: "ಎಐ ಯೋಚಿಸುತ್ತಿದೆ...",
      tapToAnswer: "ಉತ್ತರಿಸಲು ಆಯ್ಕೆಮಾಡಿ:",
      tapBestAnswer: "ಸೂಕ್ತ ಉತ್ತರವನ್ನು ಆರಿಸಿ:",
      typeAnswerPlaceholder: "ನಿಮ್ಮ ಉತ್ತರವನ್ನು ಇಲ್ಲಿ ಬರೆಯಿರಿ...",
      skipQuestion: "ಈ ಪ್ರಶ್ನೆಯನ್ನು ಬಿಟ್ಟುಬಿಡಿ",
      intakeCompleteBanner: "ಪ್ರಶ್ನಾವಳಿ ಪೂರ್ಣಗೊಂಡಿದೆ! ನಿಮ್ಮ ವೈದ್ಯರಿಗೆ ಎಲ್ಲಾ ಉತ್ತರಗಳು ತಲುಪಿವೆ.",
      proceedToSummary: "ಸಾರಾಂಶಕ್ಕೆ ಮುಂದುವರಿಯಿರಿ",
      skipToSummary: "ಉಳಿದ ಪ್ರಶ್ನೆಗಳನ್ನು ಬಿಟ್ಟು ಸಾರಾಂಶಕ್ಕೆ ಹೋಗಿ →",
      scales: {
        muchBetter: "1 – ತುಂಬಾ ಸುಧಾರಿಸಿದೆ",
        better: "2 – ಸುಧಾರಿಸಿದೆ",
        same: "3 – ಮೊದಲಿನಂತೆಯೇ ಇದೆ",
        worse: "4 – ಕೆಟ್ಟದಾಗಿದೆ",
        muchWorse: "5 – ತುಂಬಾ ಕೆಟ್ಟದಾಗಿದೆ",
      },
      greetings: {
        better: "ಸುಧಾರಣೆ ಕಾಣುತ್ತಿದೆ 🎉",
        same: "ಮೊದಲಿನಂತೆಯೇ ಇದೆ 😐",
        worse: "ಸ್ಥಿತಿ ಹದಗೆಡುತ್ತಿದೆ 😟",
      },
      wrapUpText: "ಧನ್ಯವಾದಗಳು! ಅಗತ್ಯವಿರುವ ಎಲ್ಲಾ ವಿವರಗಳನ್ನು ಸಂಗ್ರಹಿಸಲಾಗಿದೆ. ನಿಮ್ಮ ಉತ್ತರಗಳನ್ನು ವೈದ್ಯರಿಗೆ ಕಳುಹಿಸಲಾಗಿದೆ. ನೀವು ಸಮಾಲೋಚನೆಯನ್ನು ಮುಂದುವರಿಸಬಹುದು. 🩺",
    },
    registration: {
      title: "ಹೊಸ ರೋಗಿ ನೋಂದಣಿ",
      subtitle: "ರೋಗಿಯ ಪ್ರಾಥಮಿಕ ವಿವರಗಳನ್ನು ದಾಖಲಿಸಿ",
      fullNameLabel: "ಪೂರ್ಣ ಹೆಸರು *",
      fullNamePlaceholder: "ಪೂರ್ಣ ಹೆಸರನ್ನು ನಮೂದಿಸಿ",
      ageLabel: "ವಯಸ್ಸು (ವರ್ಷಗಳಲ್ಲಿ) *",
      agePlaceholder: "ವಯಸ್ಸನ್ನು ನಮೂದಿಸಿ",
      genderLabel: "ಲಿಂಗ",
      genderMale: "ಪುರುಷ",
      genderFemale: "ಮಹಿಳೆ",
      genderOther: "ಇತರೆ",
      phoneLabel: "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ",
      phonePlaceholder: "10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ",
      languageLabel: "ಆದ್ಯತೆಯ ಭಾಷೆ",
      languagePlaceholder: "ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ",
      villageLabel: "ಗ್ರಾಮ / ಊರು",
      villagePlaceholder: "ಗ್ರಾಮದ ಹೆಸರು",
      districtLabel: "ಜಿಲ್ಲೆ",
      districtPlaceholder: "ಜಿಲ್ಲೆಯ ಹೆಸರು",
      continueBtn: "ರೋಗಲಕ್ಷಣ ನಮೂದಿಸಲು ಮುಂದುವರಿಯಿರಿ",
    },
    wizard: {
      stepRegionTitle: "ಹಂತ 1: ಬಾಧಿತ ದೇಹದ ಭಾಗವನ್ನು ಆರಿಸಿ",
      stepRegionSubtitle: "ರೋಗಲಕ್ಷಣಗಳು ಕಾಣಿಸಿಕೊಳ್ಳುವ ಅಂಗಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
      quickProfilesTitle: "⚡ ತ್ವರಿತ ಪ್ರೊಫೈಲ್‌ಗಳು",
      quickProfilesSubtitle: "ಸಾಮಾನ್ಯ ರೋಗಲಕ್ಷಣ ವಲಯಗಳನ್ನು ಒಂದೇ ಟ್ಯಾಪ್‌ನಲ್ಲಿ ಆಯ್ಕೆಮಾಡಿ",
      stepDurationTitle: "ಹಂತ 2: ರೋಗಲಕ್ಷಣಗಳ ಅವಧಿ",
      stepDurationSubtitle: "ರೋಗಿಗೆ ಈ ಸಮಸ್ಯೆ ಎಷ್ಟು ಸಮಯದಿಂದ ಇದೆ?",
      stepDurationQuestion: "ನೀವು ಎಷ್ಟು ದಿನಗಳಿಂದ ಈ ಲಕ್ಷಣಗಳನ್ನು ಗಮನಿಸುತ್ತಿದ್ದೀರಿ?",
      continueBtn: "ಅವಧಿಯನ್ನು ಆಯ್ಕೆಮಾಡಲು ಮುಂದುವರಿಯಿರಿ",
      proceedToMatching: "ವೈದ್ಯರ ಹೊಂದಾಣಿಕೆಗೆ ಮುಂದುವರಿಯಿರಿ",
      selectedAreas: "ಆಯ್ಕೆಮಾಡಿದ ಭಾಗಗಳು",
      durationSelected: "ಆಯ್ಕೆಮಾಡಿದ ಅವಧಿ",
      profiles: {
        headNeck: "ತಲೆ ಮತ್ತು ಕುತ್ತಿಗೆ",
        upperLimbs: "ಕೈಗಳು ಮತ್ತು ತೋಳುಗಳು",
        torso: "ಎದೆ ಮತ್ತು ಬೆನ್ನು",
        lowerLimbs: "ಕಾಲುಗಳು ಮತ್ತು ಪಾದಗಳು",
        fullBody: "ಇಡೀ ದೇಹ / ಎಲ್ಲಾ",
      },
      bodyParts: {
        face: "ಮುಖ",
        scalp: "ತಲೆಯ ಚರ್ಮ",
        neck: "ಕುತ್ತಿಗೆ",
        chest: "ಎದೆ",
        back: "ಬೆನ್ನು",
        arms: "ತೋಳುಗಳು",
        hands: "ಕೈಗಳು",
        legs: "ಕಾಲುಗಳು",
        feet: "ಪಾದಗಳು",
      },
      durations: {
        lessThanWeek: "< 1 ವಾರ (ತೀವ್ರ)",
        oneToTwoWeeks: "1 - 2 ವಾರಗಳು",
        oneMonth: "1 ತಿಂಗಳು",
        threeMonthsPlus: "3+ ತಿಂಗಳುಗಳು (ದೀರ್ಘಕಾಲಿಕ)",
        chronic: "ದೀರ್ಘಕಾಲದ / ಮರುಕಳಿಸುವ",
      },
    },
    summary: {
      title: "ಸಮಾಲೋಚನಾ ಪೂರ್ವ ಸಾರಾಂಶ",
      subtitle: "ತಜ್ಞ ವೈದ್ಯರ ಹೊಂದಾಣಿಕೆಗೆ ಮುನ್ನ ರೋಗಿಯ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ",
      patientProfile: "ರೋಗಿಯ ಪ್ರೊಫೈಲ್",
      intakeSummary: "ಕ್ಲಿನಿಕಲ್ ಲಕ್ಷಣಗಳ ಸಾರಾಂಶ",
      affectedRegions: "ಬಾಧಿತ ದೇಹದ ಭಾಗಗಳು",
      duration: "ರೋಗಲಕ್ಷಣಗಳ ಅವಧಿ",
      aiFollowUpNotes: "ಎಐ ಸಂಭಾಷಣೆಯ ದಾಖಲೆ",
      locationRiskAssessment: "ಪ್ರಾದೇಶಿಕ ರೋಗದ ಅಪಾಯದ ಮೌಲ್ಯಮಾಪನ",
      proceedToMatchingBtn: "ದೃಢೀಕರಿಸಿ ಮತ್ತು ತಜ್ಞ ವೈದ್ಯರನ್ನು ಹೊಂದಿಸಿ",
      editIntakeBtn: "ಲಕ್ಷಣಗಳನ್ನು ತಿದ್ದುಪಡಿ ಮಾಡಿ",
    },
    matching: {
      title: "ಅತ್ಯುತ್ತಮ ತಜ್ಞ ವೈದ್ಯರ ಹುಡುಕಾಟ",
      subtitle: "ಲಭ್ಯವಿರುವ ಚರ್ಮರೋಗ ತಜ್ಞರನ್ನು ಹುಡುಕಲಾಗುತ್ತಿದೆ",
      findingSpecialist: "ಪರಿಶೀಲಿತ ವೈದ್ಯರೊಂದಿಗೆ ಸಂಪರ್ಕಿಸಲಾಗುತ್ತಿದೆ...",
      matchedSuccess: "ಉತ್ತಮ ತಜ್ಞ ವೈದ್ಯರು ಲಭ್ಯರಾಗಿದ್ದಾರೆ!",
      matchScore: "ಹೊಂದಾಣಿಕೆ ಸ್ಕೋರ್",
      startConsultationBtn: "ಟೆಲಿ-ಸಮಾಲೋಚನೆಯನ್ನು ಈಗಲೇ ಪ್ರಾರಂಭಿಸಿ",
      yearsExp: "ವರ್ಷಗಳ ಅನುಭವ",
      consultationsDone: "ಪೂರ್ಣಗೊಂಡ ಸಮಾಲೋಚನೆಗಳು",
    },
    consultation: {
      liveDoctor: "ನಿಯೋಜಿತ ವೈದ್ಯರು",
      consultationsCount: "ಸಮಾಲೋಚನೆಗಳು ಪೂರ್ಣಗೊಂಡಿವೆ",
      experience: "ವರ್ಷಗಳ ಅನುಭವ",
      encryptedNotice: "ಸುರಕ್ಷಿತ ಎಂಡ್-ಟು-ಎಂಡ್ ಎನ್‌ಕ್ರಿಪ್ಟೆಡ್ ವೈದ್ಯಕೀಯ ಫೀಡ್",
      muteMic: "ಮೈಕ್ ಮ್ಯೂಟ್ ಮಾಡಿ",
      unmuteMic: "ಮೈಕ್ ಆನ್ ಮಾಡಿ",
      pauseVideo: "ವೀಡಿಯೊ ವಿರಾಮಗೊಳಿಸಿ",
      resumeVideo: "ವೀಡಿಯೊ ಪುನರಾರಂಭಿಸಿ",
      endCall: "ಸಮಾಲೋಚನೆ ಮುಕ್ತಾಯಗೊಳಿಸಿ",
      chatTitle: "ಸಮಾಲೋಚನಾ ಚಾಟ್",
      onlineStatus: "ಆನ್‌ಲೈನ್ • ವೀಡಿಯೊ ಸಕ್ರಿಯ",
      chatPlaceholder: "ವೈದ್ಯರಿಗೆ ಸಂದೇಶ ಬರೆಯಿರಿ...",
      sendBtn: "ಕಳುಹಿಸಿ",
      quickResponses: ["ಹೌದು ಡಾಕ್ಟರ್", "ನೋವಿಲ್ಲ", "ತುಂಬಾ ತುರಿಕೆ ಇದೆ", "3 ದಿನಗಳಿಂದ ಇದೆ"],
      connectingDoctor: "ವೈದ್ಯರ ವೀಡಿಯೊ ಸಂಪರ್ಕಿಸಲಾಗುತ್ತಿದೆ...",
      youPiP: "ನೀವು (ರೋಗಿ)",
    },
  },
};

export const languageLabels: Record<Language, { label: string; native: string; flag: string }> = {
  en: { label: "English", native: "English", flag: "🇬🇧" },
  hi: { label: "Hindi", native: "हिन्दी", flag: "🇮🇳" },
  kn: { label: "Kannada", native: "ಕನ್ನಡ", flag: "🇮🇳" },
};
