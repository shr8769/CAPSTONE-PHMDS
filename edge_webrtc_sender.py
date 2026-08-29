"""
PHMDS Edge Device Sender
========================
Single script. Runs on the PATIENT side (your Windows laptop with the AI cam).
Streams video (USB AI cam) + audio (microphone) + sensor data (optional serial)
to the Doctor Portal via WebRTC, using Firebase for signaling.

Usage:
  # Camera only (no sensor):
  venv\Scripts\python.exe edge_webrtc_sender.py

  # Camera + ECG/Sensor:
  venv\Scripts\python.exe edge_webrtc_sender.py --port COM6

  # Use a specific camera index:
  venv\Scripts\python.exe edge_webrtc_sender.py --camera 1
"""
import argparse
import asyncio
import time
import threading
import base64
import cv2
import numpy as np
import serial

import firebase_admin
from firebase_admin import credentials, firestore

import pyaudio
from av.audio.frame import AudioFrame
from aiortc.mediastreams import AudioStreamTrack
from aiortc import (
    RTCPeerConnection,
    RTCSessionDescription,
    RTCConfiguration,
    RTCIceServer,
    VideoStreamTrack,
)
from aiortc.sdp import candidate_from_sdp
from av import VideoFrame


# ─────────────────────────────────────────────
#  CAMERA VIDEO TRACK  (directly reads USB cam)
# ─────────────────────────────────────────────
class CameraVideoTrack(VideoStreamTrack):
    """Opens the USB AI camera directly. No UDP middleman."""

    def __init__(self, camera_index: int = 1, fps: int = 20) -> None:
        super().__init__()
        self.fps = fps
        self.frame_interval = 1.0 / fps
        self._cap = cv2.VideoCapture(camera_index)
        if not self._cap.isOpened():
            print(f"[Camera] WARNING: Camera index {camera_index} not found. Trying index 0...")
            self._cap = cv2.VideoCapture(0)
        self._cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
        self._cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
        self._cap.set(cv2.CAP_PROP_FPS, fps)
        self._loop = None
        print(f"[Camera] Opened at {int(self._cap.get(cv2.CAP_PROP_FRAME_WIDTH))}x"
              f"{int(self._cap.get(cv2.CAP_PROP_FRAME_HEIGHT))}")

    def _read_frame_sync(self):
        ret, frame = self._cap.read()
        if not ret or frame is None:
            return np.zeros((480, 640, 3), dtype=np.uint8)
        return frame

    async def recv(self) -> VideoFrame:
        pts, time_base = await self.next_timestamp()
        loop = asyncio.get_running_loop()
        image = await loop.run_in_executor(None, self._read_frame_sync)
        vf = VideoFrame.from_ndarray(image, format="bgr24")
        vf.pts = pts
        vf.time_base = time_base
        return vf

    def stop(self):
        super().stop()
        try:
            self._cap.release()
        except Exception:
            pass


# ─────────────────────────────────────────────
#  MICROPHONE AUDIO TRACK
# ─────────────────────────────────────────────
class PyAudioTrack(AudioStreamTrack):
    kind = "audio"

    def __init__(self):
        super().__init__()
        self.p = pyaudio.PyAudio()
        self.rate = 8000
        self.chunk = 160  # 20ms frame
        self.stream = self.p.open(
            format=pyaudio.paInt16, channels=1, rate=self.rate,
            input=True, frames_per_buffer=self.chunk
        )

    async def recv(self):
        pts, time_base = await self.next_timestamp()
        loop = asyncio.get_running_loop()
        try:
            data = await loop.run_in_executor(None, self.stream.read, self.chunk)
        except Exception:
            data = b'\x00' * (self.chunk * 2)
        frame = AudioFrame(format='s16', layout='mono', samples=self.chunk)
        frame.planes[0].update(data)
        frame.pts = pts
        frame.sample_rate = self.rate
        frame.time_base = time_base
        return frame

    def stop(self):
        super().stop()
        try:
            self.stream.stop_stream()
            self.stream.close()
            self.p.terminate()
        except Exception:
            pass


