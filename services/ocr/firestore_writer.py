import logging
import json
from datetime import datetime
import firebase_admin
from firebase_admin import credentials, firestore
import os

logger = logging.getLogger(__name__)

class FirestoreWriter:
    def __init__(self):
        # Initialize Firebase Admin using Application Default Credentials
        if not firebase_admin._apps:
            try:
                key_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'cap-final-work-firebase-adminsdk-fbsvc-37a79d6f01.json')
                if os.path.exists(key_path):
                    cred = credentials.Certificate(key_path)
                    firebase_admin.initialize_app(cred)
                else:
                    firebase_admin.initialize_app()
                logger.info("Firebase Admin initialized successfully.")
            except Exception as e:
                logger.error(f"Failed to initialize Firebase Admin: {e}")
        self.db = firestore.client()

    def write_prescription(self, patient_id: str, consultation_id: str, payload: dict):
        logger.info(f"Writing prescription to patients/{patient_id}/consultations/{consultation_id}...")
        
        # Component 8: Immutable Audit Log
        audit_log = {
            "timestamp": datetime.utcnow().isoformat(),
            "ocr_engine_primary": "PaddleOCR v3.7",
            "ocr_engine_secondary": "EasyOCR v1.7.1",
            "lexicon_version": "1.0",
            "grammar_parser_version": "1.0",
            "raw_ocr_lines": payload.get("raw_ocr_text", ""),
            "confidence_scores": {
                "overall": payload.get("overall_confidence", 0.0)
            },
            "reviewer_identity": None,  # Populated during async review
            "reviewer_action": None,
            "final_committed_values": payload.get("prescriptions", [])
        }
        
        # Firestore batch write (supports offline persistence natively)
        try:
            batch = self.db.batch()
            doc_ref = self.db.collection('patients').document(patient_id).collection('consultations').document(consultation_id)
            batch.set(doc_ref, {"prescription_structured": payload}, merge=True)
            
            # Immutable Audit Log subcollection
            audit_ref = doc_ref.collection('audit_logs').document()
            batch.set(audit_ref, audit_log)
            
            batch.commit()
            logger.info(f"Prescription for consultation {consultation_id} and Immutable Audit log committed safely to Firestore.")
            return True
        except Exception as e:
            logger.error(f"Failed to commit to Firestore: {e}")
            return False
