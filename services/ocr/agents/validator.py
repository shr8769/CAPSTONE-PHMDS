import logging
import os
import json

logger = logging.getLogger(__name__)

AUTO_ACCEPT = 0.90
REVIEW_REQUIRED = 0.70

class SafetyValidator:
    def __init__(self, db_path='data/medicine_db.json'):
        base_dir = os.path.dirname(os.path.dirname(__file__))
        with open(os.path.join(base_dir, db_path), 'r') as f:
            self.medicine_db = {m['name']: m for m in json.load(f)}

    def validate(self, extraction_result: dict, lasa_flag: bool = False) -> dict:
        logger.info("Safety Validator: Enforcing constraints...")
        conf = extraction_result.get("overall_confidence", 0.0)
        
        status = "approved"
        warnings = extraction_result.get("interaction_warnings", [])
        
        if lasa_flag:
            status = "manual_review"
            warnings.append("LASA MATCH DETECTED. Mandatory human review.")
        elif conf < REVIEW_REQUIRED:
            status = "manual_review"
            warnings.append("Confidence critically low. Human review required.")
        elif conf < AUTO_ACCEPT:
            status = "needs_review"
            warnings.append("Confidence acceptable but requires doctor sign-off.")
            
        for p in extraction_result.get("prescriptions", []):
            med_name = p.get("medicine_name")
            if not p.get("frequency") and not extraction_result.get("needs_human_review"):
                warnings.append(f"Missing critical field (frequency) for {med_name}")
                status = "manual_review"
                
            db_entry = self.medicine_db.get(med_name)
            if db_entry and db_entry.get("max_daily_dose_mg") is not None:
                # Placeholder for max dose checking
                pass 
                
        extraction_result["validation_status"] = status
        extraction_result["warnings"] = warnings
        
        return extraction_result
