import { useState } from 'react';
import { Play, Pause, RotateCcw, StopCircle } from 'lucide-react';

export default function GameControls({ rosRef, connected, onSendCommand }) {
  const [isPlaying, setIsPlaying] = useState(false);

  const publishGameCommand = (start) => {
    if (!connected || !rosRef.current) return;
    const ROSLIB = window.ROSLIB;
    const topic = new ROSLIB.Topic({
      ros: rosRef.current,
      name: '/game/command',
      messageType: 'std_msgs/Bool',
    });
    topic.publish(new ROSLIB.Message({ data: start }));
    setIsPlaying(start);
  };

  const handleStart = () => {
    publishGameCommand(true);
    // Also send BCI start so robots move
    if (onSendCommand) {
      onSendCommand({
        stop_start: true,
        selectstrategy: 1,
        attackmode: 5,  // BALANCE
        defendmode: 0,
        selectrobot: 0,
        robotmode: 0,
      });
    }
  };

  const handleStop = () => {
    publishGameCommand(false);
    if (onSendCommand) {
      onSendCommand({ stop_start: false });
    }
  };

  const handleReset = () => {
    publishGameCommand(false);
    setTimeout(() => publishGameCommand(true), 1500);
  };

  return (
    <div style={styles.wrapper}>
      <span style={styles.label}>MATCH</span>
      <div style={styles.btnRow}>
        {!isPlaying ? (
          <button style={{ ...styles.btn, ...styles.playBtn }} onClick={handleStart} disabled={!connected}>
            <Play size={14} /> Start
          </button>
        ) : (
          <button style={{ ...styles.btn, ...styles.pauseBtn }} onClick={handleStop}>
            <Pause size={14} /> Pause
          </button>
        )}
        <button style={{ ...styles.btn, ...styles.resetBtn }} onClick={handleReset} disabled={!connected}>
          <RotateCcw size={14} /> Reset
        </button>
      </div>
    </div>
  );
}

const styles = {
  wrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    padding: '10px 0',
  },
  label: {
    fontSize: '0.55rem',
    fontWeight: 700,
    letterSpacing: '0.12em',
    color: '#64748b',
  },
  btnRow: {
    display: 'flex',
    gap: '6px',
  },
  btn: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    padding: '6px 12px',
    borderRadius: '6px',
    border: '1px solid transparent',
    fontSize: '0.7rem',
    fontWeight: 700,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  playBtn: {
    background: 'rgba(34,197,94,0.15)',
    color: '#22c55e',
    border: '1px solid rgba(34,197,94,0.3)',
  },
  pauseBtn: {
    background: 'rgba(245,158,11,0.15)',
    color: '#f59e0b',
    border: '1px solid rgba(245,158,11,0.3)',
  },
  resetBtn: {
    background: 'rgba(99,102,241,0.12)',
    color: '#818cf8',
    border: '1px solid rgba(99,102,241,0.25)',
  },
};
