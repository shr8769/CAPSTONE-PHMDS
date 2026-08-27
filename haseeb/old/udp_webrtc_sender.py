import argparse
import asyncio
import base64
import json
import socket
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Dict, Optional, Set

import cv2
import numpy as np
from aiortc import (
    RTCPeerConnection,
    RTCSessionDescription,
    RTCConfiguration,
    RTCIceServer,
    VideoStreamTrack,
)
from aiortc.sdp import candidate_from_sdp
from av import VideoFrame


class FirebaseSignaling:
    def __init__(self, db_url: str, api_key: str, email: str, password: str, session_id: str) -> None:
        self.db_url = db_url.rstrip("/")
        self.api_key = api_key
        self.email = email
        self.password = password
        self.session_id = session_id
        self.id_token: Optional[str] = None

    def _build_db_url(self, path: str) -> str:
        encoded_path = "/".join(urllib.parse.quote_plus(p) for p in path.strip("/").split("/"))
        return f"{self.db_url}/{encoded_path}.json?auth={self.id_token}"

    def _request_json(self, url: str, method: str = "GET", payload: Optional[Dict[str, Any]] = None) -> Any:
        data = None
        headers = {"Content-Type": "application/json"}
        if payload is not None:
            data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(url=url, data=data, method=method, headers=headers)
        with urllib.request.urlopen(req, timeout=20) as response:
            body = response.read().decode("utf-8")
            return json.loads(body) if body else None

    def sign_in(self) -> None:
        auth_url = (
            "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword"
            f"?key={self.api_key}"
        )
        payload = {
            "email": self.email,
            "password": self.password,
            "returnSecureToken": True,
        }
        result = self._request_json(auth_url, method="POST", payload=payload)
        self.id_token = result["idToken"]

    def set_value(self, path: str, payload: Dict[str, Any]) -> None:
        url = self._build_db_url(path)
        self._request_json(url, method="PUT", payload=payload)

    def delete_value(self, path: str) -> None:
        url = self._build_db_url(path)
        self._request_json(url, method="DELETE")

    def get_value(self, path: str) -> Any:
        url = self._build_db_url(path)
        return self._request_json(url, method="GET")

    def push_value(self, path: str, payload: Dict[str, Any]) -> None:
        url = self._build_db_url(path)
        self._request_json(url, method="POST", payload=payload)


