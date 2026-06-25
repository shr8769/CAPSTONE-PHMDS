import logging
import json
import os
import urllib.request
import urllib.error

logger = logging.getLogger(__name__)

GROQ_MODEL = "llama-3.3-70b-versatile"

class LLMExtractor:
    def __init__(self):
        logger.info("Initializing Groq LLMExtractor...")
        self.api_key = os.environ.get("GROQ_API_KEY")
        
        if self.api_key:
            # Startup health check
            try:
                logger.info(f"Running startup health check for Groq model {GROQ_MODEL}...")
                req = urllib.request.Request(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {self.api_key}",
                        "Content-Type": "application/json",
                        "User-Agent": "Mozilla/5.0"
                    },
                    data=json.dumps({
                        "model": GROQ_MODEL,
                        "messages": [{"role": "user", "content": "health check"}],
                        "max_tokens": 10
                    }).encode("utf-8")
                )
                with urllib.request.urlopen(req) as response:
                    if response.status == 200:
                        logger.info("LLMExtractor health check passed. Groq is available.")
            except Exception as e:
                self.api_key = None
                logger.error(f"Groq health check failed: {e}")
                logger.warning("LLMExtractor will run in mock mode.")
        else:
            logger.warning("GROQ_API_KEY not found. LLMExtractor will run in mock mode.")

    def extract(self, cleaned_text: str, ocr_lines: list, candidate_meds: list = None) -> dict:
        logger.warning("Routing to Groq LLM Extraction Agent due to low confidence...")
        
        fallback_response = {
            "prescriptions": [],
            "warnings": ["Confidence critically low. Human review required."],
            "overall_confidence": 0.6
        }

        if not self.api_key:
            return fallback_response
            
        candidate_list_str = json.dumps(candidate_meds) if candidate_meds else "[]"

        prompt = f"""
You are a medical data extraction assistant. Given the following OCR text from a messy handwritten doctor's prescription, extract the medications into a strict JSON format. 
If the text is completely unreadable, return an empty list for "prescriptions".

Known Medicines (prefer these when matching):
{candidate_list_str}

Text:
{cleaned_text}

Output ONLY a JSON object with this exact schema (no markdown block formatting).
When a medicine in the text matches a Known Medicine, use the Known Medicine name. When a medicine does NOT match any Known Medicine, preserve the original text exactly as it appears in the OCR output. Do NOT replace unrecognized medicines with "Unknown".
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
            req = urllib.request.Request(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/json",
                    "User-Agent": "Mozilla/5.0"
                },
                data=json.dumps({
                    "model": GROQ_MODEL,
                    "messages": [{"role": "user", "content": prompt}],
                    "response_format": {"type": "json_object"},
                    "temperature": 0.1
                }).encode("utf-8")
            )
            with urllib.request.urlopen(req) as response:
                result = json.loads(response.read().decode("utf-8"))
                response_text = result["choices"][0]["message"]["content"]
                parsed = json.loads(response_text)
                
                if "prescriptions" in parsed:
                    return {
                        "prescriptions": parsed["prescriptions"],
                        "warnings": ["Data extracted via Groq Llama 3 fallback. Human review strictly required."],
                        "overall_confidence": 0.6
                    }
                else:
                    logger.error("Groq failed to produce valid prescriptions key.")
                    return fallback_response
                    
        except Exception as e:
            logger.error(f"Groq API failure: {e}")
            return fallback_response
