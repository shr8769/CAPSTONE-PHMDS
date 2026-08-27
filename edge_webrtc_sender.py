import argparse
import asyncio
import base64
import json
import socket
import time
import os
import cv2
import numpy as np

import threading
import serial
import firebase_admin
from firebase_admin import credentials, firestore

from aiortc import (
    RTCPeerConnection,
    RTCSessionDescription,
    RTCConfiguration,
    RTCIceServer,
    VideoStreamTrack,
)
from aiortc.sdp import candidate_from_sdp
from av import VideoFrame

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
                blank = np.zeros((720, 1280, 3), dtype=np.uint8)
                cv2.putText(blank, "Waiting for UDP frames...", (60, 120), cv2.FONT_HERSHEY_SIMPLEX, 1.6, (0, 255, 255), 3)
                return blank
            return self._frame.copy()

class UDPVideoTrack(VideoStreamTrack):
    def __init__(self, shared_buffer: SharedFrameBuffer, fps: int = 30) -> None:
        super().__init__()
        self.shared_buffer = shared_buffer
        self.frame_interval = 1.0 / max(1, fps)

    async def recv(self) -> VideoFrame:
        pts, time_base = await self.next_timestamp()
        image = await self.shared_buffer.get_frame()
        frame = VideoFrame.from_ndarray(image, format="bgr24")
        frame.pts = pts
        frame.time_base = time_base
        await asyncio.sleep(self.frame_interval)
        return frame

class UDPReceiver:
    def __init__(
        self, host: str, port: int, shared_buffer: SharedFrameBuffer, stop_event: asyncio.Event, show_local_preview: bool
    ) -> None:
        self.host = host
        self.port = port
        self.shared_buffer = shared_buffer
        self.prev_time = time.time()
        self.stop_event = stop_event
        self.show_local_preview = show_local_preview
        self.window_name = "Edge Cam Local"

    @staticmethod
    def _extract_frame_field(message) -> str | None:
        for key in ("frame", "image", "frame_b64", "payload", "data"):
            value = message.get(key)
            if isinstance(value, str) and value:
                return value
        return None

    @staticmethod
    def _to_int(value, default=0) -> int:
        try:
            return int(float(value))
        except (TypeError, ValueError):
            return default

    def _draw_detections(self, frame: np.ndarray, detections, fps: float) -> np.ndarray:
        output = frame.copy()
        if not isinstance(detections, list):
            detections = []
        h_frame, w_frame = output.shape[:2]

        for detection in detections:
            if not isinstance(detection, dict):
                continue
            label = str(detection.get("label", "object"))
            confidence = float(detection.get("confidence", 0))
            box = detection.get("box", {})
            x, y, w, h = float(box.get("x", 0)), float(box.get("y", 0)), float(box.get("w", 0)), float(box.get("h", 0))
            x1, y1 = max(0, self._to_int(x - w / 2)), max(0, self._to_int(y - h / 2))
            x2, y2 = min(w_frame - 1, self._to_int(x + w / 2)), min(h_frame - 1, self._to_int(y + h / 2))

            color = (0, 255, 0) if confidence >= 70 else (0, 255, 255) if confidence >= 40 else (0, 0, 255)
            cv2.rectangle(output, (x1, y1), (x2, y2), color, 2)
            label_text = f"{label} {confidence:.1f}%"
            cv2.putText(output, label_text, (x1 + 5, max(12, y1 - 5)), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 2)

        cv2.putText(output, f"FPS: {fps:.1f}", (10, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 255, 255), 2)
        cv2.putText(output, f"Objects: {len(detections)}", (10, 60), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 255, 255), 2)
        return output

    async def run(self) -> None:
        loop = asyncio.get_running_loop()
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.bind((self.host, self.port))
        sock.setblocking(False)
        print(f"[UDP] Listening on {self.host}:{self.port}")

        try:
            while not self.stop_event.is_set():
                try:
                    packet, _ = await loop.sock_recvfrom(sock, 65535)
                except Exception:
                    await asyncio.sleep(0.01)
                    continue

                try:
                    payload = json.loads(packet.decode("utf-8"))
                    b64 = self._extract_frame_field(payload)
                    if not b64:
                        continue
                    jpg_bytes = base64.b64decode(b64)
                    arr = np.frombuffer(jpg_bytes, dtype=np.uint8)
                    frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
                    if frame is None:
                        print("[UDP] Warning: cv2.imdecode returned None")
                        continue
                        
                    print(f"[UDP] Received frame shape: {frame.shape}")
                    
                    curr_time = time.time()
                    delta = max(curr_time - self.prev_time, 1e-6)
                    fps = 1.0 / delta
                    self.prev_time = curr_time

                    detections = payload.get("detections", [])
                    frame_with_overlay = self._draw_detections(frame, detections, fps)
                    await self.shared_buffer.set_frame(frame_with_overlay)

                    if self.show_local_preview:
                        display_frame = cv2.resize(frame_with_overlay, (960, 960))
                        cv2.imshow(self.window_name, display_frame)
                        if cv2.waitKey(1) & 0xFF == ord("q"):
                            print("[UDP] 'q' pressed in preview window. Stopping sender.")
                            self.stop_event.set()
                            break
                except Exception as exc:
                    print(f"[UDP] Decode Error: {exc}")
        finally:
            sock.close()
            if self.show_local_preview:
                cv2.destroyAllWindows()


