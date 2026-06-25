import logging

logger = logging.getLogger(__name__)

class ConfidenceEngine:
    def calculate(self, ocr_conf: float, cleanup_conf: float, parser_conf: float) -> float:
        """
        Phase 1 Confidence Formula:
        OCR Confidence (40%)
        Medical Match / Cleanup (30%)
        Parser Confidence (30%)
        """
        logger.info("Calculating aggregate confidence score (Weighted Average Phase 1)...")
        score = (ocr_conf * 0.40) + (cleanup_conf * 0.30) + (parser_conf * 0.30)
        return round(score, 2)
