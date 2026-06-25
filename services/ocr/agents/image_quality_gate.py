import logging
import cv2
import numpy as np

logger = logging.getLogger(__name__)

BLUR_THRESHOLD = 50.0     # Laplacian variance below this = blurry
BRIGHTNESS_LOW = 40       # Mean pixel value below this = too dark
BRIGHTNESS_HIGH = 240     # Mean pixel value above this = washed out

class ImageQualityGate:
    def evaluate(self, image_path: str) -> dict:
        """
        Evaluates image quality using OpenCV.
        Checks blur (Laplacian variance), brightness, and minimum resolution.
        """
        logger.info(f"Scanning image quality for {image_path}...")
        
        issues = []
        
        try:
            img = cv2.imread(image_path)
            if img is None:
                return {"status": "bad", "issues": ["Image file could not be read"], "retry_required": True,
                        "recapture_instruction": "The uploaded file could not be opened. Please upload a valid image.",
                        "quality_score": 0.0}
            
            h, w = img.shape[:2]
            gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
            
            # 1. Blur detection (Laplacian variance)
            laplacian_var = cv2.Laplacian(gray, cv2.CV_64F).var()
            if laplacian_var < BLUR_THRESHOLD:
                issues.append(f"Image is blurry (sharpness={laplacian_var:.1f}, min={BLUR_THRESHOLD})")
                
            # 2. Brightness check
            mean_brightness = np.mean(gray)
            if mean_brightness < BRIGHTNESS_LOW:
                issues.append(f"Image is too dark (brightness={mean_brightness:.0f})")
            elif mean_brightness > BRIGHTNESS_HIGH:
                issues.append(f"Image is overexposed (brightness={mean_brightness:.0f})")
                
            # 3. Resolution check
            if h < 300 or w < 200:
                issues.append(f"Image resolution too low ({w}x{h})")
                
            # Calculate a quality score 0-1
            blur_score = min(laplacian_var / (BLUR_THRESHOLD * 4), 1.0)
            bright_score = 1.0 if BRIGHTNESS_LOW <= mean_brightness <= BRIGHTNESS_HIGH else 0.5
            res_score = 1.0 if h >= 300 and w >= 200 else 0.3
            quality_score = round((blur_score * 0.5 + bright_score * 0.3 + res_score * 0.2), 2)
            
        except Exception as e:
            logger.error(f"Image quality check failed: {e}")
            return {"status": "bad", "issues": [str(e)], "retry_required": True,
                    "recapture_instruction": "Image quality check encountered an error.",
                    "quality_score": 0.0}
        
        status = "bad" if len(issues) >= 2 else ("acceptable" if issues else "good")
        
        return {
            "status": status,
            "issues": issues,
            "retry_required": status == "bad",
            "recapture_instruction": "Please retake the photo ensuring the entire page is visible, well-lit, and in focus." if issues else "",
            "quality_score": quality_score
        }
