import cv2
import time

print("Testing camera 1 with default backend...")
cap = cv2.VideoCapture(1)
if cap.isOpened():
    for _ in range(10): cap.read(); time.sleep(0.05)
    ret, frame = cap.read()
    if ret: print(f"Default Backend Mean Brightness: {frame.mean():.1f}")
    else: print("Default Backend: Empty frame")
    cap.release()
else:
    print("Default Backend: Could not open")

print("Testing camera 1 with MSMF backend...")
cap = cv2.VideoCapture(1, cv2.CAP_MSMF)
if cap.isOpened():
    for _ in range(10): cap.read(); time.sleep(0.05)
    ret, frame = cap.read()
    if ret: print(f"MSMF Backend Mean Brightness: {frame.mean():.1f}")
    else: print("MSMF Backend: Empty frame")
    cap.release()
else:
    print("MSMF Backend: Could not open")
