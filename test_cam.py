import cv2
import time

cap = cv2.VideoCapture(1, cv2.CAP_DSHOW)
if not cap.isOpened():
    cap = cv2.VideoCapture(0, cv2.CAP_DSHOW)

if not cap.isOpened():
    print("Failed to open camera")
    exit()

print("Camera opened, reading 10 frames...")
for i in range(10):
    ret, frame = cap.read()
    if ret:
        cv2.imwrite(f"frame_{i}.jpg", frame)
    time.sleep(0.1)

cap.release()
print("Done.")
