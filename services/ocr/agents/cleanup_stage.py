import json
import logging
from rapidfuzz import process, fuzz
import os

logger = logging.getLogger(__name__)

class MedicalCleanupStage:
    def __init__(self, db_path='data/medicine_db.json', lasa_path='data/lasa_pairs.json'):
        base_dir = os.path.dirname(os.path.dirname(__file__))
        
        with open(os.path.join(base_dir, db_path), 'r') as f:
            self.medicine_db = json.load(f)
        self.med_names = [m['name'] for m in self.medicine_db]
        
        with open(os.path.join(base_dir, lasa_path), 'r') as f:
            lasa_data = json.load(f)
            self.lasa_pairs = set()
            for item in lasa_data:
                self.lasa_pairs.update([med.lower() for med in item["pair"]])

    def check_lasa(self, matched_med: str) -> bool:
        return matched_med.lower() in self.lasa_pairs

    def cleanup(self, raw_text: str, ocr_confidence: float) -> dict:
        logger.info("Cleaning up OCR text via fuzzy matching...")
        words = raw_text.split()
        cleaned_words = []
        matched_meds = []
        lasa_flag = False
        
        for word in words:
            if len(word) > 4:
                match = process.extractOne(word, self.med_names, scorer=fuzz.WRatio)
                if match and match[1] > 80:
                    cleaned_med = match[0]
                    cleaned_words.append(cleaned_med)
                    matched_meds.append(cleaned_med)
                    if self.check_lasa(cleaned_med):
                        lasa_flag = True
                        logger.warning(f"LASA Drug Match Detected: {cleaned_med}. Forcing human review.")
                    continue
            cleaned_words.append(word)
            
        cleaned_text = " ".join(cleaned_words)
        cleanup_conf = 0.95 if matched_meds else 0.80
        
        return {
            "cleaned_text": cleaned_text,
            "matched_meds": matched_meds,
            "cleanup_confidence": cleanup_conf,
            "lasa_flag": lasa_flag
        }
