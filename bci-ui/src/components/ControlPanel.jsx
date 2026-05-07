import React, { useState } from 'react';
import { Play, Square, Plug, Unplug, Swords, ShieldCheck, Target, CheckCircle2 } from 'lucide-react';

// ─── MUST be outside the parent component ────────────────────────────────────
// Defining it inside ControlPanel caused React to see a new component type on
// every render → remount → click handlers silently dropped.
const StrategyBtn = ({ label, onClick, active, disabled }) => {
  const [hovered, setHovered] = useState(false);

  const base = {
    flex: 1,
    padding: '9px 6px',
    fontSize: '0.74rem',
    fontWeight: 600,
    cursor: disabled ? 'not-allowed' : 'pointer',
    border: '1px solid',
    borderRadius: '8px',
    transition: 'all 0.18s ease',
    letterSpacing: '0.3px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '5px',
    opacity: disabled ? 0.4 : 1,
    outline: 'none',
    fontFamily: "'Inter', sans-serif",
  };

  const stateStyle = active
    ? {
        borderColor: '#3b82f6',
        background: 'rgba(59,130,246,0.18)',
        color: '#93c5fd',
        boxShadow: '0 0 12px rgba(59,130,246,0.3)',
      }
    : hovered && !disabled
    ? {
        borderColor: 'rgba(255,255,255,0.25)',
        background: 'rgba(255,255,255,0.07)',
        color: '#e2e8f0',
        boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
      }
    : {
        borderColor: 'rgba(255,255,255,0.08)',
        background: 'rgba(255,255,255,0.03)',
        color: '#64748b',
      };

  return (
    <button
      style={{ ...base, ...stateStyle }}
      onClick={disabled ? undefined : onClick}
      onMouseEnter={() => !disabled && setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onMouseDown={e => { if (!disabled) e.currentTarget.style.transform = 'scale(0.96)'; }}
      onMouseUp={e => { e.currentTarget.style.transform = 'scale(1)'; }}
    >
      {active && <CheckCircle2 size={11} />}
      {label}
    </button>
  );
};
// ─────────────────────────────────────────────────────────────────────────────

const ControlPanel = ({ connected, rosUrl, setRosUrl, onConnect, onDisconnect, onSendCommand }) => {
  const [activeStrategy, setActiveStrategy] = useState(null);
  const [isStarted, setIsStarted] = useState(false);

  const handleStartStop = () => {
    const next = !isStarted;
    setIsStarted(next);
    onSendCommand({ stop_start: next, selectstrategy: 0, attackmode: 0, defendmode: 0 });
  };

  const handleStrategy = (strategyName, selectstrategy, attackmode, defendmode) => {
    setActiveStrategy(strategyName);
    if (!isStarted) setIsStarted(true);
    onSendCommand({ stop_start: true, selectstrategy, attackmode, defendmode });
  };

  return (
    <div style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'space-between', padding: '0 12px', gap: '16px' }}>

      {/* Connection */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '200px', flexShrink: 0 }}>
        <input
          type="text"
          value={rosUrl}
          onChange={(e) => setRosUrl(e.target.value)}
          style={{
            width: '100%', background: 'var(--bg-card)', border: '1px solid var(--border-subtle)',
            color: 'var(--text-main)', padding: '6px 10px', borderRadius: 'var(--radius-sm)',
            fontFamily: "'JetBrains Mono', monospace", fontSize: '0.72rem', outline: 'none',
          }}
        />
        <button
          className={`btn ${connected ? '' : 'primary'}`}
          onClick={connected ? onDisconnect : onConnect}
          style={{ width: '100%', padding: '6px', fontSize: '0.72rem' }}
        >
          {connected ? <><Unplug size={13} /> Disconnect</> : <><Plug size={13} /> Connect</>}
        </button>
      </div>

      {/* Start / Stop circle */}
      <button
        style={{
          width: '72px', height: '72px', borderRadius: '50%', border: 'none', cursor: connected ? 'pointer' : 'not-allowed',
          background: isStarted ? 'linear-gradient(135deg, #f43f5e, #e11d48)' : 'var(--gradient-brand)',
          color: '#fff', fontWeight: 800, fontSize: '0.75rem', letterSpacing: '0.5px',
          boxShadow: isStarted ? '0 0 28px rgba(244,63,94,0.35)' : '0 0 28px rgba(59,130,246,0.35)',
          transition: 'all 0.25s ease', fontFamily: "'Inter', sans-serif",
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px',
          flexShrink: 0, opacity: connected ? 1 : 0.45,
        }}
        onClick={connected ? handleStartStop : undefined}
        onMouseEnter={e => { if (connected) e.currentTarget.style.transform = 'scale(1.08)'; }}
        onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; }}
        onMouseDown={e => { if (connected) e.currentTarget.style.transform = 'scale(0.96)'; }}
        onMouseUp={e => { e.currentTarget.style.transform = 'scale(1)'; }}
      >
        {isStarted ? <Square size={16} /> : <Play size={16} />}
        <span style={{ fontSize: '0.6rem' }}>{isStarted ? 'STOP' : 'START'}</span>
      </button>

      {/* Strategy grid */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>

        {/* ATTACK row */}
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', width: '68px', flexShrink: 0 }}>
            <Swords size={12} color="#f43f5e" />
            <span style={{ fontSize: '0.62rem', fontWeight: 700, color: '#f43f5e', letterSpacing: '0.5px' }}>ATTACK</span>
          </div>
          <StrategyBtn label="Balance"      active={activeStrategy === 'ATK:Balance'}      disabled={!connected} onClick={() => handleStrategy('ATK:Balance',      1, 5, 0)} />
          <StrategyBtn label="Radical"      active={activeStrategy === 'ATK:Radical'}      disabled={!connected} onClick={() => handleStrategy('ATK:Radical',      1, 6, 0)} />
          <StrategyBtn label="Conservative" active={activeStrategy === 'ATK:Conservative'} disabled={!connected} onClick={() => handleStrategy('ATK:Conservative', 1, 4, 0)} />
          <StrategyBtn label="Pressing"     active={activeStrategy === 'ATK:Pressing'}     disabled={!connected} onClick={() => handleStrategy('ATK:Pressing',     1, 19, 0)} />
          <StrategyBtn label="Counter"      active={activeStrategy === 'ATK:Counter'}      disabled={!connected} onClick={() => handleStrategy('ATK:Counter',      1, 20, 0)} />
        </div>

        {/* DEFEND row */}
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', width: '68px', flexShrink: 0 }}>
            <ShieldCheck size={12} color="#06b6d4" />
            <span style={{ fontSize: '0.62rem', fontWeight: 700, color: '#06b6d4', letterSpacing: '0.5px' }}>DEFEND</span>
          </div>
          <StrategyBtn label="Zone"    active={activeStrategy === 'DEF:Zone'}    disabled={!connected} onClick={() => handleStrategy('DEF:Zone',    2, 0, 7)} />
          <StrategyBtn label="Marking" active={activeStrategy === 'DEF:Marking'} disabled={!connected} onClick={() => handleStrategy('DEF:Marking', 2, 0, 8)} />
          <StrategyBtn label="Focus"   active={activeStrategy === 'DEF:Focus'}   disabled={!connected} onClick={() => handleStrategy('DEF:Focus',   2, 0, 9)} />
        </div>
      </div>

      {/* Active indicator */}
      <div style={{ width: '140px', flexShrink: 0, textAlign: 'center' }}>
        <div style={{ fontSize: '0.58rem', color: 'var(--text-dim)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '1.2px', fontWeight: 700 }}>
          Active
        </div>
        <div style={{
          background: 'var(--bg-card)', border: `1px solid ${isStarted && activeStrategy ? '#3b82f6' : 'var(--border-subtle)'}`,
          padding: '10px', borderRadius: 'var(--radius-md)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
          fontWeight: 700, fontSize: '0.74rem',
          color: isStarted && activeStrategy ? '#93c5fd' : 'var(--text-dim)',
          fontFamily: "'JetBrains Mono', monospace",
          boxShadow: isStarted && activeStrategy ? '0 0 10px rgba(59,130,246,0.2)' : 'none',
          transition: 'all 0.25s ease',
        }}>
          {isStarted
            ? <><Target size={13} /> {activeStrategy || 'Running'}</>
            : <><Square size={13} /> Stopped</>}
        </div>
      </div>
    </div>
  );
};

export default ControlPanel;
