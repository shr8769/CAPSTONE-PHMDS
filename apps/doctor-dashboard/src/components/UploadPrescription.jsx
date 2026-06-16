import React, { useState } from 'react';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { getFirestore, collection, addDoc, serverTimestamp } from 'firebase/firestore';

export default function UploadPrescription({ patientId = "test-patient-001" }) {
  const [file, setFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);
    setStatusMsg("Uploading image to secure storage...");
    
    try {
      const storage = getStorage();
      const db = getFirestore();
      
      // 1. Upload to Firebase Storage
      const timestamp = new Date().getTime();
      const storageRef = ref(storage, `uploads/${patientId}/${timestamp}_${file.name}`);
      await uploadBytes(storageRef, file);
      const downloadUrl = await getDownloadURL(storageRef);
      
      setStatusMsg("Image secured. Enqueuing for ML analysis...");
      
      // 2. Create ticket in Firestore processing_queue
      await addDoc(collection(db, "processing_queue"), {
        patient_id: patientId,
        image_url: downloadUrl,
        storage_path: `uploads/${patientId}/${timestamp}_${file.name}`,
        status: "pending",
        timestamp: serverTimestamp()
      });
      
      setStatusMsg("Upload complete! Pipeline is now processing the image.");
      setFile(null);
    } catch (err) {
      console.error(err);
      setStatusMsg("Upload failed: " + err.message);
    } finally {
      setIsUploading(false);
      setTimeout(() => setStatusMsg(""), 5000);
    }
  };

  return (
    <div className="upload-container" style={{ border: '1px solid #ccc', padding: '20px', marginBottom: '20px', borderRadius: '8px', background: 'rgba(255,255,255,0.8)' }}>
      <h3>Upload New Prescription</h3>
      <input type="file" accept="image/*" onChange={handleFileChange} disabled={isUploading} />
      <button 
        onClick={handleUpload} 
        disabled={!file || isUploading}
        style={{ marginLeft: '10px', padding: '8px 16px', background: '#2563eb', color: 'white', border: 'none', borderRadius: '4px', cursor: (file && !isUploading) ? 'pointer' : 'not-allowed' }}
      >
        {isUploading ? 'Processing...' : 'Upload & Process'}
      </button>
      {statusMsg && <p style={{ marginTop: '10px', fontSize: '0.9em', color: '#059669' }}>{statusMsg}</p>}
    </div>
  );
}
