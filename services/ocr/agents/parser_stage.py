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
        normalized = text.replace('l-0-l', '1-0-1').replace('l-l-l', '1-1-1')
        # Fix common strength OCR errors: ng -> mg when preceded by digits
        normalized = re.sub(r'(\d+)\s*ng\b', r'\1mg', normalized)
        if normalized != text:
            logger.debug(f"Normalized OCR string: {text} -> {normalized}")
        return normalized

    def _extract_strength(self, text: str) -> str:
        """Extract strength like 625mg, 40mg, 500mg from text."""
        match = re.search(r'(\d+\.?\d*)\s*(mg|mcg|ml|g|%)\b', text, re.IGNORECASE)
        return match.group(0) if match else ""

    def _extract_frequency(self, text: str) -> str:
        """Extract frequency like 1-0-1, BD, TDS from text."""
        # Check structured patterns first (e.g. 1-0-1)
        freq_match = re.search(r'\b(\d-\d-\d)\b', text)
        if freq_match:
            return freq_match.group(1)
        
        # Check named patterns
        for key, val in self.patterns['frequencies'].items():
            if key.lower() in text.lower():
                return key
        return ""

    def _extract_duration(self, text: str) -> str:
        """Extract duration like 5 days, 1 week from text."""
        for regex in self.patterns['duration_regex']:
            match = re.search(regex, text, re.IGNORECASE)
            if match:
                return match.group(0).strip()
        # Also check for week patterns
        week_match = re.search(r'(\d+)\s*weeks?', text, re.IGNORECASE)
        if week_match:
            return week_match.group(0).strip()
        return ""

    def _extract_timing(self, text: str) -> str:
        """Extract timing like after meals, before meals."""
        for key, val in self.patterns['timings'].items():
            if key.lower() in text.lower():
                return val
        return ""

    def parse(self, cleanup_result: dict) -> dict:
        logger.info("Applying Deterministic Grammar Parser...")
        text = self.normalize_ocr(cleanup_result["cleaned_text"])
        matched_meds = cleanup_result.get("matched_meds", [])
        unmatched_meds = cleanup_result.get("unmatched_meds", [])
        
        # Combine all detected medicine-like tokens
        all_meds = matched_meds + unmatched_meds
        
        prescriptions = []
        
        if not all_meds:
            return {
                "prescriptions": [],
                "unparsed_tokens": text.split(),
                "parser_confidence": 0.30
            }

        # Split text into per-medicine segments
        med_positions = []
        text_lower = text.lower()
        for med in all_meds:
            pos = text_lower.find(med.lower())
            if pos >= 0:
                med_positions.append((pos, med))
        
        # Sort by position in text
        med_positions.sort(key=lambda x: x[0])
        
        # Deduplicate positions (same medicine found twice)
        seen_positions = set()
        deduped_positions = []
        for pos, med in med_positions:
            if pos not in seen_positions:
                seen_positions.add(pos)
                deduped_positions.append((pos, med))
        med_positions = deduped_positions
        
        fields_found = 0
        for i, (pos, med) in enumerate(med_positions):
            start = pos
            if i + 1 < len(med_positions):
                end = med_positions[i + 1][0]
            else:
                end = len(text)
            
            segment = text[start:end]
            
            strength = self._extract_strength(segment)
            frequency = self._extract_frequency(segment)
            duration = self._extract_duration(segment)
            timing = self._extract_timing(segment)
            
            if strength or frequency:
                fields_found += 1
            
            is_matched = med in matched_meds
            
            prescriptions.append({
                "medicine_name": med,
                "normalized_name": med if is_matched else None,
                "strength": strength,
                "frequency": frequency,
                "duration": duration,
                "timing": timing,
                "route": None,
                "reviewRequired": not is_matched
            })
            
        # If per-segment extraction failed, fall back to global extraction
        if fields_found == 0:
            global_freq = self._extract_frequency(text)
            global_dur = self._extract_duration(text)
            global_timing = self._extract_timing(text)
            for p in prescriptions:
                p["frequency"] = p["frequency"] or global_freq
                p["duration"] = p["duration"] or global_dur
                p["timing"] = p["timing"] or global_timing

        unparsed_tokens = [w for w in text.split() if w.lower() not in [m.lower() for m in all_meds]]
        parser_conf = 0.95 if prescriptions and fields_found > 0 else 0.50
        
        return {
            "prescriptions": prescriptions,
            "unparsed_tokens": unparsed_tokens,
            "parser_confidence": parser_conf
        }
