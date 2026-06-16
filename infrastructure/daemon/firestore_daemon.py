import os
import sys
import time
import threading
import logging
import firebase_admin
from firebase_admin import credentials, firestore, storage

# Add repo root to path so we can import services
sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
from services.ocr.robust_prescription_parser import RobustPrescriptionParser

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

class FirestoreDaemon:
    def __init__(self):
        logger.info("Initializing Firestore Queue Daemon...")
        # Initialize Firebase if not already
        if not firebase_admin._apps:
            cred_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "cap-final-work-firebase-adminsdk-fbsvc-37a79d6f01.json")
            if os.path.exists(cred_path):
                cred = credentials.Certificate(cred_path)
                firebase_admin.initialize_app(cred, {
                    'storageBucket': 'cap-final-work.firebasestorage.app'
                })
            else:
                logger.error(f"Could not find Firebase credentials at {cred_path}")
                sys.exit(1)
                
        self.db = firestore.client()
        self.bucket = storage.bucket()
        self.pipeline = RobustPrescriptionParser()
        self.callback_done = threading.Event()

    def process_ticket(self, doc_snapshot):
        doc_id = doc_snapshot.id
        data = doc_snapshot.to_dict()
        
        patient_id = data.get("patient_id", "test-patient-001")
        storage_path = data.get("storage_path")
        
        if not storage_path:
            logger.error(f"Ticket {doc_id} missing storage_path. Skipping.")
            return

        logger.info(f"Processing new prescription upload ticket: {doc_id}")
        
        try:
            # 1. Mark as processing
            self.db.collection("processing_queue").document(doc_id).update({"status": "processing"})
            
            # 2. Download from storage
            blob = self.bucket.blob(storage_path)
            os.makedirs("temp", exist_ok=True)
            local_filename = os.path.join("temp", f"{doc_id}_{os.path.basename(storage_path)}")
            logger.info(f"Downloading image to {local_filename}...")
            blob.download_to_filename(local_filename)
            
            # 3. Route based on type
            ticket_type = data.get("type", "prescription") # Default for backwards compat
            image_url = data.get('image_url')

            if ticket_type == "skin":
                logger.info("Routing to Skin Inference Service...")
                # TODO(vijay): Initialize SkinInferenceService and call it here once built
                # result = self.skin_service.predict(local_filename)
                # self.db.collection("patients").document(patient_id).collection("consultations").document(doc_id).set({"skinResult": result}, merge=True)
                logger.warning("Skin inference service not yet implemented. Simulating work and skipping...")
                time.sleep(2)
            else:
                logger.info("Routing to OCR Pipeline... (NOTE: PaddleOCR may take up to 60 seconds to load models into memory the first time. DO NOT CANCEL!)")
                result = self.pipeline.parse(local_filename, image_url=image_url)
            
            # 4. Mark as complete
            self.db.collection("processing_queue").document(doc_id).update({"status": "completed"})
            logger.info(f"Ticket {doc_id} completed successfully.")
            
        except Exception as e:
            logger.error(f"Failed to process ticket {doc_id}: {e}")
            self.db.collection("processing_queue").document(doc_id).update({"status": "failed", "error": str(e)})

    def on_snapshot(self, col_snapshot, changes, read_time):
        for change in changes:
            if change.type.name == 'ADDED':
                # Process the ticket in a new thread to avoid blocking the listener
                threading.Thread(target=self.process_ticket, args=(change.document,)).start()

    def process_matching_ticket(self, doc_snapshot):
        doc_id = doc_snapshot.id
        data = doc_snapshot.to_dict()
        patient_id = data.get("patient_id")
        
        logger.info(f"Processing new doctor matching request: {doc_id} for patient: {patient_id}")
        
        try:
            # Simple mock matching algorithm
            assigned_doctor = "doctor-001"
            
            # Update the ticket with the assigned doctor
            self.db.collection("matching_queue").document(doc_id).update({
                "status": "assigned",
                "assigned_to": assigned_doctor,
                "consultation_id": doc_id  # The ticket ID becomes the consultation ID
            })
            
            # Create the initial consultation document scaffolding
            consultation_data = {
                "status": "active",
                "assigned_doctor": assigned_doctor,
                "intake": {
                    "language": data.get("language", "en"),
                    "symptoms": data.get("symptom_summary", ""),
                    "image_url": None
                },
                "live_vitals": {"hr": None, "spo2": None, "sts": None},
                "skin_inference": {"prediction": None, "confidence": None},
                "clinical_assistant_summary": None,
                "prescription_structured": None
            }
            self.db.collection("patients").document(patient_id).collection("consultations").document(doc_id).set(consultation_data)
            
            logger.info(f"Successfully assigned doctor {assigned_doctor} to patient {patient_id}. Consultation created.")
        except Exception as e:
            logger.error(f"Failed to process matching ticket {doc_id}: {e}")

    def on_matching_snapshot(self, col_snapshot, changes, read_time):
        for change in changes:
            if change.type.name == 'ADDED':
                threading.Thread(target=self.process_matching_ticket, args=(change.document,)).start()

    def start(self):
        logger.info("Listening for new uploads on 'processing_queue'...")
        col_query = self.db.collection("processing_queue").where("status", "==", "pending")
        col_watch = col_query.on_snapshot(self.on_snapshot)
        
        logger.info("Listening for dynamic intake tickets on 'matching_queue'...")
        match_query = self.db.collection("matching_queue").where("status", "==", "pending_match")
        match_watch = match_query.on_snapshot(self.on_matching_snapshot)
        
        # Keep the main thread alive
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            logger.info("Shutting down daemon...")

if __name__ == "__main__":
    daemon = FirestoreDaemon()
    daemon.start()
