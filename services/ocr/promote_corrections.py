import os
import sys
import json
import logging
from collections import defaultdict

# Add root directory to python path for shared imports
root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../'))
sys.path.append(root_dir)

from firebase_admin import firestore
from services.shared.firebase_admin import init_firebase

logging.basicConfig(level=logging.INFO, format='%(asctime)s - PROMOTER - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

PROMOTION_THRESHOLD = 3

def run_promotion_job():
    logger.info("Starting human correction promotion job...")
    db, _ = init_firebase()
    
    # 1. Fetch pending corrections
    corrections_ref = db.collection("ocr_corrections").where("status", "==", "pending_promotion")
    docs = corrections_ref.stream()
    
    # Group by (original, corrected) -> [doc_ids]
    correction_counts = defaultdict(list)
    for doc in docs:
        data = doc.to_dict()
        original = data.get("originalText")
        corrected = data.get("correctedText")
        if original and corrected:
            correction_counts[(original.lower(), corrected)].append(doc.id)
            
    if not correction_counts:
        logger.info("No pending corrections to process.")
        return

    # 2. Check thresholds and prepare updates
    promoted_pairs = []
    docs_to_mark_promoted = []
    
    for (original, corrected), doc_ids in correction_counts.items():
        if len(doc_ids) >= PROMOTION_THRESHOLD:
            logger.info(f"Threshold met for '{original}' -> '{corrected}' ({len(doc_ids)} votes). Promoting!")
            promoted_pairs.append((original, corrected))
            docs_to_mark_promoted.extend(doc_ids)
            
    if not promoted_pairs:
        logger.info("No corrections met the promotion threshold.")
        return

    # 3. Update local medicine_db.json
    db_path = os.path.join(os.path.dirname(__file__), 'data', 'medicine_db.json')
    try:
        with open(db_path, 'r') as f:
            medicine_db = json.load(f)
            
        updated = False
        for original, corrected in promoted_pairs:
            # Find the target medicine
            for med in medicine_db:
                if med["name"].lower() == corrected.lower():
                    if "aliases" not in med:
                        med["aliases"] = []
                    if original not in med["aliases"]:
                        med["aliases"].append(original)
                        updated = True
                        
        if updated:
            with open(db_path, 'w') as f:
                json.dump(medicine_db, f, indent=4)
            logger.info("Successfully updated medicine_db.json with new aliases.")
            
            # 4. Mark Firestore docs as promoted
            batch = db.batch()
            for doc_id in docs_to_mark_promoted:
                ref = db.collection("ocr_corrections").document(doc_id)
                batch.update(ref, {"status": "promoted"})
            batch.commit()
            logger.info(f"Marked {len(docs_to_mark_promoted)} documents as promoted in Firestore.")
            
    except Exception as e:
        logger.error(f"Failed to promote corrections: {e}")

if __name__ == "__main__":
    run_promotion_job()
