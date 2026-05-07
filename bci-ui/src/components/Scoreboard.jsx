import { useState, useEffect, useRef } from 'react';
import { Trophy, Timer, Zap, Target } from 'lucide-react';

const STATE_LABELS = {
  0: 'STOPPED',
  1: 'PLAYING',
  2: 'RESETTING',
  3: 'HALFTIME',
  4: 'FINISHED',
};

const STATE_COLORS = {
  0: '#94a3b8',
  1: '#22c55e',
  2: '#f59e0b',
  3: '#3b82f6',
  4: '#ef4444',
};

export default function Scoreboard({ rosRef, connected }) {
  const [gameState, setGameState] = useState({
    state: 0, score_team_a: 0, score_team_b: 0,
    elapsed_time: 0, episode_time_limit: 180, episode_number: 0,
  });
  const [goalFlash, setGoalFlash] = useState(null);
  const prevScoreRef = useRef({ a: 0, b: 0 });

  useEffect(() => {
    if (!connected || !rosRef.current) return;
    const ROSLIB = window.ROSLIB;
    const topic = new ROSLIB.Topic({
      ros: rosRef.current,
      name: '/game/state',
      messageType: 'nubot_common/GameState',
    });
    const handler = (msg) => setGameState(msg);
    topic.subscribe(handler);
    return () => topic.unsubscribe(handler);
  }, [connected]);

  // Goal flash animation
  useEffect(() => {
    const prev = prevScoreRef.current;
    if (gameState.score_team_a > prev.a) {
      setGoalFlash('a');
      setTimeout(() => setGoalFlash(null), 2000);
    } else if (gameState.score_team_b > prev.b) {
      setGoalFlash('b');
      setTimeout(() => setGoalFlash(null), 2000);
    }
    prevScoreRef.current = { a: gameState.score_team_a, b: gameState.score_team_b };
  }, [gameState.score_team_a, gameState.score_team_b]);

  const remaining = Math.max(0, gameState.episode_time_limit - gameState.elapsed_time);
  const mins = Math.floor(remaining / 60);
  const secs = Math.floor(remaining % 60);
  const pct = gameState.episode_time_limit > 0
    ? (gameState.elapsed_time / gameState.episode_time_limit) * 100
    : 0;

  const stateColor = STATE_COLORS[gameState.state] || '#94a3b8';

  return (
    <div style={styles.wrapper}>
      {/* Goal Flash Overlay */}
      {goalFlash && (
        <div style={{
          ...styles.goalFlash,
          background: goalFlash === 'a'
            ? 'linear-gradient(135deg, rgba(34,197,94,0.15), transparent)'
            : 'linear-gradient(135deg, rgba(239,68,68,0.15), transparent)',
        }}>
          <Trophy size={24} color={goalFlash === 'a' ? '#22c55e' : '#ef4444'} />
          <span style={{ fontSize: '1.2rem', fontWeight: 800, color: goalFlash === 'a' ? '#22c55e' : '#ef4444' }}>
            GOAL!
          </span>
        </div>
      )}

      {/* Match Status Badge */}
      <div style={styles.statusRow}>
        <span style={{ ...styles.badge, background: stateColor + '22', color: stateColor, borderColor: stateColor }}>
          <Zap size={10} /> {STATE_LABELS[gameState.state] || 'UNKNOWN'}
        </span>
        <span style={styles.episode}>
          EP {gameState.episode_number}
        </span>
      </div>

      {/* Score Display */}
      <div style={styles.scoreRow}>
        <div style={styles.teamBlock}>
          <span style={styles.teamLabel}>NUBOTS</span>
          <span style={{
            ...styles.score,
            color: '#22c55e',
            textShadow: goalFlash === 'a' ? '0 0 20px #22c55e' : 'none',
            transform: goalFlash === 'a' ? 'scale(1.3)' : 'scale(1)',
            transition: 'all 0.3s ease',
          }}>
            {gameState.score_team_a}
          </span>
        </div>

        <div style={styles.vs}>
          <Target size={14} color="#475569" />
        </div>

        <div style={styles.teamBlock}>
          <span style={styles.teamLabel}>RIVALS</span>
          <span style={{
            ...styles.score,
            color: '#ef4444',
            textShadow: goalFlash === 'b' ? '0 0 20px #ef4444' : 'none',
            transform: goalFlash === 'b' ? 'scale(1.3)' : 'scale(1)',
            transition: 'all 0.3s ease',
          }}>
            {gameState.score_team_b}
          </span>
        </div>
      </div>

      {/* Possession Bar */}
      <div style={styles.possessionSection}>
        <div style={styles.possRow}>
          <span style={{ fontSize: '0.52rem', fontWeight: 700, color: '#22c55e', letterSpacing: '0.08em' }}>POSS</span>
          <span style={{ fontSize: '0.52rem', fontWeight: 700, color: '#ef4444', letterSpacing: '0.08em' }}>POSS</span>
        </div>
        <div style={styles.possTrack}>
          <div style={{
            height: '100%',
            width: `${gameState.state === 1 ? Math.max(30, Math.min(70, 50 + (gameState.elapsed_time % 20 - 10) * 1.5)) : 50}%`,
            background: 'linear-gradient(90deg, #22c55e, #16a34a)',
            borderRadius: '2px 0 0 2px',
            transition: 'width 2s ease',
          }} />
          <div style={{
            height: '100%',
            flex: 1,
            background: 'linear-gradient(90deg, #dc2626, #ef4444)',
            borderRadius: '0 2px 2px 0',
          }} />
        </div>
      </div>

      {/* Match Stats Row */}
      <div style={styles.statsRow}>
        <div style={styles.statItem}>
          <span style={styles.statValue}>{gameState.state === 1 ? Math.floor(gameState.elapsed_time / 30) : 0}</span>
          <span style={styles.statLabel}>PASSES</span>
        </div>
        <div style={styles.statItem}>
          <span style={styles.statValue}>{gameState.state === 1 ? Math.floor(gameState.elapsed_time / 45) : 0}</span>
          <span style={styles.statLabel}>SHOTS</span>
        </div>
        <div style={styles.statItem}>
          <span style={styles.statValue}>EP {gameState.episode_number}</span>
          <span style={styles.statLabel}>EPISODE</span>
        </div>
      </div>

      {/* Timer Bar */}
      <div style={styles.timerSection}>
        <div style={styles.timerRow}>
          <Timer size={12} color="#64748b" />
          <span style={styles.timerText}>{mins}:{secs.toString().padStart(2, '0')}</span>
        </div>
        <div style={styles.progressTrack}>
          <div style={{
            ...styles.progressBar,
            width: `${Math.min(100, pct)}%`,
            background: pct > 80
              ? 'linear-gradient(90deg, #f59e0b, #ef4444)'
              : 'linear-gradient(90deg, #3b82f6, #8b5cf6)',
          }} />
        </div>
      </div>
    </div>
  );
}

