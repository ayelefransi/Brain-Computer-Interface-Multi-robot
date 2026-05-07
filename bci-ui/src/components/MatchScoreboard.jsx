import { useEffect, useState, useRef } from 'react';

const ROSLIB = window.ROSLIB;

// Manchester United Shield SVG
const ManUtdLogo = () => (
  <svg viewBox="0 0 100 120" width="56" height="68">
    <defs>
      <linearGradient id="mutd" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#DA291C"/>
        <stop offset="100%" stopColor="#8B0000"/>
      </linearGradient>
    </defs>
    <path d="M50 5 L90 20 L90 70 Q90 100 50 115 Q10 100 10 70 L10 20 Z" fill="url(#mutd)" stroke="#FFD700" strokeWidth="2.5"/>
    <path d="M50 18 L78 28 L78 65 Q78 88 50 100 Q22 88 22 65 L22 28 Z" fill="#1a0000" stroke="#DA291C" strokeWidth="1"/>
    <text x="50" y="52" textAnchor="middle" fill="#FFD700" fontSize="12" fontWeight="900" fontFamily="serif">MAN</text>
    <text x="50" y="68" textAnchor="middle" fill="#FFD700" fontSize="12" fontWeight="900" fontFamily="serif">UTD</text>
    {/* Devil fork */}
    <path d="M35 80 L50 90 L65 80" stroke="#DA291C" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
    <circle cx="50" cy="38" r="6" fill="#DA291C"/>
    <path d="M38 30 L44 36 M56 36 L62 30" stroke="#DA291C" strokeWidth="2" strokeLinecap="round"/>
  </svg>
);

// Arsenal Cannon SVG
const ArsenalLogo = () => (
  <svg viewBox="0 0 100 120" width="56" height="68">
    <defs>
      <linearGradient id="ars" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#EF0107"/>
        <stop offset="100%" stopColor="#9C0004"/>
      </linearGradient>
    </defs>
    <path d="M50 5 L90 20 L90 70 Q90 100 50 115 Q10 100 10 70 L10 20 Z" fill="url(#ars)" stroke="#FFFFFF" strokeWidth="2.5"/>
    <path d="M50 18 L78 28 L78 65 Q78 88 50 100 Q22 88 22 65 L22 28 Z" fill="#0a0020" stroke="#EF0107" strokeWidth="1"/>
    <text x="50" y="48" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="900" fontFamily="serif">ARSENAL</text>
    {/* Cannon */}
    <rect x="28" y="62" width="44" height="8" rx="4" fill="#FFD700"/>
    <rect x="60" y="58" width="14" height="16" rx="3" fill="#FFD700"/>
    <circle cx="34" cy="76" r="5" fill="#FFD700" stroke="#0a0020" strokeWidth="1.5"/>
    <circle cx="58" cy="76" r="5" fill="#FFD700" stroke="#0a0020" strokeWidth="1.5"/>
  </svg>
);