class SharedFrameBuffer:
    def __init__(self) -> None:
        self._frame: Optional[np.ndarray] = None
        self._lock = asyncio.Lock()

    async def set_frame(self, frame: np.ndarray) -> None:
        async with self._lock:
            self._frame = frame

    async def get_frame(self) -> np.ndarray:
        async with self._lock:
            if self._frame is None:
                # Fallback frame shown while waiting for UDP packets.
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
        self,
        host: str,
        port: int,
        shared_buffer: SharedFrameBuffer,
        stop_event: asyncio.Event,
        show_local_preview: bool,
    ) -> None:
        self.host = host
        self.port = port
        self.shared_buffer = shared_buffer
        self.prev_time = time.time()
        self.stop_event = stop_event
        self.show_local_preview = show_local_preview
        self.window_name = "Edge Cam Local"

    @staticmethod
    def _extract_frame_field(message: Dict[str, Any]) -> Optional[str]:
        for key in ("frame", "image", "frame_b64", "payload", "data"):
            value = message.get(key)
            if isinstance(value, str) and value:
                return value
        return None

    @staticmethod
    def _to_int(value: Any, default: int = 0) -> int:
        try:
            return int(float(value))
        except (TypeError, ValueError):
            return default

    def _draw_detections(self, frame: np.ndarray, detections: Any, fps: float) -> np.ndarray:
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

            x = float(box.get("x", 0))
            y = float(box.get("y", 0))
            w = float(box.get("w", 0))
            h = float(box.get("h", 0))

            x1 = self._to_int(x - w / 2)
            y1 = self._to_int(y - h / 2)
            x2 = self._to_int(x + w / 2)
            y2 = self._to_int(y + h / 2)

            x1 = max(0, min(w_frame - 1, x1))
            y1 = max(0, min(h_frame - 1, y1))
            x2 = max(0, min(w_frame - 1, x2))
            y2 = max(0, min(h_frame - 1, y2))

            if confidence >= 70:
                color = (0, 255, 0)
            elif confidence >= 40:
                color = (0, 255, 255)
            else:
                color = (0, 0, 255)

            cv2.rectangle(output, (x1, y1), (x2, y2), color, 2)

            label_text = f"{label} {confidence:.1f}%"
            (text_w, text_h), _ = cv2.getTextSize(label_text, cv2.FONT_HERSHEY_SIMPLEX, 0.7, 2)
            text_top = max(0, y1 - text_h - 10)
            cv2.rectangle(output, (x1, text_top), (x1 + text_w + 10, y1), color, -1)
            cv2.putText(
                output,
                label_text,
                (x1 + 5, max(12, y1 - 5)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.7,
                (0, 0, 0),
                2,
            )

        cv2.putText(
            output,
            f"FPS: {fps:.1f}",
            (10, 30),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.8,
            (0, 255, 255),
            2,
        )
        cv2.putText(
            output,
            f"Objects: {len(detections)}",
            (10, 60),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.8,
            (0, 255, 255),
            2,
        )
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
                except Exception as exc:
                    print(f"[UDP] recv error: {exc}")
                    await asyncio.sleep(0.1)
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
                        continue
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
                    print(f"[UDP] decode error: {exc}")
        finally:
            sock.close()
            if self.show_local_preview:
                cv2.destroyAllWindows()


async def wait_for_answer(signaling: FirebaseSignaling, timeout_sec: int = 60) -> Dict[str, Any]:
    start = time.time()
    answer_path = f"webrtcSessions/{signaling.session_id}/answer"
    while time.time() - start < timeout_sec:
        answer = signaling.get_value(answer_path)
        if isinstance(answer, dict) and answer.get("type") == "answer" and answer.get("sdp"):
            return answer
        await asyncio.sleep(1.0)
    raise TimeoutError("Timed out waiting for web answer")


async def poll_web_candidates(signaling: FirebaseSignaling, pc: RTCPeerConnection) -> None:
    seen_keys: Set[str] = set()
    path = f"webrtcSessions/{signaling.session_id}/webCandidates"
    while True:
        try:
            data = signaling.get_value(path)
            if isinstance(data, dict):
                for key, cand in data.items():
                    if key in seen_keys:
                        continue
                    seen_keys.add(key)
                    if not isinstance(cand, dict) or not cand.get("candidate"):
                        continue
                    candidate_sdp = str(cand["candidate"]).strip()
                    if candidate_sdp.startswith("candidate:"):
                        candidate_sdp = candidate_sdp[len("candidate:"):]

                    rtc = candidate_from_sdp(candidate_sdp)
                    rtc.sdpMid = cand.get("sdpMid")
                    rtc.sdpMLineIndex = cand.get("sdpMLineIndex")
                    await pc.addIceCandidate(rtc)
        except Exception as exc:
            print(f"[Signal] candidate poll error: {exc}")

        await asyncio.sleep(0.5)


async def run_sender(args: argparse.Namespace) -> None:
    signaling = FirebaseSignaling(
        db_url=args.db_url,
        api_key=args.api_key,
        email=args.email,
        password=args.password,
        session_id=args.session_id,
    )
    signaling.sign_in()

    session_root = f"webrtcSessions/{args.session_id}"
    signaling.delete_value(session_root)

    stop_event = asyncio.Event()
    shared_buffer = SharedFrameBuffer()
    udp_receiver = UDPReceiver(
        args.udp_host,
        args.udp_port,
        shared_buffer,
        stop_event,
        show_local_preview=not args.no_local_preview,
    )

    rtc_config = RTCConfiguration(
        iceServers=[RTCIceServer(urls=["stun:stun.l.google.com:19302"])]
    )
    pc = RTCPeerConnection(configuration=rtc_config)
    track = UDPVideoTrack(shared_buffer=shared_buffer, fps=args.fps)
    pc.addTrack(track)

    @pc.on("icecandidate")
    async def on_icecandidate(candidate) -> None:
        if candidate is None:
            return
        signaling.push_value(
            f"{session_root}/pythonCandidates",
            {
                "candidate": candidate.candidate,
                "sdpMid": candidate.sdpMid,
                "sdpMLineIndex": candidate.sdpMLineIndex,
                "createdAt": int(time.time() * 1000),
            },
        )

    @pc.on("connectionstatechange")
    async def on_state_change() -> None:
        print(f"[WebRTC] state={pc.connectionState}")

    offer = await pc.createOffer()
    await pc.setLocalDescription(offer)

    signaling.set_value(
        f"{session_root}/offer",
        {
            "type": pc.localDescription.type,
            "sdp": pc.localDescription.sdp,
            "createdAt": int(time.time() * 1000),
        },
    )
    print("[Signal] Offer published")

    answer = await wait_for_answer(signaling)
    await pc.setRemoteDescription(RTCSessionDescription(sdp=answer["sdp"], type=answer["type"]))
    print("[Signal] Answer received")

    udp_task = asyncio.create_task(udp_receiver.run())
    candidate_task = asyncio.create_task(poll_web_candidates(signaling, pc))

    try:
        while not stop_event.is_set():
            if udp_task.done():
                stop_event.set()
                break
            await asyncio.sleep(1)
    finally:
        udp_task.cancel()
        candidate_task.cancel()
        await pc.close()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="UDP base64 -> WebRTC sender with Firebase signaling")
    parser.add_argument("--udp-host", default="0.0.0.0", help="UDP bind host")
    parser.add_argument("--udp-port", type=int, default=5005, help="UDP bind port")
    parser.add_argument("--fps", type=int, default=30, help="Target WebRTC FPS")
    parser.add_argument("--session-id", default="default", help="Signaling session id")
    parser.add_argument("--db-url", required=True, help="Firebase Realtime DB URL")
    parser.add_argument("--api-key", required=True, help="Firebase web API key")
    parser.add_argument("--email", required=True, help="Firebase Auth email")
    parser.add_argument("--password", required=True, help="Firebase Auth password")
    parser.add_argument("--no-local-preview", action="store_true", help="Disable local OpenCV preview window")
    return parser.parse_args()


if __name__ == "__main__":
    arguments = parse_args()
    try:
        asyncio.run(run_sender(arguments))
    except KeyboardInterrupt:
        print("\nStopped by user")
    except urllib.error.HTTPError as http_err:
        print(f"HTTP error: {http_err.code} {http_err.reason}")
        print(http_err.read().decode("utf-8", errors="ignore"))
    except Exception as exc:
        print(f"Fatal error: {exc}")
