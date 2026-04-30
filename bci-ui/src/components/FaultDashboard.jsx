import React, { useState } from 'react';
import { AlertTriangle, Skull, Timer, WifiOff } from 'lucide-react';

const ROSLIB = window.ROSLIB;

const FaultDashboard = ({ rosRef, connected }) => {
  const [latency, setLatency] = useState(0);
  const [packetLoss, setPacketLoss] = useState(0);

  const sendFaultCommand = (action, target, value = null) => {
    if (!connected || !rosRef.current) return;
    const faultTopic = new ROSLIB.Topic({
      ros: rosRef.current, name: '/fault_injector/command', messageType: 'std_msgs/String'
    });
    faultTopic.publish(new ROSLIB.Message({ data: JSON.stringify({ action, target, value }) }));
  };

  return (
    <div className="fault-dashboard">
      <div className="section-header">
        <div className="icon-wrapper rose"><AlertTriangle size={15} /></div>
        <span>Fault Injection</span>
      </div>
      
      <div className="fault-controls">
        <div className="control-group">
          <label><Skull size={10} style={{ marginRight: '4px', verticalAlign: 'middle' }} />Kill Robot Node</label>
          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
            {[1, 2, 3, 4, 5].map(id => (
              <button key={id} className="btn-danger" onClick={() => sendFaultCommand("kill_node", `nubot${id}`)}>
                <Skull size={10} /> R{id}
              </button>
            ))}
          </div>
        </div>

        <div className="control-group" style={{ marginTop: '10px' }}>
          <label><Timer size={10} style={{ marginRight: '4px', verticalAlign: 'middle' }} />Network Latency</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <input type="number" value={latency} onChange={e => setLatency(parseInt(e.target.value) || 0)} />
            <span style={{ fontSize: '0.65rem', color: 'var(--text-dim)' }}>ms</span>
            <button className="btn-warning" onClick={() => sendFaultCommand("set_latency", "network", latency)}>
              <Timer size={10} /> Apply
            </button>
          </div>
        </div>

        <div className="control-group" style={{ marginTop: '10px' }}>
          <label><WifiOff size={10} style={{ marginRight: '4px', verticalAlign: 'middle' }} />Packet Loss</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <input type="number" value={packetLoss} onChange={e => setPacketLoss(parseInt(e.target.value) || 0)} />
            <span style={{ fontSize: '0.65rem', color: 'var(--text-dim)' }}>%</span>
            <button className="btn-warning" onClick={() => sendFaultCommand("set_packet_loss", "network", packetLoss)}>
              <WifiOff size={10} /> Apply
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FaultDashboard;
