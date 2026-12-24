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
  hasHalo: boolean;
  hasFlare: boolean;
}

interface DustCluster {
  x: number;
  y: number;
  rx: number;
  ry: number;
  alpha: number;
  tint: string;
}

interface NightSkyBackdropProps {
  /** When true, stars are rendered once statically with zero twinkling loop. */
  motionPaused: boolean;
  /** Slightly denser starfield on Mode 1 so the sky feels lush even without real-sky canvas. */
  density?: 'soft' | 'lush';
}

const PALETTE = ['#fff7e8', '#f5e4c3', '#dde7ff', '#f7d8c2', '#ffffff', '#e8dcff'];

function makeRng(seedStart: number) {
  let seed = seedStart;
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createAmbientStars(count: number): AmbientStar[] {
  const rand = makeRng(0x5c2e91);

  return Array.from({ length: count }, (_, idx) => {
    const brightness = rand();
    // Place extra gentle hero stars along the outer left & right thirds so
    // wide desktop screens feel balanced rather than dark at the margins.
    const rawX = rand();
    const x =
      idx % 5 === 0
        ? rand() < 0.5
          ? 0.03 + rand() * 0.24
          : 0.73 + rand() * 0.24
        : rawX;
    const isBright = brightness > 0.92;
    const isHero = idx < 10 || brightness > 0.975;

    return {
      x,
      y: rand(),
      radius: isHero
        ? 1.55 + rand() * 0.85
        : isBright
          ? 1.1 + rand() * 0.55
          : 0.5 + Math.pow(brightness, 2.2) * 1.15,
      baseAlpha: isHero
        ? 0.72 + rand() * 0.18
        : isBright
          ? 0.52 + rand() * 0.24
          : 0.22 + Math.pow(brightness, 1.7) * 0.48,
      amplitude: isHero ? 0.11 + rand() * 0.09 : 0.07 + rand() * 0.18,
      // Slow, gentle twinkle well below WCAG 2.3.1 flash thresholds.
      speed: 0.28 + rand() * 0.58,
      phase: rand() * Math.PI * 2,
      color: PALETTE[Math.floor(rand() * PALETTE.length)],
      hasHalo: isBright || isHero,
      hasFlare: isHero && idx < 8,
    };
  });
}

function createDustClusters(): DustCluster[] {
  const rand = makeRng(0x31a8f7);
  const tints = ['130, 146, 206', '232, 194, 122', '186, 134, 146', '110, 128, 184'];
  // Spread softly along a subtle diagonal band across the viewport
  return Array.from({ length: 14 }, (_, i) => {
    const t = i / 13;
    const jitterX = (rand() - 0.5) * 0.26;
    const jitterY = (rand() - 0.5) * 0.24;
    return {
      x: Math.max(0.05, Math.min(0.95, 0.08 + t * 0.84 + jitterX)),
      y: Math.max(0.08, Math.min(0.92, 0.78 - t * 0.56 + jitterY)),
      rx: 0.1 + rand() * 0.12,
      ry: 0.08 + rand() * 0.1,
      alpha: 0.028 + rand() * 0.028,
      tint: tints[Math.floor(rand() * tints.length)],
    };
  });
}

const DUST_CLUSTERS = createDustClusters();

function drawFourPointFlare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  arm: number,
  color: string,
  alpha: number
) {
  ctx.save();
  ctx.globalAlpha = alpha * 0.52;
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(x - arm, y);
  ctx.lineTo(x + arm, y);
  ctx.moveTo(x, y - arm);
  ctx.lineTo(x, y + arm);
  ctx.stroke();
  ctx.restore();
}

export function NightSkyBackdrop({ motionPaused, density = 'lush' }: NightSkyBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let stars: AmbientStar[] = [];
    let dustCanvas: HTMLCanvasElement | null = null;
    let rafId: number | null = null;
    let disposed = false;

    const buildStaticDustLayer = () => {
      dustCanvas = document.createElement('canvas');
      dustCanvas.width = Math.max(1, Math.round(width));
      dustCanvas.height = Math.max(1, Math.round(height));
      const dctx = dustCanvas.getContext('2d');
      if (!dctx) return;

      for (const c of DUST_CLUSTERS) {
        const cx = c.x * width;
        const cy = c.y * height;
        const radius = Math.max(width * c.rx, height * c.ry);
        const grad = dctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        grad.addColorStop(0, `rgba(${c.tint}, ${c.alpha})`);
        grad.addColorStop(0.55, `rgba(${c.tint}, ${c.alpha * 0.35})`);
        grad.addColorStop(1, `rgba(${c.tint}, 0)`);
        dctx.fillStyle = grad;
        dctx.beginPath();
        dctx.arc(cx, cy, radius, 0, Math.PI * 2);
        dctx.fill();
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Scale ambient star count smoothly with viewport area so widescreen stays rich
      const areaFactor = Math.max(0.9, Math.min(1.65, (width * height) / (1280 * 800)));
      const baseCount = density === 'lush' ? 165 : 130;
      stars = createAmbientStars(Math.round(baseCount * areaFactor));
      buildStaticDustLayer();
    };

    const drawFrame = (timeSec: number) => {
      ctx.clearRect(0, 0, width, height);

      if (dustCanvas) {
        ctx.drawImage(dustCanvas, 0, 0, width, height);
      }

      for (let i = 0; i < stars.length; i += 1) {
        const s = stars[i];
        const sx = s.x * width;
        const sy = s.y * height;
        const twinkle = motionPaused ? 0 : Math.sin(timeSec * s.speed + s.phase) * s.amplitude;
        const alpha = Math.max(0.08, Math.min(0.95, s.baseAlpha + twinkle));

        if (s.hasHalo) {
          ctx.globalAlpha = alpha * 0.2;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(sx, sy, s.radius * 3.8, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(sx, sy, s.radius, 0, Math.PI * 2);
        ctx.fill();

        if (s.hasFlare) {
          drawFourPointFlare(ctx, sx, sy, s.radius * 4.4, s.color, alpha);
        }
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
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Whisper-fine celestial atlas arcs flanking wide desktop margins */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 hidden h-full w-full opacity-[0.14] lg:block"
      >
        <g fill="none" stroke="var(--accent-gold)" strokeWidth="0.65">
          {/* Outer left celestial meridian sweep */}
          <circle cx="-120" cy="450" r="460" strokeDasharray="3 9" opacity="0.55" />
          <circle cx="-120" cy="450" r="350" opacity="0.35" />
          {/* Outer right celestial meridian sweep */}
          <circle cx="1560" cy="450" r="460" strokeDasharray="3 9" opacity="0.55" />
          <circle cx="1560" cy="450" r="350" opacity="0.35" />
          {/* Faint equatorial horizon hairlines on left & right wings */}
          <line x1="28" y1="450" x2="180" y2="450" opacity="0.3" />
          <line x1="1260" y1="450" x2="1412" y2="450" opacity="0.3" />
        </g>
        <g fill="var(--accent-gold)" opacity="0.55">
          <circle cx="340" cy="450" r="1.8" />
          <circle cx="1100" cy="450" r="1.8" />
          <circle cx="195" cy="186" r="1.5" />
          <circle cx="1245" cy="714" r="1.5" />
        </g>
      </svg>

      {/* Delicate vignette framing without flattening edge stars */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 84% 78% at 50% 46%, transparent 48%, rgba(5, 8, 17, 0.34) 100%)',
        }}
      />
    </div>
  );
}
