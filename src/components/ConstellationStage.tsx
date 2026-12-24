import { useEffect, useMemo, useRef } from 'react';
import {
  SKY_CENTER,
  SKY_HORIZON_RADIUS,
  type ComputedSkyChart,
} from '../lib/astronomy';
import type { MemoryItem, Point2D } from '../config/constellation.config';

interface ConstellationStageProps {
  mode: 'custom' | 'sky';
  memories: MemoryItem[];
  starPoints: Point2D[];
  /** Proper star names for Mode 2 tooltips / completion labels. */
  starNames?: string[];
  closeLoop: boolean;
  /** Number of stars already unlocked (0..memories.length). */
  unlockedCount: number;
  /** Index of the next star waiting to be tapped, or null when complete. */
  nextStarIndex: number | null;
  /** True once all memories have been connected and revealed. */
  isComplete: boolean;
  /** Real computed sky chart data for Mode 2. */
  skyChart?: ComputedSkyChart | null;
  /** True when user clicked Pause sky motion OR prefers-reduced-motion. */
  motionPaused: boolean;
  onStarTap: (index: number) => void;
}

/** Deterministic faint accent dust stars nested softly around custom Mode 1 shapes. */
function buildCustomFieldStars(): Array<{ x: number; y: number; r: number; o: number }> {
  let seed = 0x91e10d;
  const rand = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Array.from({ length: 42 }, () => ({
    x: 40 + rand() * 920,
    y: 40 + rand() * 920,
    r: 1.1 + rand() * 2.1,
    o: 0.14 + rand() * 0.34,
  }));
}

