import React from 'react';
import { Bot, Battery, Zap, Shield, Crosshair, Users, AlertCircle, Goal } from 'lucide-react';

const ROLE_MAP = {
  0: 'NO ROLE', 1: 'ACTIVE', 2: 'PASSIVE',
  3: 'ASSISTANT', 4: 'MIDFIELD', 5: 'SUBSTITUTE',
  6: 'GOALKEEPER'
};

const ACTION_MAP = {
  0: 'Idle', 1: 'Stuck', 2: 'Searching',
  3: 'Catching', 4: 'Avoiding', 5: 'Passing',
  6: 'Receiving', 7: 'Shooting', 8: 'Positioned'
};

const ROLE_STYLE = {
  'ACTIVE':    { color: '#3b82f6', icon: Zap },
  'PASSIVE':   { color: '#06b6d4', icon: Shield },
  'ASSISTANT': { color: '#8b5cf6', icon: Users },
  'MIDFIELD':  { color: '#f59e0b', icon: Crosshair },
  'SUBSTITUTE':{ color: '#64748b', icon: AlertCircle },
  'GOALKEEPER':{ color: '#10b981', icon: Goal },
  'NO ROLE':   { color: '#334155', icon: Bot },
  'Unknown':   { color: '#334155', icon: Bot },
};

const decodeRosBytes = (data) => {
  if (typeof data === 'string') {
    try { return Array.from(window.atob(data)).map(c => c.charCodeAt(0)); }
    catch { return []; }
  }
  return data || [];
};

const RobotInfoCard = ({ id, battery, role, action }) => {
  const style = ROLE_STYLE[role] || ROLE_STYLE['Unknown'];
  const RoleIcon = style.icon;
  const batteryColor = battery > 60 ? '#10b981' : battery > 30 ? '#f59e0b' : '#f43f5e';

  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border-subtle)',
      borderRadius: 'var(--radius-md)',
      padding: '10px 12px',
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
      transition: 'all 0.2s ease',
      cursor: 'default',
      position: 'relative',
    }}
    onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--border-hover)'; e.currentTarget.style.transform = 'translateX(3px)'; }}
    onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-subtle)'; e.currentTarget.style.transform = 'translateX(0)'; }}
    >
      {/* Left accent */}
      <div style={{ position: 'absolute', left: 0, top: '20%', bottom: '20%', width: '2px', background: style.color, borderRadius: 2 }} />
      
      {/* Icon badge */}
      <div style={{
        width: '34px', height: '34px', borderRadius: 'var(--radius-sm)',
        background: `${style.color}12`, border: `1px solid ${style.color}20`,
        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      }}>
        <RoleIcon size={15} color={style.color} />
      </div>

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '0.75rem', fontWeight: 700, color: style.color }}>
              #{id}
            </span>
            <span style={{
              fontSize: '0.58rem', fontWeight: 700, color: style.color,
              background: `${style.color}10`, padding: '2px 6px', borderRadius: '4px',
              letterSpacing: '0.5px', textTransform: 'uppercase',
            }}>
              {role}
            </span>
          </div>
          <span style={{ fontSize: '0.6rem', color: 'var(--text-dim)', fontStyle: 'italic' }}>{action}</span>
        </div>
        
        {/* Battery */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Battery size={11} color={batteryColor} />
          <div style={{ flex: 1, height: '3px', borderRadius: '2px', background: 'rgba(255,255,255,0.04)', overflow: 'hidden' }}>
            <div style={{
              width: `${battery}%`, height: '100%', borderRadius: '2px',
              background: batteryColor, transition: 'width 0.5s ease',
            }} />
          </div>
          <span style={{ fontSize: '0.58rem', color: 'var(--text-dim)', fontFamily: "'JetBrains Mono'" }}>{battery}%</span>
        </div>
      </div>
    </div>
  );
};

const RobotInfo = ({ allocationInfo }) => {
  const robots = [1, 2, 3, 4, 5].map((id, index) => {
    let battery = 100, role = 'Unknown', action = 'Unknown';
    if (allocationInfo?.robotID?.length > index) {
      battery = allocationInfo.batteryState[index] || 0;
      const rolesArray = decodeRosBytes(allocationInfo.currentRole);
      const actionsArray = decodeRosBytes(allocationInfo.currentAction);
      role = ROLE_MAP[rolesArray[index]] || 'Unknown';
      action = ACTION_MAP[actionsArray[index]] || 'Unknown';
    }
    return { id, battery, role, action };
  });

  return (
    <>
      <div className="section-header">
        <div className="icon-wrapper blue"><Bot size={15} /></div>
        <span>Fleet Status</span>
        <div className="badge" style={{ background: 'var(--emerald-glow)', color: 'var(--emerald)' }}>
          <span className="status-dot online" style={{ marginRight: '4px' }} /> 5 online
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
        {robots.map(r => <RobotInfoCard key={r.id} {...r} />)}
      </div>
    </>
  );
};

export default RobotInfo;
