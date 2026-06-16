import firebase_admin
from firebase_admin import credentials, firestore
import os

key_path = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'cap-final-work-firebase-adminsdk-fbsvc-37a79d6f01.json')
if os.path.exists(key_path):
    cred = credentials.Certificate(key_path)
    if not firebase_admin._apps:
        firebase_admin.initialize_app(cred)
else:
    print("Credentials not found. Aborting.")
    exit(1)

db = firestore.client()

def delete_collection(coll_ref, batch_size):
    docs = coll_ref.limit(batch_size).stream()
    deleted = 0
    for doc in docs:
        print(f"Deleting doc {doc.id} => {doc.reference.path}")
        # recursively delete subcollections like audit_logs
        audit_logs = doc.reference.collection('audit_logs')
        delete_collection(audit_logs, batch_size)
        
        doc.reference.delete()
        deleted += 1

    if deleted >= batch_size:
        return delete_collection(coll_ref, batch_size)

print("Purging mock data for test-patient-001...")
prescriptions_ref = db.collection('patients').document('test-patient-001').collection('prescriptions')
delete_collection(prescriptions_ref, 100)
print("Purge complete. Mock data eradicated from Firebase.")
