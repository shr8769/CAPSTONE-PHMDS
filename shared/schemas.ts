// shared/schemas.ts
// SINGLE SOURCE OF TRUTH FOR FRONTEND FIRESTORE DATA SHAPES

export interface PatientProfile {
  name: string;
  age: number;
  gender: string;
  longitudinal_history: string;
}

export interface WebRTCMessage {
  sender: 'doctor' | 'patient';
  type: 'offer' | 'answer' | 'ice-candidate';
  payload: any; // SDP string or ICE Candidate object
  timestamp: string;
}

export interface Consultation {
  status: 'active' | 'completed';
  assigned_doctor: string | null;
  intake: {
    language: string;
    symptoms: string;
    image_url?: string;
  };
  live_vitals: {
    hr: number | null;
    spo2: number | null;
    sts: number | null; // Sensor Trust Score
  };
  skin_inference: {
    prediction: string | null;
    confidence: number | null;
  };
  clinical_assistant_summary: string | null;
  prescription_structured: {
    medicines: Array<{
      name: string;
      dosage: string;
      frequency: string;
    }>;
  } | null;
}

export interface MatchingQueueTicket {
  patient_id: string;
  language: string;
  symptom_summary: string;
  status: 'pending_match' | 'assigned';
  assigned_to?: string;
  consultation_id?: string;
  created_at: string;
}
