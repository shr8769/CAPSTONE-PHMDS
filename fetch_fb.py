import firebase_admin
from firebase_admin import credentials, firestore
import base64
import cv2
import numpy as np

cred = credentials.Certificate("cap-final-work-firebase-adminsdk-fbsvc-37a79d6f01.json")
firebase_admin.initialize_app(cred)
db = firestore.client()

doc = db.collection('live_stream').document('default_session').get()
if doc.exists:
    data = doc.to_dict()
    if 'frame' in data:
        b64 = data['frame']
        jpg_bytes = base64.b64decode(b64)
        arr = np.frombuffer(jpg_bytes, dtype=np.uint8)
        frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        cv2.imwrite("firebase_frame.jpg", frame)
        print("Saved firebase_frame.jpg")
    else:
        print("No frame in doc")
else:
    print("Doc does not exist")
