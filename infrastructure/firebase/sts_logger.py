"""
STS Logger - Layer 4 Cloud
==========================

Connects to Firebase Firestore and uploads `STSReading` payloads.
This satisfies the Week 1 requirement for "Implement STS logging schema in Firestore".

Owner: Haseeb
"""

import os
import logging
import firebase_admin
from firebase_admin import credentials, firestore
from typing import Dict, Any

logger = logging.getLogger(__name__)

# Initialize Firebase App
_db = None

def init_firestore() -> firestore.firestore.Client:
    """Initializes and returns the Firestore client."""
    global _db
    if _db is not None:
        return _db
        
    try:
        # Assumes GOOGLE_APPLICATION_CREDENTIALS environment variable is set
        # or defaults to application default credentials if deployed on GCP.
        cred = credentials.ApplicationDefault()
        
        # In a real environment, project ID would be fetched from env
        project_id = os.getenv("FIREBASE_PROJECT_ID", "cap-final-work")
        
        if not firebase_admin._apps:
            firebase_admin.initialize_app(cred, {
                'projectId': project_id,
            })
            
        _db = firestore.client()
        logger.info(f"Connected to Firestore for project {project_id}")
        return _db
    except Exception as e:
        logger.error(f"Failed to initialize Firestore: {e}")
        raise

def log_sts_reading(reading_dict: Dict[str, Any]) -> str:
    """
    Writes an STSReading dict to the `sts_readings` collection.
    
    Args:
        reading_dict: Output from STSReading.to_firestore_dict()
        
    Returns:
        The generated document ID.
    """
    db = init_firestore()
    collection_ref = db.collection('sts_readings')
    
    try:
        # Schema validation (basic)
        required_fields = ['sensor_id', 'modality', 'raw_value', 'sts_score', 'timestamp']
        if not all(field in reading_dict for field in required_fields):
            raise ValueError("Missing required fields in STSReading dictionary.")
            
        _, doc_ref = collection_ref.add(reading_dict)
        logger.debug(f"Logged STS reading. Doc ID: {doc_ref.id}")
        return doc_ref.id
    except Exception as e:
        logger.error(f"Failed to log STS reading: {e}")
        raise
