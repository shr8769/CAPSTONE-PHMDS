import React, { useState, useEffect } from 'react';
import { getFirestore, collection, query, where, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import '../index.css';

// Component 7: Human Review Queue Frontend
export default function HumanReviewQueue({ patientId = "test-patient-001" }) {
  const [queueItems, setQueueItems] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);

  useEffect(() => {
    const db = getFirestore();
    const q = query(
      collection(db, `patients/${patientId}/prescriptions`),
      where("validation_status", "==", "manual_review")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items = [];
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() });
      });
      setQueueItems(items);
      
      // Auto-select if nothing is selected or if the selected item was removed from the queue
      if (items.length > 0) {
        setSelectedItem(prev => {
           if (!prev || !items.find(i => i.id === prev.id)) {
               return items[0];
           }
           return prev;
        });
      } else {
        setSelectedItem(null);
      }
    });

    return () => unsubscribe();
  }, [patientId]);

  const handleAction = (medIndex, field, action) => {
    console.log(`Reviewer Action Captured: ${action} on med ${medIndex}, field ${field}`);
  };

  const handleSignOff = async () => {
    if (!selectedItem) return;
    try {
      const db = getFirestore();
      const docRef = doc(db, `patients/${patientId}/prescriptions`, selectedItem.id);
      await updateDoc(docRef, {
        validation_status: "approved",
        "warnings": ["Manually approved by human reviewer"]
      });
      console.log("Prescription Approved!");
      // The onSnapshot will automatically detect the removal and switch to the next item
    } catch (err) {
      console.error("Failed to approve prescription:", err);
    }
  };

  return (
    <div className="review-queue-container" style={{ background: 'white', borderRadius: '8px', padding: '20px', marginTop: '20px' }}>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
        <h2 style={{ margin: 0 }}>Human Review Queue</h2>
        <span style={{ background: queueItems.length > 0 ? '#ef4444' : '#10b981', color: 'white', padding: '5px 12px', borderRadius: '20px', fontWeight: 'bold' }}>
          {queueItems.length} Pending
        </span>
      </div>

      {queueItems.length > 1 && (
        <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', marginBottom: '20px', paddingBottom: '10px' }}>
          {queueItems.map((item, idx) => (
             <button 
                key={item.id} 
                onClick={() => setSelectedItem(item)}
                style={{ 
                  padding: '5px 10px', 
                  border: selectedItem?.id === item.id ? '2px solid #2563eb' : '1px solid #ccc',
                  background: selectedItem?.id === item.id ? '#eff6ff' : 'white',
                  borderRadius: '4px',
                  cursor: 'pointer'
                }}
             >
               Prescription {idx + 1}
             </button>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', gap: '20px' }}>
        <div className="image-pane" style={{ flex: 1, border: '1px solid #ccc', padding: '10px' }}>
          <h3>Original Image Context</h3>
          {selectedItem ? (
            <img src={selectedItem.image_url || "/placeholder.jpg"} alt="Prescription" style={{ width: '100%', maxHeight: '500px', objectFit: 'contain' }} />
          ) : (
            <p>Queue is empty. Excellent work!</p>
          )}
        </div>

        <div className="fields-pane" style={{ flex: 1, border: '1px solid #ccc', padding: '10px' }}>
          <h3>Extracted Fields (Human-in-the-Loop)</h3>
          {selectedItem?.prescriptions && selectedItem.prescriptions.length > 0 ? (
            selectedItem.prescriptions.map((med, idx) => (
              <div key={idx} className="med-review-card" style={{ marginBottom: '15px', padding: '10px', background: med.lasa_flag ? '#fee2e2' : '#f9f9f9', borderRadius: '4px' }}>
                <h4 style={{ color: med.lasa_flag ? '#dc2626' : 'black', margin: '0 0 10px 0' }}>
                  {med.medicine_name} {med.lasa_flag && '(LASA WARNING)'}
                </h4>
                
                <div className="field-row" style={{ display: 'flex', gap: '10px', marginBottom: '8px' }}>
                  <strong>Dosage: </strong>
                  <input type="text" defaultValue={med.strength} style={{ flex: 1 }} />
                  <button onClick={() => handleAction(idx, 'strength', 'accept')}>Accept</button>
                </div>
                
                <div className="field-row" style={{ display: 'flex', gap: '10px' }}>
                  <strong>Frequency: </strong>
                  <input type="text" defaultValue={med.frequency} style={{ flex: 1 }} />
                  <button onClick={() => handleAction(idx, 'frequency', 'accept')}>Accept</button>
                </div>

                <p style={{ fontSize: '0.8em', color: '#666', marginTop: '10px' }}>
                  <strong>OCR Source Trace:</strong> "{med.source_text || "Extracted from raw line"}"
                </p>
              </div>
            ))
          ) : (
            <p>{selectedItem ? "No structured medications extracted. Please review raw OCR." : "Nothing to review."}</p>
          )}
          
          {selectedItem && (
            <button className="submit-btn" onClick={handleSignOff} style={{ background: '#2563eb', color: 'white', padding: '10px', width: '100%', border: 'none', borderRadius: '4px', cursor: 'pointer', marginTop: '20px', fontWeight: 'bold' }}>
              Sign Off & Commit to Patient Record
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