# ─────────────────────────────────────────────
#  FIREBASE SIGNALING
# ─────────────────────────────────────────────
class FirestoreSignaling:
    def __init__(self, service_account_path: str, session_id: str):
        if not firebase_admin._apps:
            cred = credentials.Certificate(service_account_path)
            firebase_admin.initialize_app(cred)
        self.db = firestore.client()
        self.session_id = session_id
        self.signaling_ref = self.db.collection('signaling').document(self.session_id)
        self._added_candidates = set()

    async def set_offer(self, offer: RTCSessionDescription):
        """Wipe old session data and write fresh offer."""
        self.signaling_ref.set({
            'offer': {'type': offer.type, 'sdp': offer.sdp}
        })
        print("[Signal] Fresh offer written to Firestore (session wiped)")

    async def wait_for_answer(self, timeout_sec: int = 120) -> RTCSessionDescription:
        print("[Signal] Waiting for Doctor Portal to answer...")
        loop = asyncio.get_running_loop()
        answer_future = loop.create_future()

        def on_snapshot(doc_snapshot, changes, read_time):
            for doc in doc_snapshot:
                if doc.exists:
                    data = doc.to_dict()
                    if data and 'answer' in data and not answer_future.done():
                        print("[Signal] Answer received from Doctor Portal!")
                        loop.call_soon_threadsafe(answer_future.set_result, data['answer'])

        watch = self.signaling_ref.on_snapshot(on_snapshot)
        try:
            answer_data = await asyncio.wait_for(answer_future, timeout_sec)
            return RTCSessionDescription(sdp=answer_data['sdp'], type=answer_data['type'])
        finally:
            watch.unsubscribe()

    def send_ice_candidate(self, candidate):
        """Push ICE candidate into an array so none are overwritten."""
        self.signaling_ref.set({
            'ice_patient': firestore.ArrayUnion([{
                'candidate': candidate.candidate,
                'sdpMid': candidate.sdpMid,
                'sdpMLineIndex': candidate.sdpMLineIndex
            }])
        }, merge=True)

    async def listen_for_remote_candidates(self, pc: RTCPeerConnection):
        print("[Signal] Listening for Doctor ICE candidates...")
        loop = asyncio.get_running_loop()

        def on_snapshot(doc_snapshot, changes, read_time):
            for doc in doc_snapshot:
                if not doc.exists:
                    continue
                data = doc.to_dict()
                if not data or 'ice_doctor' not in data:
                    continue
                cand_array = data['ice_doctor']
                if not isinstance(cand_array, list):
                    cand_array = [cand_array]

                for cand_data in cand_array:
                    if not cand_data:
                        continue
                    raw = str(cand_data.get("candidate", "")).strip()
                    sdp = raw[len("candidate:"):] if raw.startswith("candidate:") else raw
                    if not sdp or sdp in self._added_candidates:
                        continue
                    self._added_candidates.add(sdp)
                    if pc.remoteDescription is None:
                        continue
                    try:
                        rtc = candidate_from_sdp(sdp)
                        rtc.sdpMid = cand_data.get("sdpMid")
                        rtc.sdpMLineIndex = cand_data.get("sdpMLineIndex")
                        asyncio.run_coroutine_threadsafe(pc.addIceCandidate(rtc), loop)
                        print("[Signal] Remote ICE candidate added")
                    except Exception as e:
                        print(f"[Signal] ICE error: {e}")

        watch = self.signaling_ref.on_snapshot(on_snapshot)
        while True:
            await asyncio.sleep(1)


