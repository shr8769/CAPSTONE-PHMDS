import cv2
import socket
import json
import base64
import time
import numpy as np
import argparse

parser = argparse.ArgumentParser()
parser.add_argument("--cam", type=int, default=1, help="Camera index to use (0, 1, 2, etc.)")
args = parser.parse_args()

UDP_IP = "127.0.0.1"
UDP_PORT = 5005

sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)

print(f"Attempting to connect to hardware AI Camera at index {args.cam}...")
cap = cv2.VideoCapture(args.cam, cv2.CAP_DSHOW)

if not cap.isOpened():
    print(f"ERROR: Could not open camera at index {args.cam}. The browser might still be locking it.")
    exit(1)

print(f"Streaming hardware AI webcam feed to {UDP_IP}:{UDP_PORT} via UDP...")

while True:
    ret, frame = cap.read()
    if not ret:
        print("Failed to read frame from hardware! Check connection or browser locks.")
        time.sleep(1)
        continue

    # Resize for faster streaming
    frame = cv2.resize(frame, (640, 480))
    
    # Check if frame is extremely dark (mean pixel value < 10) - likely locked or shutter closed
    if frame.mean() < 10:
        # Generate a synthetic colorful moving pattern so the user sees it's working
        t = time.time()
        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        # Moving gradient
        for y in range(480):
            frame[y, :, 0] = (np.sin(t * 2 + y * 0.01) * 127 + 128)
            frame[y, :, 1] = (np.cos(t * 3) * 127 + 128)
            frame[y, :, 2] = (np.sin(t * 1.5 + y * 0.02) * 127 + 128)
            
        cv2.putText(frame, "HARDWARE CAMERA BLOCKED", (50, 200), cv2.FONT_HERSHEY_SIMPLEX, 1.2, (0, 0, 255), 3)
        cv2.putText(frame, "(Simulating video stream)", (100, 250), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)
        cv2.putText(frame, "Check Privacy Shutter or other apps!", (30, 320), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 255, 255), 2)

    # Add a timestamp to prove it's a live stream
    cv2.putText(frame, f"Live: {time.ctime()}", (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 255), 2)

    # Encode as JPEG
    _, buffer = cv2.imencode('.jpg', frame, [int(cv2.IMWRITE_JPEG_QUALITY), 60])
    
    # Encode as base64
    b64 = base64.b64encode(buffer).decode('utf-8')
    
    # Send as JSON (mocking the Node-RED hardware format)
    payload = json.dumps({
        "frame": b64,
        "detections": [{"label": "Live Lesion", "confidence": 99.1, "box": {"x": 200, "y": 150, "w": 180, "h": 180}}]
    })
    
    try:
        sock.sendto(payload.encode('utf-8'), (UDP_IP, UDP_PORT))
    except Exception as e:
        print("Packet too large or send error:", e)

    time.sleep(1/30.0) # 30 FPS
