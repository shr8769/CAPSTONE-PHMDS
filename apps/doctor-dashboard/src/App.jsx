import React, { useEffect, useState } from 'react';
import { initializeApp } from 'firebase/app';
import { initializeFirestore, persistentLocalCache, collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import VitalsCard from './components/VitalsCard';
import HumanReviewQueue from './components/HumanReviewQueue';
import UploadPrescription from './components/UploadPrescription';
import './index.css';

// Firebase Config (using the config provided earlier)
const firebaseConfig = {
  apiKey: "AIzaSyBtC0FAaTBYqfmXDfoaPnflYESUuikY1b0",
  authDomain: "cap-final-work.firebaseapp.com",
  projectId: "cap-final-work",
  storageBucket: "cap-final-work.firebasestorage.app",
  messagingSenderId: "971997964051",
  appId: "1:971997964051:web:6a84a09369a98b8aba1ce6",
  measurementId: "G-EP1YDD0TLP"
};

const app = initializeApp(firebaseConfig);
const db = initializeFirestore(app, {
  localCache: persistentLocalCache()
});

function App() {
  const [hrData, setHrData] = useState({ value: '--', sts: 1.0 });
  const [spo2Data, setSpo2Data] = useState({ value: '--', sts: 1.0 });
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    // Listen to the most recent sts_readings
    const q = query(collection(db, 'sts_readings'), orderBy('timestamp', 'desc'), limit(10));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      // Process the newest documents
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added' || change.type === 'modified') {
          const data = change.doc.data();
          if (data.modality === 'hr_sensor') {
            setHrData({ value: data.raw_value.toFixed(1), sts: data.sts_score });
          } else if (data.modality === 'spo2_sensor') {
            setSpo2Data({ value: data.raw_value.toFixed(1), sts: data.sts_score });
          }
        }
      });
    });

    return () => unsubscribe();
  }, []);

  return (
    <div className="dashboard-container">
      <header className="dashboard-header glass-panel">
        <h1>PHMDS 2.0 Doctor Dashboard</h1>
        <div className="patient-info">
          <span>Patient: <strong>John Doe (Simulated)</strong></span>
          {isOnline ? (
            <span className="status-live">Live Connection</span>
          ) : (
            <span className="status-offline" style={{ color: '#ef4444', fontWeight: 'bold' }}>Offline - Queuing Data</span>
          )}
        </div>
      </header>

      <main className="dashboard-grid">
        <div className="vitals-column">
          <VitalsCard 
            title="Heart Rate" 
            value={hrData.value} 
            unit="BPM" 
            stsScore={hrData.sts} 
          />
          <VitalsCard 
            title="Blood Oxygen" 
            value={spo2Data.value} 
            unit="% SpO2" 
            stsScore={spo2Data.sts} 
          />
        </div>
        
        <div className="prescription-column" style={{ gridColumn: 'span 2' }}>
          <UploadPrescription patientId="test-patient-001" />
          <HumanReviewQueue patientId="test-patient-001" />
        </div>
      </main>
    </div>
  );
}

export default App;
