import React, { useState } from 'react';
import './index.css';

// Component 7: Human Review Queue Frontend
export default function HumanReviewQueue({ queueItems = [] }) {
  const [selectedItem, setSelectedItem] = useState(null);

  if (!selectedItem && queueItems.length > 0) {
    setSelectedItem(queueItems[0]);
  }

  const handleAction = (medIndex, field, action) => {
    // In production, this logs reviewer identity, timestamp, and specific action to Firestore
    console.log(`Reviewer Action Captured: ${action} on med ${medIndex}, field ${field}`);
  };

  return (
    <div className="review-queue-container" style={{ display: 'flex', gap: '20px', padding: '20px' }}>
      <div className="image-pane" style={{ flex: 1, border: '1px solid #ccc' }}>
        <h3>Original Image Context</h3>
        {selectedItem ? (
          <img src={selectedItem.image_url} alt="Prescription" style={{ width: '100%' }} />
        ) : (
          <p>Queue is empty.</p>
        )}
      </div>

      <div className="fields-pane" style={{ flex: 1, border: '1px solid #ccc', padding: '10px' }}>
        <h3>Extracted Fields (Human-in-the-Loop)</h3>
        {selectedItem?.prescriptions.map((med, idx) => (
          <div key={idx} className="med-review-card" style={{ marginBottom: '15px', padding: '10px', background: med.lasa_flag ? '#fee2e2' : '#f9f9f9' }}>
            <h4 style={{ color: med.lasa_flag ? '#dc2626' : 'black' }}>
              {med.medicine_name} {med.lasa_flag && '(LASA WARNING)'}
            </h4>
            
            <div className="field-row">
              <strong>Dosage: </strong>
              <input type="text" defaultValue={med.strength} />
              <button onClick={() => handleAction(idx, 'strength', 'accept')}>Accept</button>
            </div>
            
            <div className="field-row">
              <strong>Frequency: </strong>
              <input type="text" defaultValue={med.frequency} />
              <button onClick={() => handleAction(idx, 'frequency', 'accept')}>Accept</button>
            </div>

            <p style={{ fontSize: '0.8em', color: '#666' }}>
              <strong>OCR Source Trace:</strong> "{med.source_text || "Extracted from raw line"}"
            </p>
          </div>
        ))}
        
        <button className="submit-btn" style={{ background: '#2563eb', color: 'white', padding: '10px', width: '100%' }}>
          Sign Off & Commit to Patient Record
        </button>
      </div>
    </div>
  );
}