export default function MatchScoreboard({ rosRef, connected }) {
  const [gameState, setGameState] = useState({
    state: 0, score_team_a: 0, score_team_b: 0,
    elapsed_time: 0, episode_time_limit: 180, episode_number: 0
  });
  const [goalFlash, setGoalFlash] = useState(null);
  const prevScore = useRef({ a: 0, b: 0 });

  useEffect(() => {
    if (!connected || !rosRef.current) return;
    const topic = new ROSLIB.Topic({
      ros: rosRef.current, name: '/game/state', messageType: 'nubot_common/GameState'
    });
    const handler = (msg) => {
      setGameState(msg);
      if (msg.score_team_a > prevScore.current.a) {
        setGoalFlash('home');
        setTimeout(() => setGoalFlash(null), 3000);
      } else if (msg.score_team_b > prevScore.current.b) {
        setGoalFlash('away');
        setTimeout(() => setGoalFlash(null), 3000);
      }
      prevScore.current = { a: msg.score_team_a, b: msg.score_team_b };
    };
    topic.subscribe(handler);
    return () => topic.unsubscribe(handler);
  }, [connected, rosRef]);

  const elapsed = gameState.elapsed_time || 0;
  const mins = Math.floor(elapsed / 60);
  const secs = Math.floor(elapsed % 60);
  const progress = gameState.episode_time_limit > 0 ? (elapsed / gameState.episode_time_limit) * 100 : 0;

  const stateLabel = ['WAITING', 'LIVE', 'HALFTIME', 'FINISHED', 'RESET'][gameState.state] || 'WAITING';
  const isLive = gameState.state === 1;

  return (
    <div style={styles.wrapper}>
      {/* Goal flash overlay */}
      {goalFlash && (
        <div style={{
          ...styles.goalFlash,
          background: goalFlash === 'home'
            ? 'linear-gradient(135deg, rgba(218,41,28,0.15), transparent)'
            : 'linear-gradient(135deg, transparent, rgba(239,1,7,0.15))'
        }}>
          <div style={styles.goalText}>⚽ GOAL!</div>
        </div>
      )}

      {/* Match header */}
      <div style={styles.matchHeader}>
        <div style={styles.leagueBadge}>
          <span style={styles.leagueText}>BCI PREMIER LEAGUE</span>
          <span style={styles.episodeBadge}>EP {gameState.episode_number || 1}</span>
        </div>
      </div>

      {/* Scoreboard */}
      <div style={styles.scoreContainer}>
        {/* Home Team */}
        <div style={{...styles.teamSide, ...styles.homeTeam}}>
          <ManUtdLogo />
          <div style={styles.teamInfo}>
            <div style={styles.teamName}>Manchester United</div>
            <div style={styles.teamTag}>HOME</div>
          </div>
        </div>

        {/* Score Center */}
        <div style={styles.scoreCenter}>
          <div style={styles.timer}>
            <span style={{
              ...styles.liveIndicator,
              background: isLive ? '#00ff88' : '#ff4444',
              boxShadow: isLive ? '0 0 12px #00ff88' : 'none'
            }}/>
            <span style={styles.statusText}>{stateLabel}</span>
          </div>
          <div style={styles.scoreDisplay}>
            <span style={{
              ...styles.scoreNum,
              ...(goalFlash === 'home' ? styles.scoreFlash : {})
            }}>{gameState.score_team_a}</span>
            <span style={styles.scoreSeparator}>:</span>
            <span style={{
              ...styles.scoreNum,
              ...(goalFlash === 'away' ? styles.scoreFlash : {})
            }}>{gameState.score_team_b}</span>
          </div>
          <div style={styles.matchTime}>
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </div>
          {/* Progress bar */}
          <div style={styles.progressTrack}>
            <div style={{...styles.progressFill, width: `${Math.min(progress, 100)}%`}}/>
          </div>
        </div>

        {/* Away Team */}
        <div style={{...styles.teamSide, ...styles.awayTeam}}>
          <div style={{...styles.teamInfo, textAlign: 'right'}}>
            <div style={styles.teamName}>Arsenal</div>
            <div style={styles.teamTag}>AWAY</div>
          </div>
          <ArsenalLogo />
        </div>
      </div>

      {/* Match Event Bar */}
      {gameState.last_event && gameState.last_event.length > 0 && (
        <div style={styles.eventBar}>
          <span style={styles.eventIcon}>📢</span>
          <span style={styles.eventText}>{gameState.last_event}</span>
        </div>
      )}
    </div>
  );
}

