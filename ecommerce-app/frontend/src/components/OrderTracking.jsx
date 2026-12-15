import React, { useState, useEffect } from 'react';

function OrderTracking({ taskId }) {
  const [taskStatus, setTaskStatus] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Poll the tracking API every 2 seconds
    const interval = setInterval(() => {
      fetch(`http://localhost:3001/api/v1/tracking/task/${taskId}`)
        .then(r => {
          if (!r.ok) throw new Error('Task not found or orchestrator down');
          return r.json();
        })
        .then(data => {
          setTaskStatus(data);
          setError(null);
        })
        .catch(e => setError(e.message));
    }, 2000);

    return () => clearInterval(interval);
  }, [taskId]);

  return (
    <div className="tracking-container glass-panel">
      <h2>Order Live Tracking</h2>
      <p className="subtitle">Powered by Hyperscale Task Orchestrator</p>
      
      <div className="tracking-details">
        <p><strong>Tracking ID:</strong> {taskId}</p>
        
        {error ? (
          <div className="status-badge error">{error}</div>
        ) : !taskStatus ? (
          <div className="status-badge pending">Fetching status...</div>
        ) : (
          <>
            <div className={`status-badge ${taskStatus.status.toLowerCase()}`}>
              {taskStatus.status}
            </div>
            
            <div className="task-raw">
              <h4>Orchestrator Raw Data:</h4>
              <pre>{JSON.stringify(taskStatus, null, 2)}</pre>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default OrderTracking;
