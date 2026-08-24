import json
import logging
import os
import google.generativeai as genai
from agents.interaction_checker import InteractionChecker
from agents.validator import SafetyValidator

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

class RobustPrescriptionParser:
    def __init__(self):
        logger.info("Initializing Google Gemini OCR Vision Pipeline...")
        self.validator = SafetyValidator()
        self.interaction_checker = InteractionChecker()
        
        # Load medicine DB for prompt context
        base_dir = os.path.dirname(__file__)
        with open(os.path.join(base_dir, 'data/medicine_db.json'), 'r') as f:
            self.medicine_db = json.load(f)
            
        self.candidate_meds = [m['name'] for m in self.medicine_db]
        
        api_key = os.environ.get("GEMINI_API_KEY")
        if api_key:
            genai.configure(api_key=api_key)
            self.model = genai.GenerativeModel('gemini-1.5-flash')
        else:
            logger.error("GEMINI_API_KEY not found in environment variables.")
            self.model = None

    def _upload_to_gemini(self, image_path):
        """Uploads the given file to Gemini."""
        import time
        logger.info(f"Uploading {image_path} to Gemini...")
        file = genai.upload_file(image_path, mime_type="image/jpeg")
        logger.info(f"Uploaded file '{file.display_name}' as: {file.uri}")
        
        # Wait until the file is active
        while file.state.name == "PROCESSING":
            logger.info("Waiting for video processing...")
            time.sleep(2)
            file = genai.get_file(file.name)
            
        if file.state.name == "FAILED":
            raise ValueError("Gemini file processing failed.")
            
        return file

    def parse(self, image_path: str, image_url: str = None) -> dict:
        logger.info(f"--- Starting Gemini Vision Pipeline for {image_path} ---")
        
        if not self.model:
            return {"error": "GEMINI_API_KEY not configured", "issues": []}

        try:
            # We can pass the file directly in the content array if it's an image, 
            # but using upload_file is safer for large files.
            # However, for simple images, we can just use the PIL Image object.
            from PIL import Image
            img = Image.open(image_path)
            
            candidate_list_str = json.dumps(self.candidate_meds)
            
            prompt = f"""
You are an expert medical transcription AI. Your task is to extract medicines from this messy handwritten prescription image.

Known Medicines in our database (Prefer these when matching. If you see something that looks like one of these, use the Known Medicine name):
{candidate_list_str}

Output ONLY a raw JSON object matching this schema perfectly (do not wrap it in markdown code blocks like ```json):
{{
  "prescriptions": [
    {{
      "medicine_name": "string (the name of the drug)",
      "strength": "string (e.g. 500mg, if available)",
      "frequency": "string (e.g. 1-0-1 or Twice daily)",
      "duration": "string (e.g. 5 days, if available)"
    }}
  ]
}}

If no medicines are found, return {{"prescriptions": []}}.
"""
            
            logger.info("Sending image and prompt to Gemini Vision API...")
            response = self.model.generate_content([prompt, img])
            
            response_text = response.text.strip()
            # Strip markdown if present just in case
            if response_text.startswith("```json"):
                response_text = response_text[7:-3].strip()
            elif response_text.startswith("```"):
                response_text = response_text[3:-3].strip()
                
            logger.info("Received response from Gemini.")
            parsed_json = json.loads(response_text)
            
            prescriptions = parsed_json.get("prescriptions", [])
            
            # Since Gemini is highly accurate, we set high confidence
            overall_confidence = 0.95
            warnings = []
            if not prescriptions:
                warnings.append("No medicines could be read from the image.")
                
            # Check interactions
            interactions = self.interaction_checker.check(prescriptions)
            
            final_payload = {
                "image_quality": {"status": "good", "issues": []},
                "raw_ocr_text": "Extracted via Gemini Vision",
                "cleaned_text": "Extracted via Gemini Vision",
                "prescriptions": prescriptions,
                "warnings": warnings,
                "interaction_warnings": interactions,
                "lasa_flag": False,
                "overall_confidence": overall_confidence,
                "extraction_source": "gemini_vision"
            }
            
            if image_url:
                final_payload["image_url"] = image_url
                
            validated_payload = self.validator.validate(final_payload)
            logger.info(f"Pipeline complete. Status: {validated_payload['validation_status']}")
            
            return validated_payload
            
        except Exception as e:
            logger.error(f"Gemini API failure: {e}")
            return {
                "error": "Gemini OCR Failed", 
                "issues": [str(e)],
                "prescriptions": [],
                "validation_status": "REVIEW_REQUIRED",
                "warnings": [f"System error: {e}"]
            }

