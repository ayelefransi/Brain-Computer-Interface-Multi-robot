import React, { useRef, useEffect } from 'react';

const FieldDisplay = ({ robotPos }) => {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const timeRef = useRef(0);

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
      
      // Dark background with subtle grid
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

      // Subtle grid pattern
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
      ctx.lineWidth = 0.5;
      for (let x = padding; x <= padding + fw; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, padding);
        ctx.lineTo(x, padding + fh);
        ctx.stroke();
      }
      for (let y = padding; y <= padding + fh; y += 40) {
        ctx.beginPath();
        ctx.moveTo(padding, y);
        ctx.lineTo(padding + fw, y);
        ctx.stroke();
      }
      
      // Field lines with glow
      ctx.shadowColor = 'rgba(255, 255, 255, 0.3)';
      ctx.shadowBlur = 4;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1.5;
      
      // Outer boundary
      ctx.beginPath();
      ctx.roundRect(padding, padding, fw, fh, 8);
      ctx.stroke();
      
      // Center line
      ctx.beginPath();
      ctx.moveTo(width / 2, padding);
      ctx.lineTo(width / 2, padding + fh);
      ctx.stroke();
      
      // Center circle
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, 55, 0, Math.PI * 2);
      ctx.stroke();
      
      // Center dot
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, 4, 0, Math.PI * 2);
      ctx.fill();

      // Penalty areas
      const penW = 120;
      const penH = 200;
      ctx.strokeRect(padding, height / 2 - penH / 2, penW, penH);
      ctx.strokeRect(padding + fw - penW, height / 2 - penH / 2, penW, penH);

      // Goal areas
      const goalW = 40;
      const goalH = 100;
      ctx.strokeRect(padding, height / 2 - goalH / 2, goalW, goalH);
      ctx.strokeRect(padding + fw - goalW, height / 2 - goalH / 2, goalW, goalH);
      
      ctx.shadowBlur = 0;

      // Map ROS coords to canvas
      const mapX = (x) => padding + ((x + 900) / 1800) * fw;
      const mapY = (y) => padding + ((-y + 600) / 1200) * fh;

      // Draw robots with glowing halos
      if (robotPos) {
        robotPos.forEach((pos, index) => {
          if (pos) {
            const rx = mapX(pos.x);
            const ry = mapY(pos.y);
            
            // Pulsing halo
            const pulseSize = 22 + Math.sin(t * 2 + index) * 3;
            const haloGrad = ctx.createRadialGradient(rx, ry, 0, rx, ry, pulseSize + 8);
            haloGrad.addColorStop(0, 'rgba(99, 102, 241, 0.2)');
            haloGrad.addColorStop(0.6, 'rgba(99, 102, 241, 0.06)');
            haloGrad.addColorStop(1, 'transparent');
            ctx.fillStyle = haloGrad;
            ctx.beginPath();
            ctx.arc(rx, ry, pulseSize + 8, 0, Math.PI * 2);
            ctx.fill();

            // Robot body
            const bodyGrad = ctx.createRadialGradient(rx - 3, ry - 3, 0, rx, ry, 14);
            bodyGrad.addColorStop(0, '#818cf8');
            bodyGrad.addColorStop(0.7, '#6366f1');
            bodyGrad.addColorStop(1, '#4f46e5');
            ctx.fillStyle = bodyGrad;
            ctx.shadowColor = '#6366f1';
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(rx, ry, 13, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;

            // Border ring
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(rx, ry, 13, 0, Math.PI * 2);
            ctx.stroke();
            
            // Robot number
            ctx.fillStyle = '#ffffff';
            ctx.font = "bold 11px 'JetBrains Mono', monospace";
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText((index + 1).toString(), rx, ry + 0.5);
          }
        });
      }

      // Title overlay
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.font = "700 10px 'Inter', sans-serif";
      ctx.textAlign = 'left';
      ctx.fillText('LIVE TACTICAL RADAR', padding + 8, padding + 16);
      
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

export default FieldDisplay;