# ─────────────────────────────────────────────
#  MAIN SENDER
# ─────────────────────────────────────────────
async def run_sender(args: argparse.Namespace) -> None:
    signaling = FirestoreSignaling(
        service_account_path=args.service_account,
        session_id=args.session_id,
    )

    stop_event = asyncio.Event()

    # ── Build PeerConnection with multiple TURN servers ──
    rtc_config = RTCConfiguration(
        iceServers=[
            RTCIceServer(urls=["stun:stun.l.google.com:19302"]),
            RTCIceServer(urls=["stun:stun1.l.google.com:19302"]),
            RTCIceServer(urls=["stun:stun2.l.google.com:19302"]),
            # expressturn.com — reliable free TURN
            RTCIceServer(
                urls=["turn:relay1.expressturn.com:3478"],
                username="efITLKGCFWSHQCCYPL",
                credential="uS1C0gAMEFqAoF1A"
            ),
            # openrelay TCP fallback
            RTCIceServer(
                urls=["turn:openrelay.metered.ca:443?transport=tcp"],
                username="openrelayproject",
                credential="openrelayproject"
            ),
            # numb.viagenie.ca fallback
            RTCIceServer(
                urls=["turn:numb.viagenie.ca"],
                username="webrtc@live.com",
                credential="muazkh"
            ),
        ]
    )
    pc = RTCPeerConnection(configuration=rtc_config)

    # ── Add Camera Track (directly from USB cam) ──
    camera_track = CameraVideoTrack(camera_index=args.camera, fps=args.fps)
    pc.addTrack(camera_track)
    print(f"[Camera] Streaming from camera index {args.camera}")

    # ── Add Microphone Audio Track ──
    if not args.no_audio:
        try:
            audio_track = PyAudioTrack()
            pc.addTrack(audio_track)
            print("[Audio] Microphone track added.")
        except Exception as e:
            print(f"[Audio] Could not open microphone: {e}")

    # ── DataChannel for sensor telemetry ──
    telemetry_channel = pc.createDataChannel("telemetry")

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

        loop = asyncio.get_running_loop()

        def read_loop():
            while not stop_event.is_set():
                try:
                    if ser.in_waiting > 0:
                        line = ser.readline().decode('utf-8', errors='ignore').strip()
                        if line and telemetry_channel.readyState == "open":
                            float(line)  # validate it's a number
                            loop.call_soon_threadsafe(telemetry_channel.send, line)
                    else:
                        time.sleep(0.01)
                except Exception:
                    time.sleep(0.01)
            ser.close()
            print("[Sensor] Serial port closed.")

        await loop.run_in_executor(None, read_loop)

    # ── ICE / connection events ──
    @pc.on("icecandidate")
    async def on_icecandidate(candidate) -> None:
        if candidate is None:
            return
        signaling.send_ice_candidate(candidate)

    @pc.on("connectionstatechange")
    async def on_state_change() -> None:
        state = pc.connectionState
        print(f"[WebRTC] Connection state: {state}")
        if state == "connected":
            print("[WebRTC] ✅ WebRTC connected! Video via WebRTC (highest quality).")
        elif state in ("failed", "closed"):
            print("[WebRTC] ⚠️  WebRTC failed. Video is still streaming via Firebase relay.")
            # Don't set stop_event — Firebase relay keeps running

    # ── Create and send offer ──
    offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    await signaling.set_offer(pc.localDescription)

    # ── Start tasks in parallel ──
    serial_task = asyncio.create_task(serial_reader())

    # ── Firebase Video Relay (primary for cross-network) ──
    # Run in a plain daemon thread so it's 100% immune to WebRTC/asyncio failures
    relay_stop = threading.Event()
    def _relay_thread():
        frame_ref = signaling.db.collection('live_stream').document(args.session_id)
        cap = cv2.VideoCapture(args.camera)
        if not cap.isOpened():
            cap = cv2.VideoCapture(0)
        print("[Firebase Relay] \U0001f534 LIVE \u2014 streaming to Firestore (works on any network!)")
        while not relay_stop.is_set():
            ret, frame = cap.read()
            if ret:
                small = cv2.resize(frame, (480, 360))
                _, buf = cv2.imencode('.jpg', small, [cv2.IMWRITE_JPEG_QUALITY, 60])
                b64 = base64.b64encode(buf).decode('utf-8')
                try:
                    frame_ref.set({'frame': b64, 'ts': time.time()})
                except Exception as e:
                    print(f"[Firebase Relay] Write error: {e}")
            time.sleep(0.15)  # ~6-7 FPS
        cap.release()
        print("[Firebase Relay] Stopped.")

    relay_thread = threading.Thread(target=_relay_thread, daemon=True)
    relay_thread.start()

    # ── Wait for Doctor to answer ──
    try:
        answer = await signaling.wait_for_answer(timeout_sec=120)
        await pc.setRemoteDescription(answer)
        print("[Signal] Remote description set — ICE negotiation started!")
        candidate_task = asyncio.create_task(signaling.listen_for_remote_candidates(pc))
    except asyncio.TimeoutError:
        print("[Signal] Timed out waiting for Doctor Portal. Is it open?")
        stop_event.set()
        candidate_task = None

    # ── Keep alive ──
    try:
        while True:
            try:
                await asyncio.sleep(1)
            except asyncio.CancelledError:
                break  # WebRTC closed — relay thread keeps running
    except KeyboardInterrupt:
        pass
    finally:
        relay_stop.set()
        if candidate_task:
            candidate_task.cancel()
        serial_task.cancel()
        camera_track.stop()
        try:
            await pc.close()
        except Exception:
            pass
        print("[*] Relay stream stopped. Goodbye!")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="PHMDS Edge Device Sender")
    parser.add_argument("--session-id", default="default_session",
                        help="Session ID (must match Doctor Portal)")
    parser.add_argument("--service-account",
                        default="cap-final-work-firebase-adminsdk-fbsvc-37a79d6f01.json",
                        help="Firebase service account JSON path")
    parser.add_argument("--camera", type=int, default=1,
                        help="Camera index: 0=built-in laptop cam, 1=USB AI cam (default: 1)")
    parser.add_argument("--fps", type=int, default=20,
                        help="Target FPS (default: 20)")
    parser.add_argument("--port", default=None,
                        help="Serial COM port for sensor, e.g. COM6 or /dev/ttyUSB0")
    parser.add_argument("--baud", type=int, default=115200,
                        help="Sensor baud rate (default: 115200)")
    parser.add_argument("--no-audio", action="store_true",
                        help="Disable microphone audio streaming")
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    asyncio.run(run_sender(args))
