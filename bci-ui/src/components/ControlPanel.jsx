import React, { useState } from 'react';

const ControlPanel = ({ connected, rosUrl, setRosUrl, onConnect, onDisconnect, onSendCommand }) => {
  const [mode, setMode] = useState('DASHBOARD');
  const [activeStrategy, setActiveStrategy] = useState('Waiting...');
  const [isStarted, setIsStarted] = useState(false);

  const handleStartStop = () => {
    // Publish a start/stop command
    onSendCommand({ stop_start: !isStarted });
    setIsStarted(!isStarted);
  };

  const handleStrategy = (strategyName, selectstrategy, attackmode, defendmode) => {
    setActiveStrategy(strategyName);
    onSendCommand({
      stop_start: true,
      selectstrategy,
      attackmode,
      defendmode
    });
    if (!isStarted) setIsStarted(true);
  };

  return (
    <div style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'space-between', padding: '0 20px' }}>
      
      {/* Connection & Mode */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '250px' }}>
        <div style={{ display: 'flex', gap: '10px' }}>
          <input 
            type="text" 
            value={rosUrl} 
            onChange={(e) => setRosUrl(e.target.value)}
            style={{ width: '100%', background: 'var(--bg-base)', border: '1px solid var(--border)', color: 'var(--text-main)', padding: '5px' }}
          />
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button 
            className={`btn ${connected ? 'danger' : 'primary'}`}
            onClick={connected ? onDisconnect : onConnect}
            style={{ flex: 1 }}
          >
            {connected ? 'Disconnect ROS' : 'Connect ROS'}
          </button>
        </div>
      </div>

      {/* Start Button & Strategies */}
      <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
        <button 
          className={`btn ${isStarted ? 'danger' : 'primary'}`}
          style={{ width: '100px', height: '100px', borderRadius: '50%', fontSize: '1.2rem', flexShrink: 0 }}
          onClick={handleStartStop}
          disabled={!connected}
        >
          {isStarted ? 'STOP' : 'START'}
        </button>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', gap: '10px' }}>
            <span style={{ width: '60px', color: '#e74c3c', fontWeight: 'bold', alignSelf: 'center' }}>Attack:</span>
            <button className="btn" onClick={() => handleStrategy('Attack (Balance)', 1, 5, 0)}>Balance</button>
            <button className="btn" onClick={() => handleStrategy('Attack (Radical)', 1, 6, 0)}>Radical</button>
            <button className="btn" onClick={() => handleStrategy('Attack (Conservative)', 1, 4, 0)}>Conservative</button>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <span style={{ width: '60px', color: '#3498db', fontWeight: 'bold', alignSelf: 'center' }}>Defend:</span>
            <button className="btn" onClick={() => handleStrategy('Defend (Zone)', 2, 0, 7)}>Zone</button>
            <button className="btn" onClick={() => handleStrategy('Defend (Marking)', 2, 0, 8)}>Marking</button>
            <button className="btn" onClick={() => handleStrategy('Defend (Focus)', 2, 0, 9)}>Focus</button>
          </div>
        </div>
      </div>

      {/* Status Info */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '200px' }}>
        <div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Active Strategy</div>
          <div style={{ background: 'var(--bg-base)', border: '1px solid var(--border)', padding: '8px', borderRadius: '4px', color: 'var(--accent)', fontWeight: 'bold' }}>
            {isStarted ? activeStrategy : 'Stopped'}
          </div>
        </div>
      </div>

    </div>
  );
};

export default ControlPanel;