class FirestoreSignaling:
    def __init__(self, service_account_path: str, session_id: str):
        if not firebase_admin._apps:
            cred = credentials.Certificate(service_account_path)
            firebase_admin.initialize_app(cred)
        self.db = firestore.client()
        self.session_id = session_id
        
        # Match the React app's signaling document path: signaling/{sessionId}
        self.signaling_ref = self.db.collection('signaling').document(self.session_id)
        
    async def set_offer(self, offer: RTCSessionDescription):
        # The React app expects the 'offer' field inside the signaling document
        self.signaling_ref.set({
            'offer': {
                'type': offer.type,
                'sdp': offer.sdp
            }
        }, merge=True)
        print("[Signal] Offer written to Firestore")

    async def wait_for_answer(self, timeout_sec: int = 60) -> RTCSessionDescription:
        print("[Signal] Waiting for answer from Doctor Portal...")
        loop = asyncio.get_running_loop()
        answer_future = loop.create_future()

        def on_snapshot(doc_snapshot, changes, read_time):
            print(f"[Signal DEBUG] on_snapshot fired! {len(doc_snapshot)} docs")
            for doc in doc_snapshot:
                if doc.exists:
                    data = doc.to_dict()
                    print(f"[Signal DEBUG] keys in data: {data.keys() if data else 'None'}")
                    if data and 'answer' in data and not answer_future.done():
                        print("[Signal DEBUG] Found answer! Resolving future...")
                        loop.call_soon_threadsafe(answer_future.set_result, data['answer'])

        watch = self.signaling_ref.on_snapshot(on_snapshot)
        
        try:
            answer_data = await asyncio.wait_for(answer_future, timeout_sec)
            return RTCSessionDescription(sdp=answer_data['sdp'], type=answer_data['type'])
        finally:
            watch.unsubscribe()

    def send_ice_candidate(self, candidate):
        # Python script is the "patient" (sender). Write to ice_patient field.
        self.signaling_ref.set({
            'ice_patient': {
                'candidate': candidate.candidate,
                'sdpMid': candidate.sdpMid,
                'sdpMLineIndex': candidate.sdpMLineIndex
            }
        }, merge=True)
        print(f"[Signal] Local ICE Candidate sent")

    async def listen_for_remote_candidates(self, pc: RTCPeerConnection):
        print("[Signal] Listening for remote ICE candidates...")
        loop = asyncio.get_running_loop()
        
        def on_snapshot(doc_snapshot, changes, read_time):
            for doc in doc_snapshot:
                if doc.exists:
                    data = doc.to_dict()
                    # Listen for doctor's ICE candidates
                    if data and 'ice_doctor' in data:
                        cand_data = data['ice_doctor']
                        if not cand_data: return
                        
                        candidate_sdp = str(cand_data.get("candidate", "")).strip()
                        if candidate_sdp.startswith("candidate:"):
                            candidate_sdp = candidate_sdp[len("candidate:"):]
                        
                        try:
                            rtc = candidate_from_sdp(candidate_sdp)
                            rtc.sdpMid = cand_data.get("sdpMid")
                            rtc.sdpMLineIndex = cand_data.get("sdpMLineIndex")
                            asyncio.run_coroutine_threadsafe(pc.addIceCandidate(rtc), loop)
                            print("[Signal] Remote ICE Candidate added")
                        except Exception as e:
                            pass

        watch = self.signaling_ref.on_snapshot(on_snapshot)
        while True:
            await asyncio.sleep(1) # keep alive


