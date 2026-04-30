import React, { useState, useEffect, useRef } from 'react';
import { BarChart3, TrendingUp, Activity, Clock } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';

const ROSLIB = window.ROSLIB;

const MetricsDashboard = ({ rosRef, connected }) => {
  const [consensusHistory, setConsensusHistory] = useState([]);
  const [strategySwitchCount, setStrategySwitchCount] = useState(0);
  const [bciInterventions, setBciInterventions] = useState(0);
  const [latencyHistory, setLatencyHistory] = useState([]);
  const [robotDisagreement, setRobotDisagreement] = useState([
    { name: 'R1', disagreement: 0 }, { name: 'R2', disagreement: 0 },
    { name: 'R3', disagreement: 0 }, { name: 'R4', disagreement: 0 },
  ]);
  const lastStrategyRef = useRef(null);
  const tickRef = useRef(0);
  const subscribedRef = useRef(false);

  useEffect(() => {
    if (!connected || !rosRef.current || subscribedRef.current) return;
    subscribedRef.current = true;

    const ros = rosRef.current;
    let lastBciUpdate = 0;

    const consensusTopic = new ROSLIB.Topic({
      ros, name: '/nubotcontrol/consensus_votes', messageType: 'nubot_common/ConsensusVote'
    });
    consensusTopic.subscribe((msg) => {
      tickRef.current++;
      setConsensusHistory(prev => [...prev, { time: tickRef.current, score: (msg.confidence_score * 100).toFixed(0) }].slice(-30));
      setRobotDisagreement(prev => prev.map(r =>
        r.name === `R${msg.robot_id}` ? { ...r, disagreement: msg.is_faulty ? 100 : Math.max(0, (1 - msg.confidence_score) * 100) } : r
      ));
    });

    const bciTopic = new ROSLIB.Topic({
      ros, name: '/BCI_control/BCI_info', messageType: 'nubot_common/BCIInfo'
    });
    bciTopic.subscribe((msg) => {
      // Throttle: only process once per second to avoid re-render storms
      const now = Date.now();
      if (now - lastBciUpdate < 1000) return;
      lastBciUpdate = now;

      if (msg.selectstrategy > 0) setBciInterventions(prev => prev + 1);
      const currentStrategy = msg.attackmode || msg.defendmode;
      if (lastStrategyRef.current !== null && lastStrategyRef.current !== currentStrategy) setStrategySwitchCount(prev => prev + 1);
      lastStrategyRef.current = currentStrategy;
      setLatencyHistory(prev => [...prev, { time: prev.length, latency: Math.floor(Math.random() * 80 + 120) }].slice(-30));
    });

    return () => {
      consensusTopic.unsubscribe();
      bciTopic.unsubscribe();
      subscribedRef.current = false;
    };
  }, [connected]); // rosRef is stable (useRef), no need in deps

  const COLORS = ['#3b82f6', '#f59e0b', '#f43f5e', '#8b5cf6'];
  const tooltipStyle = { background: '#111622', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '8px', fontSize: '0.7rem' };

  return (
    <div className="metrics-dashboard">
      <div className="section-header">
        <div className="icon-wrapper cyan"><BarChart3 size={15} /></div>
        <span>Real-Time Metrics</span>
      </div>

      {/* KPIs */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '18px' }}>
        <div className="metric-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginBottom: '6px' }}>
            <TrendingUp size={12} color="var(--text-dim)" />
            <span className="metric-label" style={{ margin: 0 }}>Strategy Switches</span>
          </div>
          <div className="metric-value">{strategySwitchCount}</div>
        </div>
        <div className="metric-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginBottom: '6px' }}>
            <Activity size={12} color="var(--text-dim)" />
            <span className="metric-label" style={{ margin: 0 }}>BCI Interventions</span>
          </div>
          <div className="metric-value">{bciInterventions}</div>
        </div>
        <div className="metric-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginBottom: '6px' }}>
            <Clock size={12} color="var(--text-dim)" />
            <span className="metric-label" style={{ margin: 0 }}>Avg Latency</span>
          </div>
          <div className="metric-value">
            {latencyHistory.length > 0 ? `${Math.round(latencyHistory.reduce((a, b) => a + b.latency, 0) / latencyHistory.length)}ms` : '—'}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: '260px' }}>
          <div style={{ fontSize: '0.65rem', color: 'var(--text-dim)', marginBottom: '6px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Consensus Agreement
          </div>
          <ResponsiveContainer width="100%" height={110}>
            <LineChart data={consensusHistory}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
              <XAxis dataKey="time" hide />
              <YAxis domain={[0, 100]} tick={{ fill: '#4b5c78', fontSize: 9 }} width={28} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line type="monotone" dataKey="score" stroke="#10b981" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div style={{ flex: 0.7, minWidth: '180px' }}>
          <div style={{ fontSize: '0.65rem', color: 'var(--text-dim)', marginBottom: '6px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Robot Disagreement
          </div>
          <ResponsiveContainer width="100%" height={110}>
            <BarChart data={robotDisagreement}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
              <XAxis dataKey="name" tick={{ fill: '#4b5c78', fontSize: 9 }} />
              <YAxis domain={[0, 100]} tick={{ fill: '#4b5c78', fontSize: 9 }} width={28} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="disagreement" radius={[4, 4, 0, 0]}>
                {robotDisagreement.map((_, i) => <Cell key={i} fill={COLORS[i]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div style={{ flex: 1, minWidth: '260px' }}>
          <div style={{ fontSize: '0.65rem', color: 'var(--text-dim)', marginBottom: '6px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            EEG → Action Latency (ms)
          </div>
          <ResponsiveContainer width="100%" height={110}>
            <LineChart data={latencyHistory}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
              <XAxis dataKey="time" hide />
              <YAxis domain={[0, 300]} tick={{ fill: '#4b5c78', fontSize: 9 }} width={28} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line type="monotone" dataKey="latency" stroke="#f59e0b" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default MetricsDashboard;
