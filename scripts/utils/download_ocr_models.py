import os
import easyocr
from paddleocr import PaddleOCR

def download_models():
    print("Initializing EasyOCR to trigger offline weights download...")
    easyocr_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'models', 'easyocr')
    os.makedirs(easyocr_dir, exist_ok=True)
    reader = easyocr.Reader(['en'], model_storage_directory=easyocr_dir)
    
    print("Initializing PaddleOCR to trigger offline weights download...")
    ocr = PaddleOCR(use_angle_cls=True, lang='en')
    
    print("Offline weights cached successfully! Ready for zero-network execution.")

if __name__ == "__main__":
    download_models()
