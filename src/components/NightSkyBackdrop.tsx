import { useEffect, useRef } from 'react';

interface AmbientStar {
  x: number;
  y: number;
  radius: number;
  baseAlpha: number;
  amplitude: number;
  speed: number;
  phase: number;
  color: string;
}

interface NightSkyBackdropProps {
  /** When true, stars are rendered once statically with zero twinkling loop. */
  motionPaused: boolean;
  /** Slightly denser starfield on Mode 1 so the sky feels lush even without real-sky canvas. */
  density?: 'soft' | 'lush';
}

const PALETTE = ['#fff7e8', '#f5e6cc', '#e8eefc', '#f7dcc8', '#ffffff'];

function createAmbientStars(count: number): AmbientStar[] {
  // Deterministic Mulberry32 PRNG so the backdrop stays calm across reloads.
  let seed = 0x5c2e91;
  const rand = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return Array.from({ length: count }, () => {
    const brightness = rand();
    return {
      x: rand(),
      y: rand(),
      radius: 0.45 + Math.pow(brightness, 2.4) * 1.45,
      baseAlpha: 0.16 + Math.pow(brightness, 1.8) * 0.56,
      amplitude: 0.08 + rand() * 0.2,
      // Slow, gentle twinkle well below WCAG 2.3.1 flash thresholds.
      speed: 0.35 + rand() * 0.65,
      phase: rand() * Math.PI * 2,
      color: PALETTE[Math.floor(rand() * PALETTE.length)],
    };
  });
}

export function NightSkyBackdrop({ motionPaused, density = 'lush' }: NightSkyBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const starCount = density === 'lush' ? 140 : 95;
    const stars = createAmbientStars(starCount);
    let width = 0;
    let height = 0;
    let rafId: number | null = null;
    let disposed = false;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (timeSec: number) => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < stars.length; i += 1) {
        const s = stars[i];
        const twinkle = motionPaused ? 0 : Math.sin(timeSec * s.speed + s.phase) * s.amplitude;
        const alpha = Math.max(0.05, Math.min(0.9, s.baseAlpha + twinkle));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    resize();
    drawFrame(0);

    const startLoop = () => {
      if (motionPaused || disposed || document.hidden || rafId !== null) return;
      const tick = (nowMs: number) => {
        if (disposed || document.hidden) {
          rafId = null;
          return;
        }
        drawFrame(nowMs / 1000);
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const handleResize = () => {
      resize();
      drawFrame(performance.now() / 1000);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    startLoop();
    window.addEventListener('resize', handleResize);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      disposed = true;
      stopLoop();
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [motionPaused, density]);

  return (
    <div
      className="sky-surface pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="block h-full w-full opacity-95" />
      {/* Subtle warm radial vignette around viewport edges */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, transparent 38%, rgba(7, 10, 20, 0.42) 100%)',
        }}
      />
    </div>
  );
}
