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
        
    def _generate_crops(self, image_path: str):
        import cv2
        import os
        img = cv2.imread(image_path)
        if img is None:
            return []
            
        h, w, _ = img.shape
        crops = []
        crop_defs = [
            (0, int(h * 0.40)),
            (int(h * 0.30), int(h * 0.80)),
            (int(h * 0.70), h)
        ]
        
        base_dir = os.path.dirname(image_path)
        base_name = os.path.basename(image_path)
        
        for i, (y1, y2) in enumerate(crop_defs):
            crop_img = img[y1:y2, 0:w]
            crop_path = os.path.join(base_dir, f"crop_{i}_{base_name}")
            cv2.imwrite(crop_path, crop_img)
            crops.append({"path": crop_path, "y_offset": y1})
            
        return crops

    def _adjust_bboxes(self, lines, y_offset):
        for line in lines:
            new_bbox = []
            for pt in line["bbox"]:
                new_bbox.append([pt[0], pt[1] + y_offset])
            line["bbox"] = new_bbox
        return lines

    def _calculate_iou(self, bbox1, bbox2):
        xs1, ys1 = [p[0] for p in bbox1], [p[1] for p in bbox1]
        xs2, ys2 = [p[0] for p in bbox2], [p[1] for p in bbox2]
        
        x_left = max(min(xs1), min(xs2))
        y_top = max(min(ys1), min(ys2))
        x_right = min(max(xs1), max(xs2))
        y_bottom = min(max(ys1), max(ys2))
        
        if x_right < x_left or y_bottom < y_top:
            return 0.0
            
        inter_area = (x_right - x_left) * (y_bottom - y_top)
        area1 = (max(xs1) - min(xs1)) * (max(ys1) - min(ys1))
        area2 = (max(xs2) - min(xs2)) * (max(ys2) - min(ys2))
        union_area = float(area1 + area2 - inter_area)
        
        return inter_area / union_area if union_area > 0 else 0.0

    def _deduplicate_lines(self, lines):
        # Sort by vertical position
        lines = sorted(lines, key=lambda x: sum([pt[1] for pt in x["bbox"]]) / 4)
        deduped = []
        for line in lines:
            is_dup = False
            for d in deduped:
                iou = self._calculate_iou(line["bbox"], d["bbox"])
                if iou > 0.4:
                    # If high overlap and same string, skip duplicate
                    if fuzz.ratio(line["primary_text"], d["primary_text"]) > 80:
                        is_dup = True
                        break
            if not is_dup:
                deduped.append(line)
        return deduped

    def get_y_center(self, bbox):
        return sum([pt[1] for pt in bbox]) / 4

    def align_lines(self, primary_lines, secondary_lines):
        aligned = []
        for p_line in primary_lines:
            p_y = self.get_y_center(p_line["bbox"])
            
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
        logger.info("Running Live Multi-Engine Region-Based OCR Ensemble...")
        crops = self._generate_crops(image_path)
        
        if not crops: # Fallback if image fails to load
            p_res = self.primary.extract_text(image_path)
            s_res = self.secondary.extract_text(image_path)
            aligned_lines = self.align_lines(p_res, s_res)
        else:
            all_aligned_lines = []
            for crop in crops:
                p_res = self.primary.extract_text(crop["path"])
                s_res = self.secondary.extract_text(crop["path"])
                
                # Adjust bboxes back to original image coordinates
                p_res = self._adjust_bboxes(p_res, crop["y_offset"])
                s_res = self._adjust_bboxes(s_res, crop["y_offset"])
                
                crop_aligned = self.align_lines(p_res, s_res)
                all_aligned_lines.extend(crop_aligned)
                
                # Cleanup temp crops
                try:
                    os.remove(crop["path"])
                except Exception:
                    pass
                    
            aligned_lines = self._deduplicate_lines(all_aligned_lines)
        
        raw_text = " \n ".join([line["primary_text"] for line in aligned_lines])
        ocr_confidence = sum([line["agreement_score"] for line in aligned_lines]) / len(aligned_lines) if aligned_lines else 0
        
        return {
            "raw_text": raw_text,
            "lines": aligned_lines,
            "ocr_confidence": ocr_confidence
        }
