import React, { useState } from 'react';
import { Handshake, Brain, Bot, Zap, Users, SlidersHorizontal } from 'lucide-react';

const MODES = [
  { id: 'override', label: 'Human Override', Icon: Brain, desc: 'Human has full control over strategy.' },
  { id: 'ai_assist', label: 'AI Assist', Icon: Bot, desc: 'AI suggests strategies, human approves.' },
  { id: 'autonomous', label: 'AI Autonomous', Icon: Zap, desc: 'Swarm decides independently via MARL.' },
  { id: 'hybrid', label: 'Hybrid Voting', Icon: Users, desc: 'α × Human + (1-α) × Swarm consensus.' },
];

const CollaborationPanel = ({ onModeChange }) => {
  const [activeMode, setActiveMode] = useState('hybrid');
  const [alpha, setAlpha] = useState(0.6);

  const handleModeSelect = (modeId) => {
    setActiveMode(modeId);
    if (onModeChange) onModeChange({ mode: modeId, alpha });
  };

  const handleAlphaChange = (e) => {
    const val = parseFloat(e.target.value);
    setAlpha(val);
    if (onModeChange) onModeChange({ mode: activeMode, alpha: val });
  };

  return (
    <div className="collaboration-panel">
      <div className="section-header">
        <div className="icon-wrapper violet"><Handshake size={15} /></div>
        <span>Human-AI Collaboration</span>
      </div>

      <div className="collab-modes">
        {MODES.map(mode => (
          <button
            key={mode.id}
            className={`collab-mode-btn ${activeMode === mode.id ? 'active' : ''}`}
            onClick={() => handleModeSelect(mode.id)}
          >
            <span className="collab-icon"><mode.Icon size={18} /></span>
            <span className="collab-label">{mode.label}</span>
          </button>
        ))}
      </div>

      <div style={{ margin: '10px 0 0', fontSize: '0.72rem', color: 'var(--text-dim)' }}>
        {MODES.find(m => m.id === activeMode)?.desc}
      </div>

      {activeMode === 'hybrid' && (
        <div className="alpha-slider">
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '8px' }}>
            <SlidersHorizontal size={12} color="var(--text-dim)" />
            <span style={{ fontSize: '0.65rem', color: 'var(--text-dim)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Blend Ratio</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.62rem', color: 'var(--text-dim)', marginBottom: '4px' }}>
            <span>Swarm</span>
            <span>Human</span>
          </div>
          <input type="range" min="0" max="1" step="0.05" value={alpha} onChange={handleAlphaChange} />
          <div style={{ textAlign: 'center', marginTop: '6px' }}>
            <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 700, fontSize: '0.85rem', color: 'var(--accent-light)' }}>
              α = {alpha.toFixed(2)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default CollaborationPanel;
