import logging
import json
import os
import re

logger = logging.getLogger(__name__)

class SafetyValidator:
    def __init__(self):
        # Load medicine DB for strength cross-validation
        base_dir = os.path.dirname(os.path.dirname(__file__))
        db_path = os.path.join(base_dir, 'data', 'medicine_db.json')
        try:
            with open(db_path, 'r') as f:
                db = json.load(f)
            self.medicine_db = {m['name'].lower(): m for m in db}
        except Exception:
            self.medicine_db = {}
    
    def _validate_strength(self, med_name: str, strength: str) -> str:
        """Cross-check extracted strength against known strengths in the dictionary."""
        if not strength or not med_name:
            return None
            
        db_entry = self.medicine_db.get(med_name.lower())
        if not db_entry:
            return None
            
        known_strengths = db_entry.get("common_strengths", [])
        if not known_strengths:
            return None
            
        # Normalize for comparison
        strength_clean = strength.strip().lower()
        known_lower = [s.lower() for s in known_strengths]
        
        if strength_clean in known_lower:
            return None  # Valid
            
        return f"Strength '{strength}' for {med_name} not in known strengths {known_strengths}"

    def validate(self, extraction_result: dict) -> dict:
        logger.info("Safety Validator: Enforcing strict constraints...")
        
        status = "AUTO_ACCEPT"
        warnings = extraction_result.get("warnings", [])
        if extraction_result.get("interaction_warnings"):
            warnings.extend(extraction_result.get("interaction_warnings"))
        
        # 1. LASA Conflict (Hard Override)
        if extraction_result.get("lasa_flag", False):
            warnings.append("LASA MATCH DETECTED. Critical safety risk.")
            status = "REJECT"

        prescriptions = extraction_result.get("prescriptions", [])
        seen_meds = set()
        has_unmatched = False

        for p in prescriptions:
            med_name = p.get("medicine_name", p.get("name", "")).lower()
            freq = p.get("frequency", "")
            strength = p.get("strength", "")
            
            if not med_name:
                continue
            
            # Track if any medicines need human review (not in dictionary)
            if p.get("reviewRequired", False):
                has_unmatched = True

            # 2. Duplicate Medicines (Hard Override) — skip "unknown" from dup check
            if med_name != "unknown" and med_name in seen_meds:
                warnings.append(f"Duplicate medicine detected: {med_name}")
                status = "REJECT"
            if med_name != "unknown":
                seen_meds.add(med_name)

            # 3. Missing Dosage
            if not freq and not strength:
                warnings.append(f"Missing both strength and frequency for {med_name}")
                if status != "REJECT":
                    status = "REVIEW_REQUIRED"

            # 4. Suspicious Frequency (Hard Override)
            if freq and ("9" in freq or freq == "0-0-0"):
                warnings.append(f"Suspicious frequency detected: {freq}")
                status = "REJECT"
                
            # 5. Strength Cross-Validation
            strength_warning = self._validate_strength(med_name, strength)
            if strength_warning:
                warnings.append(strength_warning)
                if status != "REJECT":
                    status = "REVIEW_REQUIRED"

        # 6. Evaluate Confidence (only if safety checks haven't already forced a decision)
        if status != "REJECT":
            conf = extraction_result.get("overall_confidence", 0.0)
            if has_unmatched:
                # Unrecognized medicines always require doctor review
                status = "REVIEW_REQUIRED"
                warnings.append("Unrecognized medicine(s) detected. Doctor review required.")
            elif conf >= 0.85 and status == "AUTO_ACCEPT":
                status = "AUTO_ACCEPT"
            elif conf >= 0.50:
                status = "REVIEW_REQUIRED"
            else:
                status = "REJECT"
                warnings.append("Confidence critically low. Forced manual entry.")

        extraction_result["validation_status"] = status
        extraction_result["warnings"] = list(set(warnings))
        return extraction_result