export function ConstellationStage({
  mode,
  memories,
  starPoints,
  starNames,
  closeLoop,
  unlockedCount,
  nextStarIndex,
  isComplete,
  skyChart,
  motionPaused,
  onStarTap,
}: ConstellationStageProps) {
  const skyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const customFieldStars = useMemo(() => buildCustomFieldStars(), []);

  // Draw the ~4,000–5,000 real catalog stars + faint constellation lines + Moon/planets
  // on a crisp HiDPI <canvas> inside the circular dome so mobile scrolling stays buttery.
  useEffect(() => {
    if (mode !== 'sky' || !skyChart) return;
    const canvas = skyCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderDome = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);

      const scale = rect.width / 1000;
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      ctx.clearRect(0, 0, 1000, 1000);

      // Clip strictly to the circular horizon dome.
      ctx.save();
      ctx.beginPath();
      ctx.arc(SKY_CENTER, SKY_CENTER, SKY_HORIZON_RADIUS, 0, Math.PI * 2);
      ctx.clip();

      // Faint horizon atmospheric haze ring inside the dome.
      const horizonGrad = ctx.createRadialGradient(
        SKY_CENTER,
        SKY_CENTER,
        SKY_HORIZON_RADIUS * 0.62,
        SKY_CENTER,
        SKY_CENTER,
        SKY_HORIZON_RADIUS
      );
      horizonGrad.addColorStop(0, 'rgba(232, 194, 122, 0)');
      horizonGrad.addColorStop(1, 'rgba(130, 102, 108, 0.16)');
      ctx.fillStyle = horizonGrad;
      ctx.fillRect(0, 0, 1000, 1000);

      // Faint real constellation reference stick figures.
      if (skyChart.constellationSegments.length > 0) {
        ctx.strokeStyle = 'rgba(220, 206, 180, 0.16)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        for (const seg of skyChart.constellationSegments) {
          for (let i = 0; i < seg.points.length; i += 1) {
            const pt = seg.points[i];
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          }
        }
        ctx.stroke();
      }

      // Catalog stars above the horizon.
      for (let i = 0; i < skyChart.stars.length; i += 1) {
        const star = skyChart.stars[i];
        const alpha = Math.max(0.18, Math.min(0.95, 1.0 - (star.mag + 1.4) / 8.8));
        ctx.fillStyle = star.color;

        if (star.mag < 1.8) {
          ctx.globalAlpha = alpha * 0.22;
          ctx.beginPath();
          ctx.arc(star.x, star.y, star.radius * 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Moon (with approximate crescent/gibbous shading) & bright planets.
      for (const body of skyChart.bodies) {
        ctx.globalAlpha = 1;
        if (body.isMoon) {
          const r = 8.2;
          // Soft lunar halo
          const halo = ctx.createRadialGradient(body.x, body.y, r * 0.6, body.x, body.y, r * 3.1);
          halo.addColorStop(0, 'rgba(248, 238, 216, 0.34)');
          halo.addColorStop(1, 'rgba(248, 238, 216, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(body.x, body.y, r * 3.1, 0, Math.PI * 2);
          ctx.fill();

          // Dark limb base
          ctx.fillStyle = 'rgba(24, 30, 50, 0.9)';
          ctx.beginPath();
          ctx.arc(body.x, body.y, r, 0, Math.PI * 2);
          ctx.fill();

          // Illuminated fraction circle indicator
          const illum = body.illuminationFraction ?? 0.5;
          const waxing = (body.phaseDeg ?? 0) < 180;
          ctx.fillStyle = '#f8eed8';
          ctx.beginPath();
          ctx.arc(body.x, body.y, r, waxing ? -Math.PI / 2 : Math.PI / 2, waxing ? Math.PI / 2 : -Math.PI / 2);
          const rx = Math.abs(Math.cos((body.phaseDeg ?? 90) * (Math.PI / 180))) * r;
          ctx.ellipse(
            body.x,
            body.y,
            Math.max(0.5, rx),
            r,
            0,
            waxing ? Math.PI / 2 : -Math.PI / 2,
            waxing ? -Math.PI / 2 : Math.PI / 2,
            illum > 0.5
          );
          ctx.closePath();
          ctx.fill();

          ctx.font = '500 18px "DM Sans", system-ui, sans-serif';
          ctx.fillStyle = 'rgba(247, 240, 227, 0.62)';
          ctx.textAlign = 'center';
          ctx.fillText('Moon', body.x, body.y + r + 18);
        } else {
          ctx.fillStyle = body.color;
          ctx.globalAlpha = 0.25;
          ctx.beginPath();
          ctx.arc(body.x, body.y, 7.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = 0.92;
          ctx.beginPath();
          ctx.arc(body.x, body.y, 3.3, 0, Math.PI * 2);
          ctx.fill();

          ctx.font = '400 15px "DM Sans", system-ui, sans-serif';
          ctx.fillStyle = 'rgba(232, 194, 122, 0.62)';
          ctx.textAlign = 'center';
          ctx.fillText(body.name, body.x, body.y + 18);
        }
      }

      ctx.restore();
    };

    renderDome();
    const ro = new ResizeObserver(renderDome);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [mode, skyChart]);

  // Build ordered constellation segments from starPoints.
  const segments = useMemo(() => {
    const list: Array<{
      key: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      length: number;
      isVisible: boolean;
      isClosing?: boolean;
    }> = [];

    for (let i = 1; i < starPoints.length; i += 1) {
      const a = starPoints[i - 1];
      const b = starPoints[i];
      list.push({
        key: `seg-${i - 1}-${i}`,
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        length: Math.hypot(b.x - a.x, b.y - a.y),
        isVisible: unlockedCount > i,
      });
    }

    if (closeLoop && starPoints.length >= 3) {
      const last = starPoints[starPoints.length - 1];
      const first = starPoints[0];
      list.push({
        key: 'seg-close',
        x1: last.x,
        y1: last.y,
        x2: first.x,
        y2: first.y,
        length: Math.hypot(first.x - last.x, first.y - last.y),
        isVisible: isComplete,
        isClosing: true,
      });
    }

    return list;
  }, [starPoints, closeLoop, unlockedCount, isComplete]);

  // Subtle horizon degree tick marks for the real-sky astronomical chart.
  const rimTicks = useMemo(() => {
    if (mode !== 'sky') return [];
    const ticks: Array<{ x1: number; y1: number; x2: number; y2: number; major: boolean }> = [];
    for (let deg = 0; deg < 360; deg += 15) {
      const rad = (deg * Math.PI) / 180;
      const major = deg % 90 === 0;
      const rInner = SKY_HORIZON_RADIUS;
      const rOuter = SKY_HORIZON_RADIUS + (major ? 14 : 7);
      ticks.push({
        x1: SKY_CENTER + Math.sin(rad) * rInner,
        y1: SKY_CENTER - Math.cos(rad) * rInner,
        x2: SKY_CENTER + Math.sin(rad) * rOuter,
        y2: SKY_CENTER - Math.cos(rad) * rOuter,
        major,
      });
    }
    return ticks;
  }, [mode]);

  return (
    <div
      className={`relative mx-auto w-full max-w-[min(92vw,31rem)] sm:max-w-[min(60dvh,32.5rem)] ${
        motionPaused ? 'motion-paused' : ''
      }`}
    >
      {/* Square stage ensures balanced framing and >= 44px touch clearance down to 360px wide */}
      <div
        className={`relative aspect-square w-full ${
          mode === 'sky' ? 'rounded-full' : ''
        }`}
      >
        {/* Mode 2 circular dome backdrop + high-DPI real star canvas */}
        {mode === 'sky' && (
          <>
            <div
              className="sky-dome-backdrop pointer-events-none absolute rounded-full"
              style={{
                left: `${((SKY_CENTER - SKY_HORIZON_RADIUS) / 1000) * 100}%`,
                top: `${((SKY_CENTER - SKY_HORIZON_RADIUS) / 1000) * 100}%`,
                width: `${((SKY_HORIZON_RADIUS * 2) / 1000) * 100}%`,
                height: `${((SKY_HORIZON_RADIUS * 2) / 1000) * 100}%`,
              }}
              aria-hidden="true"
            />
            <canvas
              ref={skyCanvasRef}
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            />
          </>
        )}

        {/* Shared SVG layer: decorative frame, ambient custom dots, constellation lines */}
        <svg
          viewBox="0 0 1000 1000"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <filter id="constellation-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="5.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {mode === 'custom' && (
            <g>
              {customFieldStars.map((s, idx) => (
                <circle
                  key={idx}
                  cx={s.x}
                  cy={s.y}
                  r={s.r}
                  fill="var(--star-core)"
                  opacity={s.o}
                />
              ))}
              {/* Very delicate preview silhouette guide once started or whisper-soft dots */}
              {!isComplete &&
                starPoints.length > 1 &&
                segments.map((seg) => (
                  <line
                    key={`guide-${seg.key}`}
                    x1={seg.x1}
                    y1={seg.y1}
                    x2={seg.x2}
                    y2={seg.y2}
                    stroke="rgba(232, 194, 122, 0.08)"
                    strokeWidth="1.2"
                    strokeDasharray="4 10"
                  />
                ))}
            </g>
          )}

          {mode === 'sky' && (
            <g>
              <circle
                cx={SKY_CENTER}
                cy={SKY_CENTER}
                r={SKY_HORIZON_RADIUS}
                fill="none"
                stroke="rgba(232, 194, 122, 0.34)"
                strokeWidth="1.5"
              />
              <circle
                cx={SKY_CENTER}
                cy={SKY_CENTER}
                r={SKY_HORIZON_RADIUS + 18}
                fill="none"
                stroke="rgba(232, 194, 122, 0.1)"
                strokeWidth="1"
              />
              {rimTicks.map((tick, idx) => (
                <line
                  key={idx}
                  x1={tick.x1}
                  y1={tick.y1}
                  x2={tick.x2}
                  y2={tick.y2}
                  stroke={tick.major ? 'rgba(232, 194, 122, 0.55)' : 'rgba(232, 194, 122, 0.26)'}
                  strokeWidth={tick.major ? 1.8 : 1.1}
                />
              ))}
              {/* Looking UP at the sky dome: North top, East left, West right, South bottom */}
              <text
                x={SKY_CENTER}
                y={SKY_CENTER - SKY_HORIZON_RADIUS - 30}
                textAnchor="middle"
                fill="rgba(232, 194, 122, 0.85)"
                fontSize="24"
                letterSpacing="4"
                style={{ fontFamily: 'var(--font-body)' }}
              >
                N
              </text>
              <text
                x={SKY_CENTER}
                y={SKY_CENTER + SKY_HORIZON_RADIUS + 46}
                textAnchor="middle"
                fill="rgba(191, 178, 157, 0.72)"
                fontSize="22"
                letterSpacing="4"
                style={{ fontFamily: 'var(--font-body)' }}
              >
                S
              </text>
              <text
                x={SKY_CENTER - SKY_HORIZON_RADIUS - 34}
                y={SKY_CENTER + 8}
                textAnchor="middle"
                fill="rgba(191, 178, 157, 0.72)"
                fontSize="22"
                letterSpacing="3"
                style={{ fontFamily: 'var(--font-body)' }}
              >
                E
              </text>
              <text
                x={SKY_CENTER + SKY_HORIZON_RADIUS + 34}
                y={SKY_CENTER + 8}
                textAnchor="middle"
                fill="rgba(191, 178, 157, 0.72)"
                fontSize="22"
                letterSpacing="3"
                style={{ fontFamily: 'var(--font-body)' }}
              >
                W
              </text>
            </g>
          )}

          {/* Warm completed glow aura layer */}
          <g filter="url(#constellation-glow)">
            {segments.map((seg) => (
              <line
                key={`glow-${seg.key}`}
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                stroke={isComplete ? 'var(--accent-gold-strong)' : 'var(--accent-gold)'}
                strokeWidth={isComplete ? 7.5 : 5}
                strokeLinecap="round"
                strokeDasharray={seg.length}
                strokeDashoffset={seg.isVisible ? 0 : seg.length}
                opacity={seg.isVisible ? (isComplete ? 0.56 : 0.34) : 0}
                className="constellation-line-draw"
              />
            ))}
          </g>

          {/* Crisp golden filament core */}
          <g>
            {segments.map((seg) => (
              <line
                key={`core-${seg.key}`}
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                stroke={isComplete ? '#fff3d4' : 'var(--accent-gold)'}
                strokeWidth={isComplete ? 2.8 : 2.2}
                strokeLinecap="round"
                strokeDasharray={seg.length}
                strokeDashoffset={seg.isVisible ? 0 : seg.length}
                opacity={seg.isVisible ? (isComplete ? 0.96 : 0.88) : 0}
                className="constellation-line-draw"
              />
            ))}
          </g>

          {/* Soft completion star labels (real star names in sky mode) */}
          {mode === 'sky' &&
            starPoints.map((pt, index) => {
              const name = starNames?.[index];
              const isRevealed = index < unlockedCount || isComplete;
              if (!name || !isRevealed) return null;
              // Offset label gently away from star center & connecting focus ring
              const dx = pt.x - SKY_CENTER;
              const dy = pt.y - SKY_CENTER;
              const dist = Math.hypot(dx, dy) || 1;
              const pushX = (dx / dist) * 44;
              const pushY = (dy / dist) * 44;
              let labelX = pt.x + pushX;
              let labelY = pt.y + pushY + 6;
              let anchor: 'start' | 'middle' | 'end' = 'middle';
              if (pushX > 22) anchor = 'start';
              else if (pushX < -22) anchor = 'end';
              // Special polish so labels stay well inside the dome rim
              if (pt.y > 760) {
                labelX = pt.x;
                labelY = pt.y - 36;
                anchor = 'middle';
              } else if (pt.y < 290) {
                labelX = pt.x + (dx >= 0 ? -12 : 12);
                labelY = pt.y - 34;
                anchor = dx >= 0 ? 'end' : 'start';
              }
              return (
                <text
                  key={`label-${index}`}
                  x={labelX}
                  y={labelY}
                  textAnchor={anchor}
                  fill="rgba(247, 240, 227, 0.92)"
                  stroke="rgba(11, 16, 32, 0.88)"
                  strokeWidth="5"
                  strokeLinejoin="round"
                  paintOrder="stroke"
                  fontSize="21"
                  letterSpacing="1"
                  style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic' }}
                >
                  {name}
                </text>
              );
            })}
        </svg>

        {/* Interactive native HTML <button> star layer (guaranteed 44x44px hit targets) */}
        {memories.map((memory, index) => {
          const pt = starPoints[index];
          if (!pt) return null;

          const isUnlocked = index < unlockedCount;
          const isNext = index === nextStarIndex;
          const isLocked = !isUnlocked && !isNext;
          const starName = starNames?.[index];

          const ariaLabel = isNext
            ? `Star ${index + 1} of ${memories.length}${starName ? ` (${starName})` : ''}: tap to unlock next memory`
            : isUnlocked
              ? `Memory ${index + 1} of ${memories.length}${starName ? ` (${starName})` : ''}: ${memory.title}. Activate to revisit.`
              : `Star ${index + 1} of ${memories.length}: locked until earlier stars are connected`;

          return (
            <button
              key={memory.id}
              type="button"
              disabled={isLocked}
              onClick={() => onStarTap(index)}
              aria-label={ariaLabel}
              className={`group absolute flex min-h-[44px] min-w-[44px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-0 ${
                isNext
                  ? 'z-30 cursor-pointer'
                  : isUnlocked
                    ? 'z-20 cursor-pointer'
                    : 'z-10 cursor-default'
              }`}
              style={{
                left: `${pt.x / 10}%`,
                top: `${pt.y / 10}%`,
              }}
            >
              {/* Gentle breathing halo behind the next active star */}
              {isNext && (
                <span
                  className="star-pulse-ring animate-star-pulse pointer-events-none absolute top-1/2 left-1/2 h-11 w-11 rounded-full border border-[rgba(232,194,122,0.72)] bg-[radial-gradient(circle,rgba(232,194,122,0.38)_0%,rgba(232,194,122,0)_72%)]"
                  aria-hidden="true"
                />
              )}

              {/* Subtle warm glow on completed stars */}
              {isUnlocked && isComplete && (
                <span
                  className="animate-star-bloom pointer-events-none absolute h-8 w-8 rounded-full bg-[radial-gradient(circle,rgba(246,218,160,0.42)_0%,rgba(232,194,122,0)_72%)]"
                  aria-hidden="true"
                />
              )}

              {/* Star core dot / four-point sparkle */}
              {isNext ? (
                <svg
                  viewBox="0 0 28 28"
                  className="relative h-6 w-6 drop-shadow-[0_0_10px_rgba(246,218,160,0.92)] transition-transform group-hover:scale-110"
                  aria-hidden="true"
                >
                  <path
                    d="M14 1.5 L16.7 11.3 L26.5 14 L16.7 16.7 L14 26.5 L11.3 16.7 L1.5 14 L11.3 11.3 Z"
                    fill="var(--star-core)"
                  />
                  <circle cx="14" cy="14" r="3.4" fill="var(--accent-gold-strong)" />
                </svg>
              ) : isUnlocked ? (
                <span
                  className={`relative block rounded-full transition-transform group-hover:scale-125 ${
                    isComplete
                      ? 'h-3.5 w-3.5 bg-[#fff9ec] shadow-[0_0_14px_rgba(246,218,160,0.95),0_0_26px_rgba(232,194,122,0.55)]'
                      : 'h-3 w-3 bg-[var(--star-core)] shadow-[0_0_12px_rgba(232,194,122,0.85)]'
                  }`}
                  aria-hidden="true"
                />
              ) : (
                <span
                  className="relative block h-2 w-2 rounded-full bg-[var(--star-core)]/45 shadow-[0_0_6px_rgba(255,248,234,0.22)]"
                  aria-hidden="true"
                />
              )}

              {/* Subtle star chip only when hovered/focused (clean ellipsis truncation) */}
              {isUnlocked && (
                <span
                  className="pointer-events-none absolute -top-6 max-w-[11rem] truncate rounded-full bg-[rgba(13,18,34,0.92)] px-2.5 py-0.5 text-[0.66rem] tracking-[0.05em] text-[var(--accent-gold)] opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                  aria-hidden="true"
                >
                  {starName ?? memory.title}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Caption underneath the real-sky dome chart */}
      {mode === 'sky' && skyChart && (
        <div className="mt-4 text-center">
          <p className="font-display text-[1.08rem] italic tracking-[0.01em] text-[var(--text-primary)]/90 sm:text-[1.18rem]">
            {skyChart.captionText}
          </p>
          <p className="mt-1 text-[0.7rem] tracking-[0.14em] uppercase text-[var(--text-muted)]/80">
            {skyChart.timeNote} · {skyChart.visibleStarCount.toLocaleString()} stars above the horizon
          </p>
        </div>
      )}
    </div>
  );
}
