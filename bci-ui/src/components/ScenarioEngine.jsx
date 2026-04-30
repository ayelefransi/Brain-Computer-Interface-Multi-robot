import React, { useState } from 'react';
import { Clapperboard, Shield, Zap, Flame, Cpu, Globe, Loader } from 'lucide-react';

const SCENARIOS = [
  {
    id: 'penalty_defense', name: 'Penalty Defense', Icon: Shield,
    desc: 'Tight defensive wall formation against charging opponent.',
    config: { selectstrategy: 2, defendmode: 7, attackmode: 0 },
    color: '#06b6d4',
  },
  {
    id: 'fast_break', name: 'Fast Break', Icon: Zap,
    desc: 'Counter-attack: intercept and transition to radical attack.',
    config: { selectstrategy: 1, attackmode: 6, defendmode: 0 },
    color: '#f59e0b',
  },
  {
    id: 'high_press', name: 'High Press', Icon: Flame,
    desc: 'Aggressive forward push with man-to-man marking.',
    config: { selectstrategy: 2, defendmode: 8, attackmode: 0 },
    color: '#f43f5e',
  },
  {
    id: 'sensor_failure', name: 'Sensor Failure', Icon: Cpu,
    desc: 'Corrupted sensors on R2 & R3. Tests consensus resilience.',
    config: { fault: true, targets: [2, 3] },
    color: '#8b5cf6',
  },
  {
    id: 'network_chaos', name: 'Network Chaos', Icon: Globe,
    desc: '40% packet loss + 300ms latency. Tests strategy stability.',
    config: { fault: true, latency: 300, packetLoss: 40 },
    color: '#10b981',
  },
];

const ROSLIB = window.ROSLIB;

const ScenarioEngine = ({ rosRef, connected, onSendCommand }) => {
  const [activeScenario, setActiveScenario] = useState(null);
  const [running, setRunning] = useState(false);

  const runScenario = (scenario) => {
    if (!connected || !rosRef.current) return;
    setActiveScenario(scenario.id);
    setRunning(true);

    if (scenario.config.fault) {
      const faultTopic = new ROSLIB.Topic({
        ros: rosRef.current, name: '/fault_injector/command', messageType: 'std_msgs/String'
      });
      if (scenario.config.targets) {
        scenario.config.targets.forEach(t => faultTopic.publish(new ROSLIB.Message({ data: JSON.stringify({ action: 'kill_node', target: `nubot${t}` }) })));
      }
      if (scenario.config.latency) faultTopic.publish(new ROSLIB.Message({ data: JSON.stringify({ action: 'set_latency', target: 'network', value: scenario.config.latency }) }));
      if (scenario.config.packetLoss) faultTopic.publish(new ROSLIB.Message({ data: JSON.stringify({ action: 'set_packet_loss', target: 'network', value: scenario.config.packetLoss }) }));
    } else {
      onSendCommand({ stop_start: true, selectstrategy: scenario.config.selectstrategy, attackmode: scenario.config.attackmode, defendmode: scenario.config.defendmode });
    }

    setTimeout(() => { setRunning(false); setActiveScenario(null); }, 15000);
  };

  return (
    <div className="scenario-engine">
      <div className="section-header">
        <div className="icon-wrapper amber"><Clapperboard size={15} /></div>
        <span>Scenario Engine</span>
        <div className="badge" style={{ background: 'var(--accent-glow)', color: 'var(--accent-light)' }}>
          {SCENARIOS.length} presets
        </div>
      </div>
      <div className="scenario-grid">
        {SCENARIOS.map(s => (
          <button key={s.id} className={`scenario-card ${activeScenario === s.id ? 'active' : ''}`} onClick={() => runScenario(s)} disabled={running}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <div style={{
                width: '30px', height: '30px', borderRadius: 'var(--radius-sm)',
                background: `${s.color}12`, border: `1px solid ${s.color}20`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <s.Icon size={14} color={s.color} />
              </div>
              <span className="scenario-name" style={{ color: s.color }}>{s.name}</span>
            </div>
            <div className="scenario-desc">{s.desc}</div>
            {activeScenario === s.id && (
              <div className="scenario-running"><Loader size={11} /> Running...</div>
            )}
          </button>
        ))}
      </div>
    </div>
  );
};

export default ScenarioEngine;
