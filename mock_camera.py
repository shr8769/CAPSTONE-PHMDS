import cv2
import socket
import json
import base64
import time

UDP_IP = "127.0.0.1"
UDP_PORT = 5005

sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
cap = cv2.VideoCapture(1)  # 0 = built-in webcam, 1 = USB AI cam

print(f"Streaming webcam to {UDP_IP}:{UDP_PORT} via UDP...")

while True:
    ret, frame = cap.read()
    if not ret:
        continue

    # Resize for faster streaming (WebRTC will rescale anyway)
    frame = cv2.resize(frame, (640, 480))
    
    # Encode as JPEG
    _, buffer = cv2.imencode('.jpg', frame, [int(cv2.IMWRITE_JPEG_QUALITY), 60])
    
    # Encode as base64
    b64 = base64.b64encode(buffer).decode('utf-8')
    
    # Send as JSON (mocking the Node-RED hardware format)
    payload = json.dumps({
        "frame": b64,
        "detections": [{"label": "Mock Lesion", "confidence": 98.5, "box": {"x": 320, "y": 240, "w": 100, "h": 100}}]
    })
    
    # UDP packets have a max size. If the frame is too large, it will fail.
    # We lowered the resolution and JPEG quality to ensure it fits in a single 64KB UDP packet.
    try:
        sock.sendto(payload.encode('utf-8'), (UDP_IP, UDP_PORT))
    except Exception as e:
        print("Packet too large or send error:", e)

    time.sleep(1/30.0) # 30 FPS
