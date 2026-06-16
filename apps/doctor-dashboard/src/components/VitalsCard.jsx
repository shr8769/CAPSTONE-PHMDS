import React from 'react';

const VitalsCard = ({ title, value, unit, stsScore }) => {
  // Determine STS Badge styling based on score
  let badgeClass = 'sts-badge high-trust';
  let badgeText = 'High Trust';
  
  if (stsScore < 0.4) {
    badgeClass = 'sts-badge low-trust';
    badgeText = 'Low Trust (Degraded)';
  } else if (stsScore < 0.8) {
    badgeClass = 'sts-badge med-trust';
    badgeText = 'Medium Trust';
  }

  // Format score to percentage
  const scorePct = (stsScore * 100).toFixed(0) + '%';

  return (
    <div className="vitals-card glass-panel">
      <div className="card-header">
        <h3>{title}</h3>
        <div className={badgeClass}>
          <span className="pulse-dot"></span>
          STS: {scorePct} - {badgeText}
        </div>
      </div>
      
      <div className="card-body">
        <span className="vitals-value">{value}</span>
        <span className="vitals-unit">{unit}</span>
      </div>
      
      {stsScore < 0.4 && (
        <div className="alert-banner">
          ⚠️ Sensor degraded! Triggering Adaptive Query Generation...
        </div>
      )}
    </div>
  );
};

export default VitalsCard;