const styles = {
  wrapper: {
    position: 'relative',
    background: 'linear-gradient(135deg, #0d1117 0%, #161b22 50%, #0d1117 100%)',
    borderRadius: '16px',
    border: '1px solid rgba(255,255,255,0.08)',
    padding: '16px 24px',
    marginBottom: '12px',
    overflow: 'hidden',
  },
  goalFlash: {
    position: 'absolute',
    inset: 0,
    zIndex: 5,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    animation: 'pulse 0.5s ease-in-out infinite alternate',
    pointerEvents: 'none',
  },
  goalText: {
    fontSize: '2.5rem',
    fontWeight: 900,
    color: '#FFD700',
    textShadow: '0 0 30px rgba(255,215,0,0.8)',
    letterSpacing: '8px',
  },
  matchHeader: {
    textAlign: 'center',
    marginBottom: '10px',
  },
  leagueBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '10px',
    background: 'rgba(255,255,255,0.04)',
    padding: '4px 16px',
    borderRadius: '20px',
    border: '1px solid rgba(255,255,255,0.06)',
  },
  leagueText: {
    fontSize: '0.65rem',
    fontWeight: 700,
    letterSpacing: '3px',
    color: '#8b949e',
    fontFamily: "'Inter', sans-serif",
  },
  episodeBadge: {
    fontSize: '0.6rem',
    fontWeight: 700,
    color: '#FFD700',
    background: 'rgba(255,215,0,0.1)',
    padding: '2px 8px',
    borderRadius: '10px',
    border: '1px solid rgba(255,215,0,0.2)',
  },
  scoreContainer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '16px',
  },
  teamSide: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    flex: '1',
  },
  homeTeam: { justifyContent: 'flex-start' },
  awayTeam: { justifyContent: 'flex-end' },
  teamInfo: {},
  teamName: {
    fontSize: '1rem',
    fontWeight: 800,
    color: '#e6edf3',
    letterSpacing: '0.5px',
    fontFamily: "'Inter', sans-serif",
  },
  teamTag: {
    fontSize: '0.6rem',
    fontWeight: 600,
    color: '#8b949e',
    letterSpacing: '2px',
    marginTop: '2px',
  },
  scoreCenter: {
    flex: '0 0 auto',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    minWidth: '160px',
  },
  timer: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    marginBottom: '4px',
  },
  liveIndicator: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    display: 'inline-block',
  },
  statusText: {
    fontSize: '0.6rem',
    fontWeight: 700,
    color: '#8b949e',
    letterSpacing: '2px',
  },
  scoreDisplay: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  scoreNum: {
    fontSize: '3rem',
    fontWeight: 900,
    color: '#e6edf3',
    fontFamily: "'Inter', sans-serif",
    lineHeight: 1,
    transition: 'all 0.3s ease',
    minWidth: '48px',
    textAlign: 'center',
  },
  scoreFlash: {
    color: '#FFD700',
    textShadow: '0 0 20px rgba(255,215,0,0.6)',
    transform: 'scale(1.15)',
  },
  scoreSeparator: {
    fontSize: '2.5rem',
    fontWeight: 300,
    color: '#484f58',
    lineHeight: 1,
  },
  matchTime: {
    fontSize: '1.1rem',
    fontWeight: 700,
    color: '#58a6ff',
    fontFamily: "'JetBrains Mono', monospace",
    marginTop: '4px',
    letterSpacing: '2px',
  },
  progressTrack: {
    width: '120px',
    height: '3px',
    background: 'rgba(255,255,255,0.06)',
    borderRadius: '2px',
    marginTop: '8px',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    background: 'linear-gradient(90deg, #58a6ff, #FFD700)',
    borderRadius: '2px',
    transition: 'width 1s linear',
  },
  eventBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    marginTop: '10px',
    padding: '6px 16px',
    background: 'rgba(88,166,255,0.08)',
    borderRadius: '8px',
    border: '1px solid rgba(88,166,255,0.15)',
    animation: 'fadeIn 0.5s ease',
  },
  eventIcon: { fontSize: '0.9rem' },
  eventText: {
    fontSize: '0.72rem',
    fontWeight: 600,
    color: '#58a6ff',
    letterSpacing: '0.5px',
    fontFamily: "'Inter', sans-serif",
  },
};
