import os
import sys
import firebase_admin
from firebase_admin import credentials, firestore

def reset_queue():
    print("Connecting to Firestore...")
    cred_path = os.path.join(os.path.dirname(__file__), "cap-final-work-firebase-adminsdk-fbsvc-37a79d6f01.json")
    cred = credentials.Certificate(cred_path)
    firebase_admin.initialize_app(cred)
    db = firestore.client()
    
    docs = db.collection("processing_queue").where("status", "==", "processing").stream()
    count = 0
    for doc in docs:
        print(f"Resetting stuck ticket: {doc.id}")
        doc.reference.update({"status": "pending"})
        count += 1
        
    print(f"Reset {count} stuck tickets back to 'pending'.")

if __name__ == "__main__":
    reset_queue()
