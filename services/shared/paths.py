# PHMDS FIRESTORE MASTER SCHEMA v1

# Root Collections
PATIENTS = "patients"
CONSULTATIONS = "consultations"
MATCHING_QUEUE = "matching_queue"
OCR_JOBS = "ocr_jobs"
CLINICAL_QUERIES = "clinical_queries"
LIVE_INFERENCE = "live_inference"
VITALS_STREAM = "vitals_stream"

# Subcollections (functions to generate paths)
def patient_history_path(patient_id: str) -> str:
    return f"{PATIENTS}/{patient_id}/history"

def patient_prescriptions_path(patient_id: str) -> str:
    return f"{PATIENTS}/{patient_id}/prescriptions"

def consultation_signaling_path(consultation_id: str) -> str:
    return f"{CONSULTATIONS}/{consultation_id}/signaling"

# Firebase Storage Paths
def storage_patient_image_path(patient_id: str, image_id: str) -> str:
    return f"patient-images/{patient_id}/{image_id}.jpg"

def storage_prescription_raw_path(consultation_id: str, job_id: str) -> str:
    return f"prescriptions/raw/{consultation_id}/{job_id}.jpg"

def storage_inference_image_path(consultation_id: str, image_id: str) -> str:
    return f"inference-images/{consultation_id}/{image_id}.jpg"
