import logging
import json
import os
import google.generativeai as genai
import re

logger = logging.getLogger(__name__)

class LLMExtractor:
    def __init__(self):
        logger.info("Initializing LLMExtractor...")
        self.api_key = os.environ.get("GEMINI_API_KEY")
        if self.api_key:
            genai.configure(api_key=self.api_key)
            self.model = genai.GenerativeModel(
                'gemini-1.5-flash',
                generation_config={"response_mime_type": "application/json"}
            )
        else:
            self.model = None
            logger.warning("GEMINI_API_KEY not found. LLMExtractor will run in mock mode.")

    def extract(self, cleaned_text: str, ocr_lines: list) -> dict:
        logger.warning("Routing to LLM Extraction Agent due to low confidence...")
        
        fallback_response = {
            "prescriptions": [],
            "warnings": ["Confidence critically low. Human review required."],
            "overall_confidence": 0.6
        }

        if not self.model:
            return fallback_response

        prompt = f"""
You are a medical data extraction assistant. Given the following OCR text from a messy handwritten doctor's prescription, extract the medications into a strict JSON format. 
If the text is completely unreadable, return an empty list for "prescriptions".

Text:
{cleaned_text}

Output ONLY a JSON object with this exact schema:
{{
  "prescriptions": [
    {{
      "medicine_name": "string",
      "strength": "string (e.g. 500mg)",
      "frequency": "string (e.g. 1-0-1 or Twice daily)",
      "duration": "string (e.g. 5 days)"
    }}
  ]
}}
"""
        try:
            response = self.model.generate_content(prompt)
            parsed = json.loads(response.text)
            
            # Ensure it matches schema
            if "prescriptions" in parsed:
                return {
                    "prescriptions": parsed["prescriptions"],
                    "warnings": ["Data extracted via LLM fallback. Human review strictly required."],
                    "overall_confidence": 0.6 # Force cap on LLM confidence to trigger safety validator
                }
            else:
                logger.error("LLM failed to produce valid prescriptions key.")
                return fallback_response
                
        except Exception as e:
            logger.error(f"LLM API failure: {e}")
            return fallback_response
