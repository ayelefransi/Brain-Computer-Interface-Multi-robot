import React, { useRef, useEffect, useState } from 'react';

const ROSLIB = window.ROSLIB;

/**
 * FieldDisplay — Real-time tactical radar showing ALL entities:
 *   - ManUtd (nubot1-5) in blue/indigo
 *   - Arsenal (rival1-4) in red
 *   - Football (ball) in gold
 *
 * Subscribes to /gazebo/model_states for ALL positions (meters → cm conversion)
 */
const FieldDisplay = ({ robotPos, rosRef, connected }) => {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const timeRef = useRef(0);
  const entitiesRef = useRef({ nubots: {}, rivals: {}, ball: null });

  // Subscribe to gazebo model_states for rival + ball positions
  useEffect(() => {
    if (!connected || !rosRef?.current) return;

    const topic = new ROSLIB.Topic({
      ros: rosRef.current,
      name: '/gazebo/model_states',
      messageType: 'gazebo_msgs/ModelStates',
      throttle_rate: 100,  // 10Hz to avoid flooding
    });

    const handler = (msg) => {
      const entities = { nubots: {}, rivals: {}, ball: null };
      for (let i = 0; i < msg.name.length; i++) {
        const name = msg.name[i];
        // Gazebo positions are in meters → convert to cm
        const x = msg.pose[i].position.x * 100;
        const y = msg.pose[i].position.y * 100;

        if (name.startsWith('nubot')) {
          const id = parseInt(name.replace('nubot', ''));
          entities.nubots[id] = { x, y };
        } else if (name.startsWith('rival')) {
          const id = parseInt(name.replace('rival', ''));
          entities.rivals[id] = { x, y };
        } else if (name === 'football') {
          entities.ball = { x, y };
        }
      }
      entitiesRef.current = entities;
    };

    topic.subscribe(handler);
    return () => topic.unsubscribe(handler);
  }, [connected, rosRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const draw = () => {
      timeRef.current += 0.02;
      const t = timeRef.current;
      const width = canvas.width;
      const height = canvas.height;
      const padding = 30;
      const fw = width - padding * 2;
      const fh = height - padding * 2;

      // Dark background
      ctx.fillStyle = '#0a0a1a';
      ctx.fillRect(0, 0, width, height);

      // Field gradient
      const fieldGrad = ctx.createLinearGradient(padding, padding, padding, padding + fh);
      fieldGrad.addColorStop(0, '#0d2818');
      fieldGrad.addColorStop(0.5, '#0f3020');
      fieldGrad.addColorStop(1, '#0d2818');
      ctx.fillStyle = fieldGrad;
      ctx.beginPath();
      ctx.roundRect(padding, padding, fw, fh, 8);
      ctx.fill();

      // Subtle grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
      ctx.lineWidth = 0.5;
      for (let x = padding; x <= padding + fw; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, padding); ctx.lineTo(x, padding + fh); ctx.stroke();
      }
      for (let y = padding; y <= padding + fh; y += 40) {
        ctx.beginPath(); ctx.moveTo(padding, y); ctx.lineTo(padding + fw, y); ctx.stroke();
      }

      // Field lines
      ctx.shadowColor = 'rgba(255, 255, 255, 0.3)';
      ctx.shadowBlur = 4;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1.5;

      // Outer boundary
      ctx.beginPath(); ctx.roundRect(padding, padding, fw, fh, 8); ctx.stroke();

      // Center line
      ctx.beginPath(); ctx.moveTo(width / 2, padding); ctx.lineTo(width / 2, padding + fh); ctx.stroke();

      // Center circle
      ctx.beginPath(); ctx.arc(width / 2, height / 2, 55, 0, Math.PI * 2); ctx.stroke();

      // Center dot
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.beginPath(); ctx.arc(width / 2, height / 2, 4, 0, Math.PI * 2); ctx.fill();

      // Penalty areas
      const penW = 120, penH = 200;
      ctx.strokeRect(padding, height / 2 - penH / 2, penW, penH);
      ctx.strokeRect(padding + fw - penW, height / 2 - penH / 2, penW, penH);

      // Goal areas
      const goalW = 40, goalH = 100;
      ctx.strokeRect(padding, height / 2 - goalH / 2, goalW, goalH);
      ctx.strokeRect(padding + fw - goalW, height / 2 - goalH / 2, goalW, goalH);

      ctx.shadowBlur = 0;

      // Map ROS coords (cm) to canvas
      const mapX = (x) => padding + ((x + 900) / 1800) * fw;
      const mapY = (y) => padding + ((-y + 600) / 1200) * fh;

      const entities = entitiesRef.current;

      // ── Draw ManUtd (nubots) — blue/indigo ──────────────
      const nutbotColors = { main: '#6366f1', glow: 'rgba(99, 102, 241, 0.2)', shadow: '#6366f1' };
      Object.entries(entities.nubots).forEach(([id, pos]) => {
        drawRobot(ctx, mapX(pos.x), mapY(pos.y), parseInt(id), t, nutbotColors, false);
      });

      // Fallback: use robotPos prop if no gazebo data yet
      if (Object.keys(entities.nubots).length === 0 && robotPos) {
        robotPos.forEach((pos, index) => {
          if (pos) drawRobot(ctx, mapX(pos.x), mapY(pos.y), index + 1, t, nutbotColors, false);
        });
      }

      // ── Draw Arsenal (rivals) — red ─────────────────────
      const rivalColors = { main: '#ef4444', glow: 'rgba(239, 68, 68, 0.2)', shadow: '#ef4444' };
      Object.entries(entities.rivals).forEach(([id, pos]) => {
        drawRobot(ctx, mapX(pos.x), mapY(pos.y), parseInt(id), t, rivalColors, true);
      });

      // ── Draw Ball — gold ────────────────────────────────
      if (entities.ball) {
        const bx = mapX(entities.ball.x);
        const by = mapY(entities.ball.y);

        // Ball glow
        const ballGlow = ctx.createRadialGradient(bx, by, 0, bx, by, 18);
        ballGlow.addColorStop(0, 'rgba(255, 215, 0, 0.4)');
        ballGlow.addColorStop(0.5, 'rgba(255, 215, 0, 0.1)');
        ballGlow.addColorStop(1, 'transparent');
        ctx.fillStyle = ballGlow;
        ctx.beginPath(); ctx.arc(bx, by, 18, 0, Math.PI * 2); ctx.fill();

        // Ball body
        ctx.fillStyle = '#FFD700';
        ctx.shadowColor = '#FFD700';
        ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.arc(bx, by, 6, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;

        // Ball border
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(bx, by, 6, 0, Math.PI * 2); ctx.stroke();
      }

      // ── Pass lanes between nubots ───────────────────────
      const validNubots = Object.values(entities.nubots).map(p => ({ x: mapX(p.x), y: mapY(p.y) }));
      if (validNubots.length >= 2) {
        ctx.save();
        ctx.setLineDash([6, 4]);
        for (let i = 0; i < validNubots.length; i++) {
          for (let j = i + 1; j < validNubots.length; j++) {
            const a = validNubots[i], b = validNubots[j];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            if (dist < 300 && dist > 40) {
              ctx.strokeStyle = `rgba(147, 197, 253, ${Math.max(0.04, 0.18 - dist * 0.0005)})`;
              ctx.lineWidth = 1;
              ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
            }
          }
        }
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Title overlay
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.font = "700 10px 'Inter', sans-serif";
      ctx.textAlign = 'left';
      ctx.fillText('LIVE TACTICAL RADAR', padding + 8, padding + 16);

      // Legend
      ctx.font = "600 9px 'Inter', sans-serif";
      ctx.textAlign = 'right';
      // ManUtd dot
      ctx.fillStyle = '#6366f1';
      ctx.beginPath(); ctx.arc(padding + fw - 120, padding + 14, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillText('Man Utd', padding + fw - 80, padding + 17);
      // Arsenal dot
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(padding + fw - 52, padding + 14, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillText('Arsenal', padding + fw - 12, padding + 17);

      animRef.current = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(animRef.current);
  }, [robotPos]);

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <canvas
        ref={canvasRef}
        width={800}
        height={500}
        style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '8px' }}
      />
    </div>
  );
};

function drawRobot(ctx, rx, ry, id, t, colors, isRival) {
  // Pulsing halo
  const pulseSize = 20 + Math.sin(t * 2 + id * 1.5) * 3;
  const haloGrad = ctx.createRadialGradient(rx, ry, 0, rx, ry, pulseSize + 8);
  haloGrad.addColorStop(0, colors.glow);
  haloGrad.addColorStop(0.6, colors.glow.replace('0.2', '0.05'));
  haloGrad.addColorStop(1, 'transparent');
  ctx.fillStyle = haloGrad;
  ctx.beginPath(); ctx.arc(rx, ry, pulseSize + 8, 0, Math.PI * 2); ctx.fill();

  // Robot body
  ctx.fillStyle = colors.main;
  ctx.shadowColor = colors.shadow;
  ctx.shadowBlur = 12;

  if (isRival) {
    // Diamond shape for rivals
    ctx.beginPath();
    ctx.moveTo(rx, ry - 13);
    ctx.lineTo(rx + 11, ry);
    ctx.lineTo(rx, ry + 13);
    ctx.lineTo(rx - 11, ry);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else {
    // Circle for nubots
    ctx.beginPath(); ctx.arc(rx, ry, 13, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(rx, ry, 13, 0, Math.PI * 2); ctx.stroke();
  }

  // Robot number
  ctx.fillStyle = '#ffffff';
  ctx.font = "bold 10px 'JetBrains Mono', monospace";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(id.toString(), rx, ry + 0.5);
}

export default FieldDisplay;
