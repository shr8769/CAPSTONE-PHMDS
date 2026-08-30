"""
PHMDS Edge Device Sender (Firebase Only)
========================================
Single script. Runs on the PATIENT side (your Windows laptop with the AI cam).
Streams video (USB AI cam) and sensor data (optional serial) 
directly to the Doctor Portal via Firebase Firestore.

Usage:
  # Camera only:
  venv\Scripts\python.exe edge_webrtc_sender.py

  # Camera + ECG/Sensor:
  venv\Scripts\python.exe edge_webrtc_sender.py --port COM6
"""
import argparse
import asyncio
import time
import threading
import base64
import cv2
import numpy as np
import serial
import json
import socket
import logging

import firebase_admin
from firebase_admin import credentials, firestore

logging.basicConfig(level=logging.INFO)

# ─────────────────────────────────────────────
#  UDP VIDEO RECEIVER (for Node-RED AI CAM)
# ─────────────────────────────────────────────
class SharedFrameBuffer:
    def __init__(self) -> None:
        self._frame = None
        self._lock = asyncio.Lock()

    async def set_frame(self, frame: np.ndarray) -> None:
        async with self._lock:
            self._frame = frame

    async def get_frame(self) -> np.ndarray:
        async with self._lock:
            if self._frame is None:
                blank = np.zeros((480, 640, 3), dtype=np.uint8)
                cv2.putText(blank, "Waiting for AI Cam UDP...", (40, 240), cv2.FONT_HERSHEY_SIMPLEX, 1.2, (0, 0, 255), 2)
                return blank
            return self._frame.copy()


class UDPReceiver:
    def __init__(self, host: str, port: int, shared_buffer: SharedFrameBuffer, stop_event: threading.Event) -> None:
        self.host = host
        self.port = port
        self.shared_buffer = shared_buffer
        self.prev_time = time.time()
        self.stop_event = stop_event

    @staticmethod
    def _extract_frame_field(message) -> str | None:
        for key in ("frame", "image", "frame_b64", "payload", "data"):
            value = message.get(key)
            if isinstance(value, str) and value:
                return value
        return None

    def _draw_detections(self, frame: np.ndarray, detections: list, fps: float) -> np.ndarray:
        for det in detections:
            box = det.get("box", {})
            x = int(box.get("x", 0))
            y = int(box.get("y", 0))
            w = int(box.get("w", 0))
            h = int(box.get("h", 0))
            
            label = det.get("label", "Unknown")
            conf = det.get("confidence", 0.0)

            # Draw box and label
            cv2.rectangle(frame, (x, y), (x + w, y + h), (0, 255, 0), 2)
            cv2.putText(frame, f"{label} {conf:.1f}%", (x, max(0, y - 10)),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 2)
                        
        cv2.putText(frame, f"UDP FPS: {fps:.1f}", (10, 30),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 0), 2)
        return frame

    async def run(self) -> None:
        loop = asyncio.get_running_loop()
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.bind((self.host, self.port))
        sock.setblocking(False)
        print(f"[UDP] Listening for AI Camera on {self.host}:{self.port}")

        try:
            while not self.stop_event.is_set():
                try:
                    packet, _ = await loop.sock_recvfrom(sock, 65535)
                except Exception:
                    await asyncio.sleep(0.01)
                    continue

                try:
                    decoded_packet = packet.decode("utf-8").strip()
                    try:
                        payload = json.loads(decoded_packet)
                        b64 = self._extract_frame_field(payload)
                        detections = payload.get("detections", [])
                    except json.JSONDecodeError:
                        # Fallback: maybe the node is sending raw base64 string directly
                        b64 = decoded_packet
                        detections = []

                    if getattr(b64, 'startswith', None) and b64.startswith("data:image"):
                        b64 = b64.split(",", 1)[-1]
                        
                    if not b64:
                        continue
                        
                    jpg_bytes = base64.b64decode(b64)
                    arr = np.frombuffer(jpg_bytes, dtype=np.uint8)
                    frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
                    if frame is None:
                        continue
                        
                    curr_time = time.time()
                    delta = max(curr_time - self.prev_time, 1e-6)
                    fps = 1.0 / delta
                    self.prev_time = curr_time

                    detections = payload.get("detections", [])
                    if isinstance(detections, str):
                        try:
                            detections = json.loads(detections)
                        except:
                            detections = []
                    
                    frame_with_overlay = self._draw_detections(frame, detections, fps)
                    await self.shared_buffer.set_frame(frame_with_overlay)
                except Exception as e:
                    print(f"[UDP Error] Failed to process packet: {e} | Packet start: {packet[:50]}")
        finally:
            sock.close()


