import os
import firebase_admin
from firebase_admin import credentials, firestore, storage

def init_firebase():
    if not firebase_admin._apps:
        # Check if running locally with the capstone service account key
        key_path = "cap-final-work-firebase-adminsdk-fbsvc-37a79d6f01.json"
        
        if os.path.exists(key_path):
            cred = credentials.Certificate(key_path)
            firebase_admin.initialize_app(cred, {
                "storageBucket": "cap-final-work.firebasestorage.app"
            })
        else:
            # Fallback for cloud environments
            firebase_admin.initialize_app()
            
    db = firestore.client()
    bucket = storage.bucket()
    return db, bucket
