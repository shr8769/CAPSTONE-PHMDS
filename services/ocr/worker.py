import os
import sys
import threading
import time
import uuid
import logging

# Add root directory to python path for shared imports
root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../'))
sys.path.append(root_dir)

# Manually load .env file so GEMINI_API_KEY is available without needing python-dotenv
env_path = os.path.join(root_dir, '.env')
if os.path.exists(env_path):
    with open(env_path, 'r', encoding='utf-8-sig') as f:
        for line in f:
            line = line.strip()
            if '=' in line and not line.startswith('#'):
                k, v = line.split('=', 1)
                os.environ[k.strip()] = v.strip()

from firebase_admin import firestore
from services.shared.firebase_admin import init_firebase
from services.shared import paths
from services.ocr.robust_prescription_parser import RobustPrescriptionParser

logging.basicConfig(level=logging.INFO, format='%(asctime)s - WORKER - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

def process_job(db, bucket, parser, job_id, job_data):
    try:
        logger.info(f"Processing job {job_id}")
        
        # Mark as processing
        job_ref = db.collection(paths.OCR_JOBS).document(job_id)
        job_ref.update({"status": "processing"})
        
        # Download image or use base64 fallback
        local_path = f"/tmp/{job_id}.jpg" # Ensure /tmp exists or use cross-platform temp
        os.makedirs(os.path.dirname(local_path), exist_ok=True)
        
        image_path = job_data.get("imagePath", "")
        base64_image = job_data.get("base64Image")
        
        if base64_image:
            import base64
            # Strip data URI header if present
            if ',' in base64_image:
                base64_image = base64_image.split(',')[1]
            with open(local_path, "wb") as fh:
                fh.write(base64.b64decode(base64_image))
            logger.info(f"Decoded base64 image to {local_path}")
        else:
            if not image_path:
                raise ValueError("No imagePath or base64Image provided in job document")
            
            blob = bucket.blob(image_path)
            blob.download_to_filename(local_path)
            logger.info(f"Downloaded image to {local_path}")
        
        # No resizing needed for Gemini Vision API
        pass
        # Run OCR Pipeline
        parsed_result = parser.parse(local_path)
        
        # Handle poor quality / errors
        if "error" in parsed_result:
            logger.error(f"OCR Pipeline failed: {parsed_result['error']}")
            job_ref.update({
                "status": "failed",
                "error": parsed_result['error'],
                "processedAt": firestore.SERVER_TIMESTAMP
            })
            return
            
        # Format the result according to schema
        consultation_id = job_data.get("consultationId", "unknown")
        patient_id = job_data.get("patientId", "unknown")
        
        medications = []
        for med in parsed_result.get("prescriptions", []):
            medications.append({
                "name": med.get("medicine_name", med.get("name", "")),
                "strength": med.get("strength", med.get("dose", "")),
                "frequency": med.get("frequency", ""),
                "duration": med.get("duration", ""),
                "confidence": med.get("confidence", 0.9)
            })
            
        validation_status = parsed_result.get("validation_status", "REVIEW_REQUIRED")
        
        final_document = {
            "consultationId": consultation_id,
            "patientId": patient_id,
            "imagePath": image_path,
            "status": "completed",
            "validationStatus": validation_status,
            "extractionSource": parsed_result.get("extraction_source", "unknown"),
            "overallConfidence": parsed_result.get("overall_confidence", 0.0),
            "medications": medications,
            "warnings": parsed_result.get("warnings", []),
            "reviewRequired": validation_status != "AUTO_ACCEPT",
            "createdAt": job_data.get("createdAt", firestore.SERVER_TIMESTAMP),
            "processedAt": firestore.SERVER_TIMESTAMP
        }
        
        # Dual Write
        # 1. Update Job Queue
        job_ref.set(final_document, merge=True)
        
        # 2. Write to Permanent Medical Record
        prescription_id = str(uuid.uuid4())
        perm_path = paths.patient_prescriptions_path(patient_id)
        db.collection(perm_path).document(prescription_id).set(final_document)
        
        logger.info(f"Successfully processed job {job_id} and written to permanent record {prescription_id}")
        
    except Exception as e:
        logger.error(f"Error processing job {job_id}: {e}")
        try:
            job_ref = db.collection(paths.OCR_JOBS).document(job_id)
            job_ref.update({
                "status": "failed",
                "error": str(e),
                "processedAt": firestore.SERVER_TIMESTAMP
            })
        except:
            pass

def start_worker():
    db, bucket = init_firebase()
    parser = RobustPrescriptionParser()
    
    # Event to keep main thread alive
    callback_done = threading.Event()
    
    def on_snapshot(col_snapshot, changes, read_time):
        for change in changes:
            if change.type.name == 'ADDED':
                job_data = change.document.to_dict()
                if job_data.get("status") == "pending":
                    # Run in background to not block the snapshot listener
                    threading.Thread(
                        target=process_job, 
                        args=(db, bucket, parser, change.document.id, job_data)
                    ).start()
                    
    # Listen to ocr_jobs
    logger.info("Starting OCR Worker. Listening for pending jobs...")
    query = db.collection(paths.OCR_JOBS).where("status", "==", "pending")
    query_watch = query.on_snapshot(on_snapshot)
    
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        logger.info("Worker shutting down...")
        query_watch.unsubscribe()

if __name__ == "__main__":
    start_worker()
