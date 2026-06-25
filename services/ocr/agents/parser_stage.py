import json
import re
import logging
import os

logger = logging.getLogger(__name__)

class PrescriptionGrammarParser:
    def __init__(self, patterns_path='data/dosage_patterns.json'):
        base_dir = os.path.dirname(os.path.dirname(__file__))
        with open(os.path.join(base_dir, patterns_path), 'r') as f:
            self.patterns = json.load(f)
            
    def normalize_ocr(self, text: str) -> str:
        # Normalize OCR confusions like l vs 1, O vs 0
        normalized = text.replace('O', '0').replace('l-0-l', '1-0-1')
        if normalized != text:
            logger.debug(f"Normalized OCR string: {text} -> {normalized}")
        return normalized

    def parse(self, cleanup_result: dict) -> dict:
        logger.info("Applying Deterministic Grammar Parser...")
        text = self.normalize_ocr(cleanup_result["cleaned_text"])
        
        prescriptions = []
        
        freq_found = None
        for key, val in self.patterns['frequencies'].items():
            if key.lower() in text.lower():
                freq_found = val
                break
                
        duration_found = None
        for regex in self.patterns['duration_regex']:
            match = re.search(regex, text, re.IGNORECASE)
            if match:
                duration_found = match.group(0)
                break
                
        timing_found = None
        for key, val in self.patterns['timings'].items():
            if key.lower() in text.lower():
                timing_found = val
                break
                
        unparsed_tokens = [w for w in text.split() if w not in cleanup_result["matched_meds"]]
                
        for med in cleanup_result["matched_meds"]:
            prescriptions.append({
                "medicine_name": med,
                "frequency": freq_found,
                "duration": duration_found,
                "timing": timing_found,
                "route": None
            })
            
        parser_conf = 0.95 if prescriptions and freq_found else 0.50
        
        return {
            "prescriptions": prescriptions,
            "unparsed_tokens": unparsed_tokens,
            "parser_confidence": parser_conf
        }
