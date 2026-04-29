import { useEffect, useState, useRef } from 'react';
import FieldDisplay from './components/FieldDisplay';
import RobotInfo from './components/RobotInfo';
import ControlPanel from './components/ControlPanel';

const ROSLIB = window.ROSLIB;

function App() {
  const [connected, setConnected] = useState(false);
  const [rosUrl, setRosUrl] = useState('ws://localhost:9090');
  const [allocationInfo, setAllocationInfo] = useState(null);
  const [robotPos, setRobotPos] = useState([null, null, null, null, null]);
  const rosRef = useRef(null);

  const connectToROS = (url) => {
    if (rosRef.current) {
      rosRef.current.close();
    }

    const ros = new ROSLIB.Ros({
      url: url,
    });

    ros.on('connection', () => {
      console.log('Connected to websocket server.');
      setConnected(true);
    });

    ros.on('error', (error) => {
      console.log('Error connecting to websocket server: ', error);
      setConnected(false);
    });

    ros.on('close', () => {
      console.log('Connection to websocket server closed.');
      setConnected(false);
    });

    rosRef.current = ros;

    // Subscribe to allocation info
    const allocationListener = new ROSLIB.Topic({
      ros: ros,
      name: '/BCI_control/allocation_info',
      messageType: 'nubot_common/AllocationInfo'
    });

    allocationListener.subscribe((message) => {
      setAllocationInfo(message);
    });

    // Subscribe to all 5 robot interface_info for live positions
    for (let i = 1; i <= 5; i++) {
      const posListener = new ROSLIB.Topic({
        ros: ros,
        name: `/nubot${i}/nubotcontrol/interface_info`,
        messageType: 'nubot_common/InterfaceInfo'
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
    return () => {
      if (rosRef.current) {
        rosRef.current.close();
      }
    };
  }, []);

  const sendBciCommand = (strategyData) => {
    if (!connected || !rosRef.current) return;
    
    // Publish directly to the robots, bypassing the archaic C++ 1-6 state machine
    const bciTopic = new ROSLIB.Topic({
      ros: rosRef.current,
      name: '/BCI_control/BCI_info',
      messageType: 'nubot_common/BCIInfo'
    });

    const msg = new ROSLIB.Message({
      isreset: false,
      ball_state: 0,
      stop_start: strategyData.stop_start || false,
      selectstrategy: strategyData.selectstrategy || 0,
      attackmode: strategyData.attackmode || 0,
      defendmode: strategyData.defendmode || 0,
      selectrobot: strategyData.selectrobot || 0,
      robotmode: strategyData.robotmode || 0
    });
    
    bciTopic.publish(msg);
  };

  return (
    <div className="layout-container">
      <div className="top-section">
        <div className="main-view glass-panel">
          <FieldDisplay robotPos={robotPos} />
        </div>
        <div className="side-panel">
          <RobotInfo allocationInfo={allocationInfo} />
        </div>
      </div>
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
    </div>
  );
}

export default App;