async def run_sender(args: argparse.Namespace) -> None:
    signaling = FirestoreSignaling(
        service_account_path=args.service_account,
        session_id=args.session_id,
    )

    stop_event = asyncio.Event()
    shared_buffer = SharedFrameBuffer()
    udp_receiver = UDPReceiver(
        args.udp_host, args.udp_port, shared_buffer, stop_event, not args.no_local_preview
    )

    rtc_config = RTCConfiguration(
        iceServers=[RTCIceServer(urls=["stun:stun.l.google.com:19302"])]
    )
    pc = RTCPeerConnection(configuration=rtc_config)
    track = UDPVideoTrack(shared_buffer=shared_buffer, fps=args.fps)
    pc.addTrack(track)

    # Create DataChannel for telemetry
    telemetry_channel = pc.createDataChannel("telemetry")

    async def serial_reader():
        if not args.port:
            return
        print(f"[*] Attempting to connect to {args.port} at {args.baud} baud...")
        try:
            ser = serial.Serial(args.port, args.baud, timeout=1)
            print(f"[+] Connected to {args.port} successfully.")
        except Exception as e:
            print(f"[-] Failed to open serial port {args.port}: {e}")
            return
            
        loop = asyncio.get_running_loop()
        
        def read_loop():
            while not stop_event.is_set():
                if ser.in_waiting > 0:
                    line = ser.readline().decode('utf-8', errors='ignore').strip()
                    if line and telemetry_channel.readyState == "open":
                        try:
                            # Validate it's a number
                            float(line)
                            # Send directly over WebRTC DataChannel!
                            loop.call_soon_threadsafe(telemetry_channel.send, line)
                        except Exception:
                            pass
                else:
                    time.sleep(0.01)
            ser.close()
            print("[*] Serial port closed.")
            
        await loop.run_in_executor(None, read_loop)

    @pc.on("icecandidate")
    async def on_icecandidate(candidate) -> None:
        if candidate is None:
            return
        # Run synchronously since google-cloud-firestore python SDK is sync
        signaling.send_ice_candidate(candidate)

    @pc.on("connectionstatechange")
    async def on_state_change() -> None:
        print(f"[WebRTC] state={pc.connectionState}")

    offer = await pc.createOffer()
    await pc.setLocalDescription(offer)

    await signaling.set_offer(pc.localDescription)

    candidate_task = asyncio.create_task(signaling.listen_for_remote_candidates(pc))
    
    # Start the UDP receiver (and OpenCV window) immediately!
    udp_task = asyncio.create_task(udp_receiver.run())
    
    # Start the serial reader if port is provided
    serial_task = asyncio.create_task(serial_reader())
    
    try:
        answer = await signaling.wait_for_answer(timeout_sec=120)
        await pc.setRemoteDescription(answer)
        print("[Signal] Remote Description set!")
    except Exception as e:
        print(f"[Signal] Could not connect to WebRTC (Doctor Portal): {e}")
        print("[Signal] Continuing with local OpenCV preview only...")

    try:
        while not stop_event.is_set():
            if udp_task.done():
                stop_event.set()
                break
            await asyncio.sleep(1)
    finally:
        udp_task.cancel()
        candidate_task.cancel()
        serial_task.cancel()
        await pc.close()

def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="UDP base64 -> WebRTC sender with Firestore signaling")
    parser.add_argument("--udp-host", default="0.0.0.0", help="UDP bind host")
    parser.add_argument("--udp-port", type=int, default=5005, help="UDP bind port")
    parser.add_argument("--fps", type=int, default=30, help="Target WebRTC FPS")
    parser.add_argument("--session-id", required=True, help="Consultation document ID in Firestore")
    parser.add_argument("--service-account", default="cap-final-work-firebase-adminsdk-fbsvc-37a79d6f01.json", help="Path to Firebase service account JSON")
    parser.add_argument("--no-local-preview", action="store_true", help="Disable local OpenCV preview window")
    parser.add_argument("--port", default=None, help="Serial COM port (e.g. COM3 or /dev/ttyUSB0)")
    parser.add_argument("--baud", type=int, default=115200, help="Baud rate (default: 115200)")
    return parser.parse_args()

if __name__ == "__main__":
    args = parse_args()
    try:
        asyncio.run(run_sender(args))
    except KeyboardInterrupt:
        pass
