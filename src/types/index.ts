/* ============================
   WORKFLOW TYPES
============================ */

export type ClinicStep =
  | "welcome"
  | "new-patient"
  | "lookup"
  | "existing-patient-found"
  | "existing-patient-worse"
  | "intake"
  | "summary"
  | "matching"
  | "in-consultation"
  | "patient-type"
  | "follow-up-check"
  | "waiting";

export type DoctorView =
  | "home"
  | "consultation"
  | "prescription"
  | "timeline";

/* ============================
   PATIENT
============================ */

export interface Patient {
  id: string;
  name: string;
  age: number;
  gender: "Male" | "Female" | "Other";

  phone: string;

  aadhaar?: string;

  language: string;

  village: string;
  district: string;

  registeredDate: string;

  photo?: string;
}

/* ============================
   INTAKE
============================ */

export interface IntakeData {
  bodyParts: string[];

  duration: string;

  durationUnit: string;

  symptoms: string[];

  additionalSymptoms: string[];

  previousTreatment: string;

  fever: boolean;

  allergies: string;

  familyHistory: string;

  reports?: Array<{ name: string; size: string; date: string; type: string; content?: string }>;

  locationRisk?: string;
}

/* ============================
   VITALS
============================ */

export interface Vitals {
  heartRate: number | null;
  heartRateSTS: number | null;

  spo2: number | null;
  spo2STS: number | null;

  temperature: number | null;
  temperatureSTS: number | null;

  ecgData?: number[];

  timestamp: string;
}

/* ============================
   PRESCRIPTION
============================ */

export interface Medicine {
  name: string;

  dose: string;

  frequency: string;

  duration: string;

  instructions?: string;
}

export interface Prescription {
  id: string;

  medicines: Medicine[];

  instructions: string;

  followUpDate?: string;

  isDigital: boolean;

  uploadedFile?: { name: string; dataUrl: string };
}

/* ============================
   SKIN IMAGES
============================ */

export interface SkinImage {
  id: string;

  url: string;

  bodyPart: string;

  timestamp: string;

  annotations?: string[];
}

/* ============================
   AI ANALYSIS
============================ */

export interface AICondition {
  name: string;

  confidence: number;

  description: string;
}

export interface AIAnalysis {
  conditions: AICondition[];

  features: string[];

  riskLevel: "low" | "medium" | "high";

  confidence: number;
}

/* ============================
   YOLO
============================ */

export interface YoloDetection {
  label: string;

  confidence: number;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface YoloResult {
  detections: YoloDetection[];

  boundingBox: BoundingBox;
}

/* ============================
   DOCTOR
============================ */

export interface Doctor {
  id: string;

  name: string;

  specialty: string;

  languages: string[];

  rating: number;

  experience: number;

  available: boolean;

  currentLoad: number;

  maxLoad: number;

  matchScore?: number;

  photo?: string;
}

/* ============================
   CONSULTATION
============================ */

export interface Consultation {
  id: string;

  patientId: string;

  doctorId?: string;

  date: string;

  status:
    | "pending"
    | "active"
    | "completed"
    | "cancelled";

  diagnosis?: string;

  prescription?: Prescription;

  images: SkinImage[];

  vitals?: Vitals;

  intake?: IntakeData;

  aiAnalysis?: AIAnalysis;

  doctorNotes?: string;

  outcome?: "better" | "same" | "worse";
}

/* ============================
   CONSULTATION REQUEST
============================ */

export interface ConsultationRequest {
  id: string;

  patientId: string;

  patient: Patient;

  language: string;

  urgency:
    | "low"
    | "medium"
    | "high"
    | "critical";

  symptoms: string[];

  bodyParts: string[];

  specialty: string;

  intake: IntakeData;

  timestamp: string;

  status:
    | "waiting"
    | "matched"
    | "active";
}

/* ============================
   SESSION
============================ */

export interface Session {
  id: string;

  patient: Patient;

  intake: IntakeData;

  vitals: Vitals;

  doctor: Doctor;

  consultation: Consultation;

  aiAnalysis: AIAnalysis;

  yolo: YoloResult;
}