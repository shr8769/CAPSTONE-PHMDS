import argparse
import time
import threading
import serial
import firebase_admin
from firebase_admin import credentials, firestore

def run_serial_sender(args):
    # Initialize Firebase
    if not firebase_admin._apps:
        cred = credentials.Certificate(args.service_account)
        firebase_admin.initialize_app(cred)
    db = firestore.client()
    vitals_ref = db.collection('vitals').document(args.session_id)
    
    # Initialize Serial Port
    print(f"[*] Attempting to connect to {args.port} at {args.baud} baud...")
    try:
        ser = serial.Serial(args.port, args.baud, timeout=1)
        print(f"[+] Connected to {args.port} successfully.")
    except Exception as e:
        print(f"[-] Failed to open serial port {args.port}: {e}")
        return

    buffer = []
    buffer_lock = threading.Lock()

    def flush_to_firestore():
        while True:
            time.sleep(1.0) # Firestore rate limit is ~1 write/sec per document
            with buffer_lock:
                if not buffer:
                    continue
                # Copy and clear buffer
                data_to_send = list(buffer)
                buffer.clear()
                
            try:
                # Merge into the vitals document
                vitals_ref.set({
                    'ecgData': data_to_send,
                    'timestamp': time.time()
                }, merge=True)
                print(f"[+] Pushed {len(data_to_send)} data points to Firestore.")
            except Exception as e:
                print(f"[-] Failed to write to Firestore: {e}")

    # Start the background thread for flushing
    flush_thread = threading.Thread(target=flush_to_firestore, daemon=True)
    flush_thread.start()

    print("[*] Listening for serial data. Press Ctrl+C to stop.")
    try:
        while True:
            if ser.in_waiting > 0:
                line = ser.readline().decode('utf-8', errors='ignore').strip()
                if line:
                    try:
                        # Attempt to parse it as a float. 
                        # If your device sends "ECG: 1.23", you might need to split it: float(line.split(':')[-1])
                        val = float(line)
                        with buffer_lock:
                            buffer.append(val)
                    except ValueError:
                        print(f"[!] Ignored non-numeric line: {line}")
            else:
                time.sleep(0.01)
    except KeyboardInterrupt:
        print("\n[*] Stopping sender...")
    finally:
        ser.close()
        print("[*] Serial port closed.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Live ECG Serial Sender to Firestore")
    parser.add_argument("--port", required=True, help="Serial COM port (e.g. COM3 or /dev/ttyUSB0)")
    parser.add_argument("--baud", type=int, default=115200, help="Baud rate (default: 115200)")
    parser.add_argument("--session-id", required=True, help="Consultation document ID in Firestore")
    parser.add_argument("--service-account", default="cap-final-work-firebase-adminsdk-fbsvc-37a79d6f01.json", help="Path to Firebase service account JSON")
    
    args = parser.parse_args()
    run_serial_sender(args)