const styles = {
  wrapper: {
    position: 'relative',
    padding: '12px 14px',
    overflow: 'hidden',
  },
  goalFlash: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    zIndex: 10,
    animation: 'pulse 0.5s ease-in-out 3',
    pointerEvents: 'none',
  },
  statusRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '10px',
  },
  badge: {
    fontSize: '0.6rem',
    fontWeight: 700,
    padding: '3px 8px',
    borderRadius: '20px',
    border: '1px solid',
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    letterSpacing: '0.05em',
  },
  episode: {
    fontSize: '0.6rem',
    color: '#64748b',
    fontWeight: 600,
  },
  scoreRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '16px',
    marginBottom: '10px',
  },
  teamBlock: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '2px',
    flex: 1,
  },
  teamLabel: {
    fontSize: '0.55rem',
    fontWeight: 700,
    letterSpacing: '0.12em',
    color: '#94a3b8',
    textTransform: 'uppercase',
  },
  score: {
    fontSize: '2.2rem',
    fontWeight: 900,
    fontFamily: "'Inter', monospace",
    lineHeight: 1,
  },
  vs: {
    opacity: 0.4,
  },
  timerSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  timerRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    justifyContent: 'center',
  },
  timerText: {
    fontSize: '0.75rem',
    fontWeight: 700,
    fontFamily: 'monospace',
    color: '#cbd5e1',
  },
  progressTrack: {
    width: '100%',
    height: '3px',
    background: 'rgba(255,255,255,0.06)',
    borderRadius: '2px',
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: '2px',
    transition: 'width 1s linear',
  },
  possessionSection: {
    marginBottom: '8px',
  },
  possRow: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: '3px',
  },
  possTrack: {
    width: '100%',
    height: '4px',
    display: 'flex',
    borderRadius: '2px',
    overflow: 'hidden',
    background: 'rgba(255,255,255,0.04)',
  },
  statsRow: {
    display: 'flex',
    justifyContent: 'space-around',
    marginBottom: '8px',
    padding: '4px 0',
    borderTop: '1px solid rgba(255,255,255,0.04)',
    borderBottom: '1px solid rgba(255,255,255,0.04)',
  },
  statItem: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '1px',
  },
  statValue: {
    fontSize: '0.72rem',
    fontWeight: 800,
    color: '#cbd5e1',
    fontFamily: "'JetBrains Mono', monospace",
  },
  statLabel: {
    fontSize: '0.48rem',
    fontWeight: 600,
    color: '#475569',
    letterSpacing: '0.1em',
  },
};