# ─────────────────────────────────────────────
#  MAIN SENDER
# ─────────────────────────────────────────────
async def run_sender(args: argparse.Namespace) -> None:
    # Initialize Firebase
    if not firebase_admin._apps:
        cred = credentials.Certificate(args.service_account)
        firebase_admin.initialize_app(cred)
    db = firestore.client()
    
    stop_event = threading.Event()
    shared_buffer = SharedFrameBuffer()

    # Start UDP receiver
    udp_receiver = UDPReceiver(args.udp_host, args.udp_port, shared_buffer, stop_event)
    udp_task = asyncio.create_task(udp_receiver.run())

    # ── Serial reader for ECG/vitals sensor ──
    async def serial_reader():
        if not args.port:
            print("[Sensor] No --port specified. Sensor data disabled.")
            return
        print(f"[Sensor] Connecting to {args.port} at {args.baud} baud...")
        try:
            ser = serial.Serial(args.port, args.baud, timeout=1)
            print(f"[Sensor] Connected to {args.port}!")
        except Exception as e:
            print(f"[Sensor] Could not open {args.port}: {e}")
            return

        sensor_ref = db.collection('live_sensor').document(args.session_id)
        
        while not stop_event.is_set():
            try:
                if ser.in_waiting > 0:
                    line = ser.readline().decode('utf-8', errors='ignore').strip()
                    if line:
                        try:
                            val = float(line)
                            # Push to Firebase asynchronously to not block
                            asyncio.create_task(asyncio.to_thread(sensor_ref.set, {'val': val, 'ts': time.time()}))
                        except:
                            pass
                else:
                    await asyncio.sleep(0.01)
            except Exception:
                await asyncio.sleep(0.01)
        ser.close()
        print("[Sensor] Serial port closed.")

    serial_task = asyncio.create_task(serial_reader())

    # ── Firebase Video Relay (primary) ──
    async def _relay_loop():
        path = f"live_stream/{args.session_id}"
        frame_ref = db.document(path)
        print(f"[Firebase Relay] \U0001f534 LIVE \u2014 streaming to Firestore: {path}")
        
        write_task = None
        
        def _do_write(b64_data):
            try:
                # User requested explicit logging with timestamp, path, size, success
                start_t = time.time()
                frame_ref.set({'frame': b64_data, 'ts': start_t})
                payload_size = len(b64_data.encode('utf-8'))
                print(f"[{start_t:.2f}] [SUCCESS] path={path} size={payload_size} bytes")
            except Exception as e:
                print(f"[{time.time():.2f}] [FAILURE] path={path} error={e}")

        while not stop_event.is_set():
            frame = await shared_buffer.get_frame()
            
            # Preserve aspect ratio while scaling height down to 240
            h, w = frame.shape[:2]
            scale = 240.0 / h
            new_w = int(w * scale)
            small = cv2.resize(frame, (new_w, 240))
            _, buf = cv2.imencode('.jpg', small, [cv2.IMWRITE_JPEG_QUALITY, 40])
            b64 = base64.b64encode(buf).decode('utf-8')
            
            # Start background write if previous is done, to avoid lagging behind
            if write_task is None or write_task.done():
                write_task = asyncio.create_task(asyncio.to_thread(_do_write, b64))
                
            await asyncio.sleep(0.1)  # Max 10 FPS

    relay_task = asyncio.create_task(_relay_loop())

    # ── Keep alive ──
    print("[*] System running. Press Ctrl+C to stop.")
    try:
        while True:
            await asyncio.sleep(1)
    except KeyboardInterrupt:
        pass
    finally:
        stop_event.set()
        serial_task.cancel()
        relay_task.cancel()
        udp_task.cancel()
        print("[*] Stream stopped. Goodbye!")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="PHMDS Edge Device Sender (Firebase Only)")
    parser.add_argument("--session-id", default="default_session",
                        help="Session ID (must match Doctor Portal)")
    parser.add_argument("--service-account",
                        default="cap-final-work-firebase-adminsdk-fbsvc-37a79d6f01.json",
                        help="Firebase service account JSON path")
    parser.add_argument("--udp-host", default="0.0.0.0",
                        help="UDP bind host for AI cam")
    parser.add_argument("--udp-port", type=int, default=5005,
                        help="UDP bind port for AI cam")
    parser.add_argument("--port", default=None,
                        help="Serial COM port for sensor, e.g. COM6 or /dev/ttyUSB0")
    parser.add_argument("--baud", type=int, default=115200,
                        help="Sensor baud rate (default: 115200)")
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    asyncio.run(run_sender(args))
