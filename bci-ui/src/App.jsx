import { useEffect, useState, useRef } from 'react';
import { Brain, BarChart3, Clapperboard } from 'lucide-react';
import FieldDisplay from './components/FieldDisplay';
import RobotInfo from './components/RobotInfo';
import ControlPanel from './components/ControlPanel';
import FaultDashboard from './components/FaultDashboard';
import MetricsDashboard from './components/MetricsDashboard';
import CollaborationPanel from './components/CollaborationPanel';
import ScenarioEngine from './components/ScenarioEngine';
import MatchScoreboard from './components/MatchScoreboard';
import GameControls from './components/GameControls';

const ROSLIB = window.ROSLIB;

function App() {
  const [connected, setConnected] = useState(false);
  const [rosUrl, setRosUrl] = useState('ws://localhost:9090');
  const [allocationInfo, setAllocationInfo] = useState(null);
  const [robotPos, setRobotPos] = useState([null, null, null, null, null]);
  const rosRef = useRef(null);

  const connectToROS = (url) => {
    if (rosRef.current) rosRef.current.close();

    const ros = new ROSLIB.Ros({ url });
    ros.on('connection', () => { setConnected(true); });
    ros.on('error', () => { setConnected(false); });
    ros.on('close', () => { setConnected(false); });
    rosRef.current = ros;

    const allocationListener = new ROSLIB.Topic({
      ros, name: '/BCI_control/allocation_info', messageType: 'nubot_common/AllocationInfo'
    });
    allocationListener.subscribe((message) => setAllocationInfo(message));

    for (let i = 1; i <= 5; i++) {
      const posListener = new ROSLIB.Topic({
        ros, name: `/nubot${i}/nubotcontrol/interface_info`, messageType: 'nubot_common/InterfaceInfo'
      });
      posListener.subscribe((message) => {
        setRobotPos(prev => {
          const newPos = [...prev];
          newPos[i - 1] = message.robotinfo.pos;
          return newPos;
        });
      });
    }
  };

  useEffect(() => {
    connectToROS(rosUrl);
    return () => { if (rosRef.current) rosRef.current.close(); };
  }, []);

  const lastCommandRef = useRef(null);
  const republishTimerRef = useRef(null);

  const sendBciCommand = (strategyData) => {
    if (!connected || !rosRef.current) return;
    
    const bciTopic = new ROSLIB.Topic({
      ros: rosRef.current, name: '/BCI_control/BCI_info', messageType: 'nubot_common/BCIInfo'
    });
    
    const payload = {
      isreset: false,
      ball_state: 0,
      stop_start: strategyData.stop_start || false,
      selectstrategy: strategyData.selectstrategy || 0,
      attackmode: strategyData.attackmode || 0,
      defendmode: strategyData.defendmode || 0,
      selectrobot: strategyData.selectrobot || 0,
      robotmode: strategyData.robotmode || 0,
      intent_confidence: 0.8,
      raw_signal_features: ''
    };
    
    console.log('[BCI] Publishing:', payload);
    const msg = new ROSLIB.Message(payload);
    bciTopic.publish(msg);
    lastCommandRef.current = { bciTopic, msg };
    
    // Republish every 500ms to keep the backend from reverting to idle
    if (republishTimerRef.current) clearInterval(republishTimerRef.current);
    republishTimerRef.current = setInterval(() => {
      if (lastCommandRef.current && rosRef.current) {
        lastCommandRef.current.bciTopic.publish(lastCommandRef.current.msg);
      }
    }, 500);
  };

  const [activeTab, setActiveTab] = useState('metrics');

  return (
    <div className="layout-container">
      {/* Header */}
      <div className="header-bar">
        <div className="header-logo">
          <Brain size={18} />
        </div>
        <div>
          <div className="header-title">BCI Multi-Robot Command</div>
          <div className="header-subtitle">Human-Swarm Strategic Consensus System</div>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className={`status-dot ${connected ? 'online' : 'offline'}`} />
          <span style={{ fontSize: '0.7rem', fontWeight: 600, color: connected ? 'var(--emerald)' : 'var(--rose)' }}>
            {connected ? 'ROS CONNECTED' : 'DISCONNECTED'}
          </span>
        </div>
      </div>

      {/* Main Content */}
      <div className="top-section">
        <div className="main-view glass-panel">
          <MatchScoreboard rosRef={rosRef} connected={connected} />
          <FieldDisplay robotPos={robotPos} rosRef={rosRef} connected={connected} />
        </div>
        <div className="side-panel">
          <div className="glass-panel" style={{ padding: '14px', flex: '0 0 auto' }}>
            <GameControls rosRef={rosRef} connected={connected} onSendCommand={sendBciCommand} />
          </div>
          <div className="glass-panel" style={{ padding: '14px', flex: '0 0 auto' }}>
            <RobotInfo allocationInfo={allocationInfo} />
          </div>
          <div className="glass-panel" style={{ marginTop: '8px', flex: '0 0 auto' }}>
            <CollaborationPanel onModeChange={(mode) => console.log('Mode:', mode)} />
          </div>
          <div className="glass-panel" style={{ marginTop: '8px', flex: '0 0 auto' }}>
            <FaultDashboard rosRef={rosRef} connected={connected} />
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="bottom-panel glass-panel">
        <ControlPanel 
          connected={connected} 
          rosUrl={rosUrl}
          setRosUrl={setRosUrl}
          onConnect={() => connectToROS(rosUrl)}
          onDisconnect={() => rosRef.current?.close()}
          onSendCommand={sendBciCommand}
        />
      </div>

      {/* Analytics */}
      <div className="analytics-section">
        <div className="tab-bar">
          <button className={`tab-btn ${activeTab === 'metrics' ? 'active' : ''}`} onClick={() => setActiveTab('metrics')}>
            <BarChart3 size={14} /> Metrics
          </button>
          <button className={`tab-btn ${activeTab === 'scenarios' ? 'active' : ''}`} onClick={() => setActiveTab('scenarios')}>
            <Clapperboard size={14} /> Scenarios
          </button>
        </div>
        <div className="tab-content glass-panel">
          {activeTab === 'metrics' && <MetricsDashboard rosRef={rosRef} connected={connected} />}
          {activeTab === 'scenarios' && <ScenarioEngine rosRef={rosRef} connected={connected} onSendCommand={sendBciCommand} />}
        </div>
      </div>
    </div>
  );
}

export default App;
