import logging

logger = logging.getLogger(__name__)

class InteractionChecker:
    def check(self, prescriptions: list) -> list:
        logger.info("Checking for dangerous drug interactions...")
        warnings = []
        meds = [p.get("medicine_name", "").lower() for p in prescriptions]
        
        if "dolo" in meds and "enzoflam" in meds:
            warnings.append("WARNING: Potential Duplicate NSAID/Paracetamol detected (Dolo + Enzoflam)")
            
        return warnings
