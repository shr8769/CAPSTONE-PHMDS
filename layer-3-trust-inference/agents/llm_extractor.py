import logging
import json

logger = logging.getLogger(__name__)

class LLMExtractor:
    def __init__(self):
        self.queue = []

    def extract(self, cleaned_text: str, ocr_lines: list) -> dict:
        logger.warning("Routing to LLM Extraction Agent due to low confidence...")
        
        # Component 9: Offline Queueing Mechanism
        # Instead of failing if network is down, we push to a local retry queue.
        # queue.push({"text": cleaned_text, "lines": ocr_lines})
        
        # Simulate an LLM output matching the strictly enforced JSON schema
        llm_output = {
          "medications": [
            {
              "medicine_name": "Unknown",
              "medicine_candidates": [{"name": "Augmentin", "edit_distance": 2, "source": "lexicon"}],
              "strength": "625mg",
              "frequency": "1-0-1",
              "duration": "5 days",
              "route": "",
              "timing": "after meals",
              "confidence": 0.60,
              "source_text": "Augnentln 625mg 1-0-1 x 5 days",
              "uncertain": True,
              "lasa_flag": False
            }
          ],
          "warnings": ["Low confidence extraction. Requires human review."],
          "overall_confidence": 0.60,
          "needs_human_review": True
        }
        
        # Schema Validation: If LLM breaks schema, we hard-route with empty pre-fills
        if "medications" not in llm_output or "needs_human_review" not in llm_output:
            logger.error("LLM Output failed JSON schema validation! Hard routing to human review with empty pre-fills.")
            return {"medications": [], "overall_confidence": 0.0, "needs_human_review": True, "warnings": ["LLM Schema Validation Failed"]}
            
        return llm_output
