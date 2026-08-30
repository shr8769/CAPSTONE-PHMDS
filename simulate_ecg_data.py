import argparse
import time
import math
import firebase_admin
from firebase_admin import credentials, firestore

def run_simulation(args):
    # Initialize Firebase
    if not firebase_admin._apps:
        cred = credentials.Certificate(args.service_account)
        firebase_admin.initialize_app(cred)
    db = firestore.client()
    vitals_ref = db.collection('vitals').document(args.session_id)

    print(f"[*] Simulating ECG data for session: {args.session_id}")
    print("[*] Press Ctrl+C to stop.")

    t = 0.0
    try:
        while True:
            # Generate 1 second worth of fake ECG data (approx 100 points)
            fake_data = []
            for _ in range(100):
                # Basic simulated heartbeat math (a small sine wave with occasional spikes)
                val = math.sin(t * 10) * 0.2
                if int(t * 100) % 80 == 0:  # Spike every ~0.8s
                    val = 2.5
                elif int(t * 100) % 80 == 5:
                    val = -1.0
                
                # add some noise
                val += (math.sin(t * 50) * 0.05)
                fake_data.append(round(val, 3))
                t += 0.01
            
            # Push to firestore
            vitals_ref.set({
                'ecgData': fake_data,
                'timestamp': time.time()
            }, merge=True)
            
            print(f"[+] Pushed 100 simulated ECG points. Sleeping for 1 second...")
            time.sleep(1.0)
            
    except KeyboardInterrupt:
        print("\n[*] Stopping simulator...")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Simulate Live ECG Data to Firestore")
    parser.add_argument("--session-id", required=True, help="Consultation document ID in Firestore")
    parser.add_argument("--service-account", default="cap-final-work-firebase-adminsdk-fbsvc-37a79d6f01.json", help="Path to Firebase service account JSON")
    
    args = parser.parse_args()
    run_simulation(args)
G