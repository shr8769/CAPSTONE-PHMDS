import logging
from abc import ABC, abstractmethod
import os
from rapidfuzz import fuzz

logger = logging.getLogger(__name__)

class OCRProvider(ABC):
    @abstractmethod
    def extract_text(self, image_path: str) -> list:
        pass

class PaddleOCRProvider(OCRProvider):
    def __init__(self):
        logger.info("Initializing PaddleOCRProvider (Primary)...")
        from paddleocr import PaddleOCR
        self.ocr = PaddleOCR(use_angle_cls=True, lang='en', enable_mkldnn=False)
        
    def extract_text(self, image_path: str) -> list:
        result = self.ocr.ocr(image_path)
        lines = []
        if result and isinstance(result, list) and len(result) > 0:
            res_dict = result[0]
            if isinstance(res_dict, dict) and 'rec_texts' in res_dict:
                texts = res_dict.get('rec_texts', [])
                scores = res_dict.get('rec_scores', [])
                polys = res_dict.get('rec_polys', res_dict.get('dt_polys', []))
                for i in range(len(texts)):
                    bbox = polys[i].tolist() if hasattr(polys[i], 'tolist') else polys[i]
                    lines.append({
                        "text": texts[i],
                        "confidence": float(scores[i]),
                        "bbox": bbox
                    })
            else:
                # Fallback for old PaddleOCR format
                for line in res_dict:
                    bbox, (text, conf) = line
                    lines.append({"text": text, "confidence": float(conf), "bbox": bbox})
        return lines

class EasyOCRProvider(OCRProvider):
    def __init__(self):
        logger.info("Initializing EasyOCRProvider (Cross-validation)...")
        import easyocr
        model_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'models', 'easyocr')
        self.reader = easyocr.Reader(['en'], model_storage_directory=model_dir)
        
    def extract_text(self, image_path: str) -> list:
        result = self.reader.readtext(image_path)
        lines = []
        for line in result:
            bbox, text, conf = line
            lines.append({"text": text, "confidence": float(conf), "bbox": bbox})
        return lines

class OCRStage:
    def __init__(self):
        self.primary = PaddleOCRProvider()
        self.secondary = EasyOCRProvider()
        
    def get_y_center(self, bbox):
        return sum([pt[1] for pt in bbox]) / 4

    def align_lines(self, primary_lines, secondary_lines):
        """
        Aligns line detections using vertical BBox overlap.
        Calculates cross-model agreement (Edit Distance WRatio).
        """
        aligned = []
        for p_line in primary_lines:
            p_y = self.get_y_center(p_line["bbox"])
            
            # Find closest secondary line by Y center (within 30 pixels)
            best_s_line = None
            best_dist = float('inf')
            for s_line in secondary_lines:
                s_y = self.get_y_center(s_line["bbox"])
                dist = abs(p_y - s_y)
                if dist < 30 and dist < best_dist:
                    best_s_line = s_line
                    best_dist = dist
                    
            if best_s_line:
                agreement_score = fuzz.WRatio(p_line["text"], best_s_line["text"]) / 100.0
                s_text = best_s_line["text"]
                s_conf = best_s_line["confidence"]
            else:
                agreement_score = 0.0
                s_text = ""
                s_conf = 0.0
                
            aligned.append({
                "primary_text": p_line["text"],
                "secondary_text": s_text,
                "primary_confidence": p_line["confidence"],
                "secondary_confidence": s_conf,
                "agreement_score": agreement_score,
                "bbox": p_line["bbox"]
            })
        return aligned
        
    def run(self, image_path: str) -> dict:
        logger.info("Running Live Multi-Engine OCR Ensemble...")
        p_res = self.primary.extract_text(image_path)
        s_res = self.secondary.extract_text(image_path)
        
        aligned_lines = self.align_lines(p_res, s_res)
        raw_text = " \n ".join([line["primary_text"] for line in aligned_lines])
        
        ocr_confidence = sum([line["agreement_score"] for line in aligned_lines]) / len(aligned_lines) if aligned_lines else 0
        
        return {
            "raw_text": raw_text,
            "lines": aligned_lines,
            "ocr_confidence": ocr_confidence
        }
