import cv2
import time

def list_cameras():
    print("Scanning for available cameras (reading 20 frames to allow warmup)...")
    working_cams = []
    for i in range(5):
        cap = cv2.VideoCapture(i, cv2.CAP_DSHOW)
        if cap.isOpened():
            # Warmup
            for _ in range(20):
                cap.read()
                time.sleep(0.05)
            
            ret, frame = cap.read()
            if ret:
                h, w = frame.shape[:2]
                print(f"Camera Index {i}: Working! Resolution: {w}x{h}, Mean brightness: {frame.mean():.1f}")
                working_cams.append(i)
            else:
                print(f"Camera Index {i}: Opens, but returns empty frames.")
            cap.release()
        else:
            print(f"Camera Index {i}: Not available.")
            
    print("\nAvailable Camera Indices:", working_cams)

if __name__ == "__main__":
    list_cameras()
