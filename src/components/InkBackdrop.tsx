import { useEffect, useRef } from 'react';

interface Star {
  x: number;
  y: number;
  r: number;
  alpha: number;
  vx: number;
  vy: number;
  twinkle: number;
}

export function InkBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let t = 0;

    const stars: Star[] = Array.from({ length: 42 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height * 0.72,
      r: 0.7 + Math.random() * 1.4,
      alpha: 0.12 + Math.random() * 0.35,
      vx: (Math.random() - 0.5) * 0.12,
      vy: (Math.random() - 0.5) * 0.06,
      twinkle: Math.random() * Math.PI * 2,
    }));

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
    };
    resize();
    window.addEventListener('resize', resize);

    const drawMountainLayer = (
      baseY: number,
      amplitude: number,
      freq: number,
      phase: number,
      color: string
    ) => {
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width + 20; x += 20) {
        const y =
          baseY +
          Math.sin(x * freq + phase) * amplitude +
          Math.cos(x * freq * 0.45 - phase * 0.7) * (amplitude * 0.55);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };

    const render = () => {
      t += 0.0022;
      ctx.clearRect(0, 0, width, height);

      // Soft warm moon halo
      const moonGrad = ctx.createRadialGradient(
        width * 0.8,
        height * 0.16,
        10,
        width * 0.8,
        height * 0.16,
        Math.min(width, height) * 0.32
      );
      moonGrad.addColorStop(0, 'rgba(224, 198, 142, 0.14)');
      moonGrad.addColorStop(0.5, 'rgba(203, 168, 104, 0.04)');
      moonGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = moonGrad;
      ctx.fillRect(0, 0, width, height);

      // Drifting golden stardust
      for (const s of stars) {
        s.x += s.vx;
        s.y += s.vy;
        if (s.x < 0) s.x = width;
        if (s.x > width) s.x = 0;
        if (s.y < 0) s.y = height * 0.72;
        if (s.y > height * 0.72) s.y = 0;
        const pulse = 0.65 + 0.35 * Math.sin(t * 9 + s.twinkle);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(218, 189, 132, ${(s.alpha * pulse).toFixed(3)})`;
        ctx.fill();
      }

      // Layered ink-wash distant mountains
      drawMountainLayer(height * 0.72, 42, 0.0032, t * 0.8, 'rgba(24, 32, 42, 0.42)');
      drawMountainLayer(height * 0.8, 36, 0.0044, 1.4 - t * 0.6, 'rgba(18, 24, 33, 0.62)');
      drawMountainLayer(height * 0.89, 24, 0.0058, 2.8 + t * 0.4, 'rgba(12, 16, 22, 0.82)');

      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);
    return () => {
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(animId);
    };
  }, []);

  return <canvas ref={canvasRef} className="ink-backdrop" aria-hidden="true" />;
}
