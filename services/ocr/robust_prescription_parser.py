import json
import logging
from agents.image_quality_gate import ImageQualityGate
from agents.ocr_stage import OCRStage
from agents.cleanup_stage import MedicalCleanupStage
from agents.parser_stage import PrescriptionGrammarParser
from agents.confidence_engine import ConfidenceEngine
from agents.validator import SafetyValidator
from agents.interaction_checker import InteractionChecker
from agents.llm_extractor import LLMExtractor
from firestore_writer import FirestoreWriter
import uuid

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

class RobustPrescriptionParser:
    def __init__(self):
        logger.info("Initializing Robust Prescription Parser Pipeline...")
        self.quality_gate = ImageQualityGate()
        self.ocr_stage = OCRStage()
        self.cleanup_stage = MedicalCleanupStage()
        self.parser_stage = PrescriptionGrammarParser()
        self.confidence_engine = ConfidenceEngine()
        self.validator = SafetyValidator()
        self.interaction_checker = InteractionChecker()
        self.llm_extractor = LLMExtractor()
        self.firestore_writer = FirestoreWriter()
        
    def parse(self, image_path: str, image_url: str = None) -> dict:
        logger.info(f"--- Starting Pipeline for {image_path} ---")
        
        # 1. Image Quality Gate
        quality = self.quality_gate.evaluate(image_path)
        if quality['status'] == 'bad':
            logger.error("Image quality is too poor for processing.")
            return {"error": "Bad Image Quality", "issues": quality['issues']}
            
        # 2. OCR Stage
        ocr_result = self.ocr_stage.run(image_path)
        
        # 3. Medical Cleanup (Fuzzy Matching)
        cleanup_result = self.cleanup_stage.cleanup(ocr_result['raw_text'], ocr_result['ocr_confidence'])
        
        # 4. Grammar Parser
        extraction_result = self.parser_stage.parse(cleanup_result)
        
        # 5. Confidence Engine
        overall_conf = self.confidence_engine.calculate(
            ocr_result.get('ocr_confidence', 0.9),
            cleanup_result.get('cleanup_confidence', 0.9),
            extraction_result.get('parser_confidence', 0.9)
        )
        extraction_result['overall_confidence'] = overall_conf
        
        # 6. Confidence Router (Groq as gap-filler, NOT replacement)
        if extraction_result['overall_confidence'] < 0.85:
            llm_result = self.llm_extractor.extract(
                cleanup_result['cleaned_text'], 
                ocr_result.get('lines', []),
                cleanup_result.get('candidate_meds', [])
            )
            
            ocr_prescriptions = extraction_result.get('prescriptions', [])
            llm_prescriptions = llm_result.get('prescriptions', [])
            
            if not ocr_prescriptions:
                # OCR found nothing — use Groq results entirely
                extraction_result['prescriptions'] = llm_prescriptions
                extraction_result['extraction_source'] = 'groq_primary'
                logger.info("OCR produced no results. Using Groq as primary source.")
            elif llm_prescriptions:
                # OCR found some medicines — only add NEW ones from Groq
                ocr_med_names = {p.get('medicine_name', '').lower() for p in ocr_prescriptions}
                for llm_med in llm_prescriptions:
                    llm_name = llm_med.get('medicine_name', '').lower()
                    if llm_name and llm_name not in ocr_med_names and llm_name != 'unknown':
                        llm_med['extraction_source'] = 'groq_supplemental'
                        llm_med['reviewRequired'] = True
                        ocr_prescriptions.append(llm_med)
                        logger.info(f"Groq added missing medicine: {llm_name}")
                extraction_result['prescriptions'] = ocr_prescriptions
                extraction_result['extraction_source'] = 'ocr_primary_groq_supplemental'
            else:
                # Groq also found nothing — keep whatever OCR had
                extraction_result['extraction_source'] = 'ocr_only'
            
            # Carry over Groq warnings but do NOT overwrite prescriptions
            if llm_result.get('warnings'):
                extraction_result.setdefault('warnings', []).extend(llm_result['warnings'])
        else:
            extraction_result['extraction_source'] = 'ocr_only'
            
        # 7. Interaction Checker
        interactions = self.interaction_checker.check(extraction_result.get('prescriptions', []))
        extraction_result["interaction_warnings"] = interactions
        
        # 8. Safety Validator
        final_payload = {
            "image_quality": quality,
            "raw_ocr_text": ocr_result['raw_text'],
            "cleaned_text": cleanup_result['cleaned_text'],
            "prescriptions": extraction_result.get('prescriptions', []),
            "warnings": extraction_result.get("warnings", []),
            "interaction_warnings": interactions,
            "lasa_flag": cleanup_result.get("lasa_flag", False),
            "overall_confidence": extraction_result['overall_confidence']
        }
        
        if image_url:
            final_payload["image_url"] = image_url
        
        final_payload = self.validator.validate(final_payload)
        logger.info(f"Pipeline complete. Status: {final_payload['validation_status']}")
        
        # 8. Write to Firestore (Disabled - Handled by worker.py now)
        # patient_id = "test-patient-001" 
        # prescription_id = str(uuid.uuid4())
        # self.firestore_writer.write_prescription(patient_id, prescription_id, final_payload)
        
        return final_payload

if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Robust Prescription Parser")
    parser.add_argument("--image", type=str, required=True, help="Path to the prescription image.")
    args = parser.parse_args()
    
    try:
        pipeline = RobustPrescriptionParser()
        result_json = pipeline.parse(args.image)
        print("\n--- Final Structured Payload ---")
        print(json.dumps(result_json, indent=2))
    except Exception as e:
        print(f"Error processing prescription: {e}")
