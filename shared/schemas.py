# shared/schemas.py
# SINGLE SOURCE OF TRUTH FOR BACKEND FIRESTORE DATA SHAPES

from typing import TypedDict, List, Optional, Literal

class PatientProfile(TypedDict):
    name: str
    age: int
    gender: str
    longitudinal_history: str

class Medicine(TypedDict):
    name: str
    dosage: str
    frequency: str

class PrescriptionStructured(TypedDict):
    medicines: List[Medicine]

class SkinInference(TypedDict):
    prediction: Optional[str]
    confidence: Optional[float]

class LiveVitals(TypedDict):
    hr: Optional[int]
    spo2: Optional[int]
    sts: Optional[float]

class Intake(TypedDict):
    language: str
    symptoms: str
    image_url: Optional[str]

class Consultation(TypedDict):
    status: Literal['active', 'completed']
    assigned_doctor: Optional[str]
    intake: Intake
    live_vitals: LiveVitals
    skin_inference: SkinInference
    clinical_assistant_summary: Optional[str]
    prescription_structured: Optional[PrescriptionStructured]

class MatchingQueueTicket(TypedDict):
    patient_id: str
    language: str
    symptom_summary: str
    status: Literal['pending_match', 'assigned']
    assigned_to: Optional[str]
    consultation_id: Optional[str]
    created_at: str
