import React, { useRef, useEffect } from 'react';

const FieldDisplay = ({ robotPos }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    // Setup dimensions
    const width = canvas.width;
    const height = canvas.height;
    
    // Clear
    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(0, 0, width, height);
    
    // Draw Field
    ctx.fillStyle = '#27ae60';
    const padding = 20;
    ctx.fillRect(padding, padding, width - padding*2, height - padding*2);
    
    // Draw lines
    ctx.strokeStyle = '#ecf0f1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.strokeRect(padding, padding, width - padding*2, height - padding*2);
    ctx.moveTo(width / 2, padding);
    ctx.lineTo(width / 2, height - padding);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, 50, 0, Math.PI * 2);
    ctx.stroke();

    // Map ROS coords to canvas coords (-900 to 900 X, -600 to 600 Y)
    const mapX = (x) => padding + ((x + 900) / 1800) * (width - padding*2);
    const mapY = (y) => padding + ((-y + 600) / 1200) * (height - padding*2);

    // Draw robots
    if (robotPos) {
      robotPos.forEach((pos, index) => {
        if (pos) {
          ctx.fillStyle = '#3498db'; // Cyan
          ctx.beginPath();
          ctx.arc(mapX(pos.x), mapY(pos.y), 15, 0, Math.PI * 2);
          ctx.fill();
          
          ctx.fillStyle = '#ffffff';
          ctx.font = '12px Arial';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText((index + 1).toString(), mapX(pos.x), mapY(pos.y));
        }
      });
    }
  }, [robotPos]);

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <canvas 
        ref={canvasRef} 
        width={800} 
        height={600} 
        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
      />
    </div>
  );
};

export default FieldDisplay;
