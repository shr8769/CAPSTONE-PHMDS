# PHMDS MASTER ARCHITECTURE
**Status:** ACTIVE | **Version:** 2.0 (LOCKED)

> **CRITICAL DIRECTIVE:** This document is the SINGLE SOURCE OF TRUTH for PHMDS. All older architecture documents, simplified MVP flows, and deprecated repository structures are permanently voided. Do not reduce scope.

## 1. The Unified Patient Flow
There is exactly ONE accepted patient journey.

1. **Patient Registration:** Helper registers the patient.
2. **History Retrieval:** System pulls longitudinal patient records.
3. **Dynamic Intake:** Multilingual, skin-disease-focused symptom collection.
4. **Doctor Matching:** Ride-hailing style assignment algorithm.
5. **WebRTC Consultation:** Live Video, Audio, and Chat between Doctor and Helper/Patient.
6. **AI Evidence Collection:** Edge AI YOLO inference (Skin) + IoT Vitals (Heart rate, SpO₂, Temp, STS). Streamed live to the doctor.
7. **Clinical Assistant:** RAG-powered knowledge system synthesizes intake, history, inference, and vitals to assist clinical reasoning.
8. **Doctor Decision:** Doctor acts on evidence (AI never replaces clinical judgment).
9. **Prescription:** Doctor generates a physical/digital prescription.
10. **OCR Extraction:** Pipeline parses medicine, dosage, and frequency.
11. **Structured Storage:** Prescriptions securely logged to Firestore.
12. **Follow-Up:** Records become part of the history for future consultations.

## 2. System Architecture
- **Frontend (Hameed):** Doctor Dashboard (React), Patient/Helper Dashboard (React).
- **AI/ML Services (Vijay & Saurabh):** Edge AI YOLO, IoT Vitals Streamer, RAG Clinical Assistant.
- **Core Pipeline (Haseeb):** OCR Engine.
- **Communications (Haseeb):** WebRTC Signaling.
- **Infrastructure (Haseeb):** Firestore, Storage, Daemon Router.

## 3. The Unified Firestore Schema
```json
{
  "patients": {
    "{patient_id}": {
      "profile": { "name": "...", "history": "..." },
      "consultations": {
        "{consultation_id}": {
          "status": "active|completed",
          "assigned_doctor": "{doctor_id}",
          "intake": { "symptoms": "...", "language": "hi-IN" },
          "live_vitals": { "hr": 75, "sts": 0.95 },
          "skin_inference": { "prediction": "eczema", "confidence": 0.88 },
          "clinical_assistant_summary": "...",
          "prescription_structured": { "medicines": [] }
        }
      }
    }
  },
  "matching_queue": {
    "{ticket_id}": { "patient_id": "...", "status": "pending_match" }
  },
  "webrtc_rooms": {
    "{room_id}": { "offers": {}, "answers": {}, "candidates": {} }
  }
}
```
