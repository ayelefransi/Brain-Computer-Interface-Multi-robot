import React from 'react';

const RobotInfoCard = ({ id, battery, role, action }) => (
  <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '12px' }}>
    <div style={{ color: 'var(--accent)', fontWeight: 'bold', marginBottom: '8px' }}>NuBot {id}</div>
    
    <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr', gap: '8px', alignItems: 'center', fontSize: '0.9rem' }}>
      <div style={{ color: 'var(--text-muted)' }}>Battery</div>
      <div style={{ background: 'var(--bg-base)', height: '16px', borderRadius: '8px', overflow: 'hidden', position: 'relative' }}>
        <div style={{ width: `${battery}%`, height: '100%', background: 'var(--success)', transition: 'width 0.3s' }} />
        <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#000', fontWeight: 'bold' }}>
          {battery}%
        </div>
      </div>
      
      <div style={{ color: 'var(--text-muted)' }}>Role</div>
      <div style={{ background: 'var(--bg-base)', padding: '4px 8px', borderRadius: '4px' }}>
        {role}
      </div>
      
      <div style={{ color: 'var(--text-muted)' }}>Action</div>
      <div style={{ background: 'var(--bg-base)', padding: '4px 8px', borderRadius: '4px' }}>
        {action}
      </div>
    </div>
  </div>
);

const ROLE_MAP = {
  0: 'NO ROLE',
  1: 'ACTIVE',
  2: 'PASSIVE',
  3: 'ASSISTANT',
  4: 'MIDFIELD',
  5: 'SUBSTITUTE'
};

const ACTION_MAP = {
  0: 'No Action',
  1: 'Stucked',
  2: 'Can Not See Ball',
  3: 'Catch Ball',
  4: 'Avoid Obs',
  5: 'Pass',
  6: 'Receive',
  7: 'Shoot',
  8: 'Positioned'
};

const decodeRosBytes = (data) => {
  if (typeof data === 'string') {
    try {
      const binaryStr = window.atob(data);
      return Array.from(binaryStr).map(c => c.charCodeAt(0));
    } catch (e) {
      return [];
    }
  }
  return data || [];
};

const RobotInfo = ({ allocationInfo }) => {
  // Mock data if no connection or no allocation info yet
  const robots = [1, 2, 3, 4, 5].map((id, index) => {
    let battery = 100;
    let role = 'Unknown';
    let action = 'Unknown';

    if (allocationInfo && allocationInfo.robotID && allocationInfo.robotID.length > index) {
      battery = allocationInfo.batteryState[index] || 0;
      
      const rolesArray = decodeRosBytes(allocationInfo.currentRole);
      const actionsArray = decodeRosBytes(allocationInfo.currentAction);
      
      const rawRole = rolesArray.length > index ? rolesArray[index] : null;
      const rawAction = actionsArray.length > index ? actionsArray[index] : null;
      
      role = ROLE_MAP[rawRole] || rawRole || 'Unknown';
      action = ACTION_MAP[rawAction] || rawAction || 'Unknown';
    }

    return { id, battery, role, action };
  });

  return (
    <>
      <h3 style={{ margin: '0 0 10px 0', color: 'var(--text-main)' }}>Robot Information</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', overflowY: 'auto', flex: 1, paddingRight: '5px' }}>
        {robots.map((r) => (
          <RobotInfoCard key={r.id} {...r} />
        ))}
      </div>
    </>
  );
};

export default RobotInfo;
