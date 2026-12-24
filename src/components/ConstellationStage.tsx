import { useEffect, useMemo, useRef } from 'react';
import { Orbit, Sparkles } from 'lucide-react';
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
  /** Live toggleable layer controls for Sky Mode. */
  showConstellationLines?: boolean;
  showPlanetsAndMoon?: boolean;
  onToggleConstellationLines?: () => void;
  onTogglePlanetsAndMoon?: () => void;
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
  return Array.from({ length: 68 }, () => ({
    x: 34 + rand() * 932,
    y: 34 + rand() * 932,
    r: 1.0 + rand() * 2.2,
    o: 0.16 + rand() * 0.42,
  }));
}

/** Accurate stereographic altitude circle radius in 0–1000 sky chart space. */
function altitudeRingRadius(altDeg: number): number {
  const zenithDistRad = ((90 - altDeg) * (Math.PI / 180)) / 2;
  return Math.tan(zenithDistRad) * SKY_HORIZON_RADIUS;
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
  showConstellationLines = true,
  showPlanetsAndMoon = true,
  onToggleConstellationLines,
  onTogglePlanetsAndMoon,
  motionPaused,
  onStarTap,
}: ConstellationStageProps) {
  const skyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const customFieldStars = useMemo(() => buildCustomFieldStars(), []);

  // Draw the real catalog stars + faint constellation lines + altitude grid + Moon/planets
  // on a crisp HiDPI <canvas> inside the circular dome so rendering stays effortless.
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

      // Atmospheric twilight glow near the horizon rim.
      const horizonGrad = ctx.createRadialGradient(
        SKY_CENTER,
        SKY_CENTER,
        SKY_HORIZON_RADIUS * 0.56,
        SKY_CENTER,
        SKY_CENTER,
        SKY_HORIZON_RADIUS
      );
      horizonGrad.addColorStop(0, 'rgba(232, 194, 122, 0)');
      horizonGrad.addColorStop(1, 'rgba(138, 104, 112, 0.2)');
      ctx.fillStyle = horizonGrad;
      ctx.fillRect(0, 0, 1000, 1000);

      // Whisper-fine altitude reference circles (30° and 60°) + subtle zenith cross.
      ctx.save();
      ctx.strokeStyle = 'rgba(232, 194, 122, 0.1)';
      ctx.lineWidth = 0.9;
      ctx.setLineDash([4, 10]);
      for (const altDeg of [30, 60]) {
        ctx.beginPath();
        ctx.arc(SKY_CENTER, SKY_CENTER, altitudeRingRadius(altDeg), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(232, 194, 122, 0.12)';
      ctx.beginPath();
      ctx.moveTo(SKY_CENTER - 10, SKY_CENTER);
      ctx.lineTo(SKY_CENTER + 10, SKY_CENTER);
      ctx.moveTo(SKY_CENTER, SKY_CENTER - 10);
      ctx.lineTo(SKY_CENTER, SKY_CENTER + 10);
      ctx.stroke();
      ctx.restore();

      // Faint real constellation reference stick figures (toggleable).
      if (showConstellationLines && skyChart.constellationSegments.length > 0) {
        ctx.strokeStyle = 'rgba(226, 212, 186, 0.2)';
        ctx.lineWidth = 1.2;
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
        const alpha = Math.max(0.22, Math.min(0.98, 1.0 - (star.mag + 1.4) / 8.8));
        ctx.fillStyle = star.color;

        if (star.mag < 1.8) {
          ctx.globalAlpha = alpha * 0.26;
          ctx.beginPath();
          ctx.arc(star.x, star.y, star.radius * 2.8, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Moon (mathematically exact clipped crescent/gibbous phase) & bright planets.
      if (showPlanetsAndMoon) {
        for (const body of skyChart.bodies) {
          ctx.globalAlpha = 1;
          if (body.isMoon) {
            const r = 9.2;
            const phaseDeg = (((body.phaseDeg ?? 180) % 360) + 360) % 360;
            const phaseRad = (phaseDeg * Math.PI) / 180;
            const illum = body.illuminationFraction ?? (1 - Math.cos(phaseRad)) / 2;
            const waxing = phaseDeg < 180;

            // Soft luminous lunar aura
            const halo = ctx.createRadialGradient(body.x, body.y, r * 0.55, body.x, body.y, r * 3.4);
            halo.addColorStop(0, `rgba(248, 238, 216, ${0.18 + illum * 0.26})`);
            halo.addColorStop(1, 'rgba(248, 238, 216, 0)');
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(body.x, body.y, r * 3.4, 0, Math.PI * 2);
            ctx.fill();

            // Accurate clipped Moon phase disc
            ctx.save();
            ctx.beginPath();
            ctx.arc(body.x, body.y, r, 0, Math.PI * 2);
            ctx.clip();

            // Dark lunar limb base
            ctx.fillStyle = '#182038';
            ctx.fillRect(body.x - r - 1, body.y - r - 1, r * 2 + 2, r * 2 + 2);

            // Illuminated semicircle (right side when waxing, left side when waning)
            ctx.fillStyle = '#f8eed8';
            ctx.beginPath();
            if (waxing) {
              ctx.arc(body.x, body.y, r, -Math.PI / 2, Math.PI / 2, false);
            } else {
              ctx.arc(body.x, body.y, r, Math.PI / 2, -Math.PI / 2, false);
            }
            ctx.closePath();
            ctx.fill();

            // Terminator ellipse: bright fill bulges gibbous (>50%), dark fill carves crescent (<=50%)
            const rx = Math.abs(Math.cos(phaseRad)) * r;
            if (rx > 0.25) {
              ctx.fillStyle = illum > 0.5 ? '#f8eed8' : '#182038';
              ctx.beginPath();
              ctx.ellipse(body.x, body.y, rx, r, 0, 0, Math.PI * 2);
              ctx.fill();
            }

            ctx.restore();

            // Crisp soft rim ring
            ctx.strokeStyle = 'rgba(248, 238, 216, 0.35)';
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.arc(body.x, body.y, r, 0, Math.PI * 2);
            ctx.stroke();

            // Legible halo-stroked label
            ctx.font = '500 18px "DM Sans", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.lineWidth = 4.5;
            ctx.lineJoin = 'round';
            ctx.strokeStyle = 'rgba(10, 14, 28, 0.92)';
            ctx.strokeText('Moon', body.x, body.y + r + 21);
            ctx.fillStyle = 'rgba(248, 240, 224, 0.9)';
            ctx.fillText('Moon', body.x, body.y + r + 21);
          } else {
            ctx.fillStyle = body.color;
            ctx.globalAlpha = 0.28;
            ctx.beginPath();
            ctx.arc(body.x, body.y, 8.2, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalAlpha = 0.96;
            ctx.beginPath();
            ctx.arc(body.x, body.y, 3.6, 0, Math.PI * 2);
            ctx.fill();

            ctx.font = '500 16px "DM Sans", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.lineWidth = 4;
            ctx.lineJoin = 'round';
            ctx.strokeStyle = 'rgba(10, 14, 28, 0.92)';
            ctx.strokeText(body.name, body.x, body.y + 20);
            ctx.fillStyle = 'rgba(244, 210, 142, 0.92)';
            ctx.fillText(body.name, body.x, body.y + 20);
          }
        }
      }

      ctx.restore();
    };

    renderDome();
    const ro = new ResizeObserver(renderDome);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [mode, skyChart, showConstellationLines, showPlanetsAndMoon]);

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
    const ticks: Array<{ x1: number; y1: number; x2: number; y2: number; major: boolean; medium: boolean }> = [];
    for (let deg = 0; deg < 360; deg += 15) {
      const rad = (deg * Math.PI) / 180;
      const major = deg % 90 === 0;
      const medium = deg % 45 === 0;
      const rInner = SKY_HORIZON_RADIUS;
      const rOuter = SKY_HORIZON_RADIUS + (major ? 15 : medium ? 10 : 6);
      ticks.push({
        x1: SKY_CENTER + Math.sin(rad) * rInner,
        y1: SKY_CENTER - Math.cos(rad) * rInner,
        x2: SKY_CENTER + Math.sin(rad) * rOuter,
        y2: SKY_CENTER - Math.cos(rad) * rOuter,
        major,
        medium,
      });
    }
    return ticks;
  }, [mode]);

  const progressRatio = memories.length > 0 ? unlockedCount / memories.length : 0;

  return (
    <div
      className={`relative mx-auto w-full ${
        mode === 'sky'
          ? 'max-w-[min(92vw,31rem)] sm:max-w-[min(56dvh,32rem)] lg:max-w-[min(55dvh,34rem)]'
          : 'max-w-[min(92vw,31rem)] sm:max-w-[min(60dvh,33rem)] lg:max-w-[min(62dvh,35.5rem)]'
      } ${motionPaused ? 'motion-paused' : ''}`}
    >
      {/* Square stage ensures balanced framing and >= 44px touch clearance down to 360px wide */}
      <div
        className={`relative aspect-square w-full ${
          mode === 'sky' ? 'rounded-full' : ''
        }`}
      >
        {/* Progressive soft golden radial bloom behind custom mode shapes as memories connect */}
        {mode === 'custom' && (
          <div
            className="pointer-events-none absolute inset-6 rounded-full transition-opacity duration-700"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, rgba(232, 194, 122, 0.22) 0%, rgba(228, 167, 157, 0.08) 38%, transparent 72%)',
              opacity: isComplete ? 0.95 : 0.22 + progressRatio * 0.52,
            }}
            aria-hidden="true"
          />
        )}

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
              className="pointer-events-none absolute inset-0 block h-full w-full"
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
              {/* Delicate celestial compass backdrop rings anchoring custom shapes */}
              <circle
                cx="500"
                cy="500"
                r="455"
                fill="none"
                stroke="rgba(232, 194, 122, 0.1)"
                strokeWidth="1"
                strokeDasharray="2 9"
              />
              <circle
                cx="500"
                cy="500"
                r="345"
                fill="none"
                stroke="rgba(232, 194, 122, 0.065)"
                strokeWidth="1"
              />
              <line x1="40" y1="500" x2="960" y2="500" stroke="rgba(232, 194, 122, 0.05)" strokeWidth="1" />
              <line x1="500" y1="40" x2="500" y2="960" stroke="rgba(232, 194, 122, 0.05)" strokeWidth="1" />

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

              {/* Subtle whisper-soft dotted guide filament leading the eye */}
              {!isComplete &&
                starPoints.length > 1 &&
                segments.map((seg) => (
                  <line
                    key={`guide-${seg.key}`}
                    x1={seg.x1}
                    y1={seg.y1}
                    x2={seg.x2}
                    y2={seg.y2}
                    stroke="rgba(232, 194, 122, 0.15)"
                    strokeWidth="1.4"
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
                stroke="rgba(232, 194, 122, 0.44)"
                strokeWidth="1.5"
              />
              <circle
                cx={SKY_CENTER}
                cy={SKY_CENTER}
                r={SKY_HORIZON_RADIUS + 18}
                fill="none"
                stroke="rgba(232, 194, 122, 0.13)"
                strokeWidth="1"
              />
              {rimTicks.map((tick, idx) => (
                <line
                  key={idx}
                  x1={tick.x1}
                  y1={tick.y1}
                  x2={tick.x2}
                  y2={tick.y2}
                  stroke={
                    tick.major
                      ? 'rgba(232, 194, 122, 0.72)'
                      : tick.medium
                        ? 'rgba(232, 194, 122, 0.44)'
                        : 'rgba(232, 194, 122, 0.28)'
                  }
                  strokeWidth={tick.major ? 2 : 1.1}
                />
              ))}
              {/* Looking UP at the sky dome: North top, East left, West right, South bottom */}
              <text
                x={SKY_CENTER}
                y={SKY_CENTER - SKY_HORIZON_RADIUS - 30}
                textAnchor="middle"
                fill="rgba(247, 222, 170, 0.94)"
                fontSize="24"
                fontWeight="500"
                letterSpacing="4"
                style={{ fontFamily: 'var(--font-body)' }}
              >
                N
              </text>
              <text
                x={SKY_CENTER}
                y={SKY_CENTER + SKY_HORIZON_RADIUS + 46}
                textAnchor="middle"
                fill="rgba(205, 192, 170, 0.85)"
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
                fill="rgba(205, 192, 170, 0.85)"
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
                fill="rgba(205, 192, 170, 0.85)"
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
                strokeWidth={isComplete ? 8 : 5.5}
                strokeLinecap="round"
                strokeDasharray={seg.length}
                strokeDashoffset={seg.isVisible ? 0 : seg.length}
                opacity={seg.isVisible ? (isComplete ? 0.62 : 0.38) : 0}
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
                stroke={isComplete ? '#fff4d8' : 'var(--accent-gold-strong)'}
                strokeWidth={isComplete ? 2.9 : 2.3}
                strokeLinecap="round"
                strokeDasharray={seg.length}
                strokeDashoffset={seg.isVisible ? 0 : seg.length}
                opacity={seg.isVisible ? (isComplete ? 0.98 : 0.92) : 0}
                className="constellation-line-draw"
              />
            ))}
          </g>

          {/* Subtle engraved numeral markers for unlocked Custom Mode stars */}
          {mode === 'custom' &&
            starPoints.map((pt, index) => {
              const isRevealed = index < unlockedCount || isComplete;
              if (!isRevealed) return null;
              const dx = pt.x - 500;
              const dy = pt.y - 500;
              const dist = Math.hypot(dx, dy) || 1;
              const offset = 36;
              const lx = pt.x + (dx / dist) * offset;
              const ly = pt.y + (dy / dist) * offset + 7;
              return (
                <text
                  key={`num-${index}`}
                  x={lx}
                  y={ly}
                  textAnchor="middle"
                  fill="rgba(232, 194, 122, 0.72)"
                  stroke="rgba(12, 17, 32, 0.85)"
                  strokeWidth="4"
                  strokeLinejoin="round"
                  paintOrder="stroke"
                  fontSize="19"
                  style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic' }}
                >
                  {String(index + 1).padStart(2, '0')}
                </text>
              );
            })}

          {/* Soft completion star labels (real star names in sky mode) */}
          {mode === 'sky' &&
            starPoints.map((pt, index) => {
              const name = starNames?.[index];
              const isRevealed = index < unlockedCount || isComplete;
              if (!name || !isRevealed) return null;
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
                  fill="rgba(247, 241, 230, 0.94)"
                  stroke="rgba(10, 14, 28, 0.92)"
                  strokeWidth="5.5"
                  strokeLinejoin="round"
                  paintOrder="stroke"
                  fontSize="21"
                  letterSpacing="0.8"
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

          // Edge-aware chip positioning so labels never clip near viewport/stage edges
          const placeBelow = pt.y < 240;
          const alignEdge =
            pt.x < 210
              ? 'left-0 translate-x-0'
              : pt.x > 790
                ? 'right-0 translate-x-0'
                : 'left-1/2 -translate-x-1/2';

          return (
            <button
              key={memory.id}
              type="button"
              disabled={isLocked}
              onClick={() => onStarTap(index)}
              aria-label={ariaLabel}
              className={`group absolute flex min-h-[44px] min-w-[44px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 ${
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
                  className="star-pulse-ring animate-star-pulse pointer-events-none absolute top-1/2 left-1/2 h-12 w-12 rounded-full border border-[rgba(232,194,122,0.82)] bg-[radial-gradient(circle,rgba(232,194,122,0.44)_0%,rgba(232,194,122,0)_72%)]"
                  aria-hidden="true"
                />
              )}

              {/* Subtle warm glow on completed stars */}
              {isUnlocked && isComplete && (
                <span
                  className="animate-star-bloom pointer-events-none absolute h-9 w-9 rounded-full bg-[radial-gradient(circle,rgba(246,218,160,0.48)_0%,rgba(232,194,122,0)_72%)]"
                  aria-hidden="true"
                />
              )}

              {/* Star core dot / four-point sparkle */}
              {isNext ? (
                <svg
                  viewBox="0 0 28 28"
                  className="relative h-6 w-6 drop-shadow-[0_0_12px_rgba(246,218,160,0.95)] transition-transform duration-200 group-hover:scale-115 group-active:scale-95"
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
                  className={`relative block rounded-full transition-transform duration-200 group-hover:scale-130 group-active:scale-95 ${
                    isComplete
                      ? 'h-3.5 w-3.5 bg-[#fff9ec] shadow-[0_0_15px_rgba(246,218,160,0.95),0_0_28px_rgba(232,194,122,0.58)]'
                      : 'h-3 w-3 bg-[var(--star-core)] shadow-[0_0_12px_rgba(232,194,122,0.9)]'
                  }`}
                  aria-hidden="true"
                />
              ) : (
                <span
                  className="relative block h-2.5 w-2.5 rounded-full bg-[var(--star-core)]/60 shadow-[0_0_8px_rgba(255,248,234,0.28)]"
                  aria-hidden="true"
                />
              )}

              {/* Friendly first-step beacon pill before any star is unlocked */}
              {isNext && unlockedCount === 0 && (
                <span
                  className={`pointer-events-none absolute whitespace-nowrap rounded-full border border-[rgba(232,194,122,0.48)] bg-[rgba(12,17,32,0.92)] px-2.5 py-0.5 text-[0.68rem] font-medium tracking-[0.09em] uppercase text-[var(--accent-gold-strong)] shadow-[0_6px_20px_rgba(4,6,14,0.55)] ${
                    placeBelow || pt.y > 760 ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
                  } ${alignEdge}`}
                  aria-hidden="true"
                >
                  Tap star 1
                </span>
              )}

              {/* Subtle star chip only when hovered/focused (edge-aware positioning) */}
              {isUnlocked && (
                <span
                  className={`pointer-events-none absolute max-w-[13rem] truncate rounded-full border border-[rgba(232,194,122,0.34)] bg-[rgba(12,17,32,0.94)] px-3 py-1 text-[0.7rem] tracking-[0.04em] text-[var(--accent-gold-strong)] opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 ${
                    placeBelow ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
                  } ${alignEdge}`}
                  aria-hidden="true"
                >
                  {starName ?? memory.title}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Caption & interactive chart layer toggles underneath the real-sky dome */}
      {mode === 'sky' && skyChart && (
        <div className="mt-4 flex flex-col items-center gap-3 text-center">
          <div>
            <p className="font-display text-[1.12rem] italic tracking-[0.01em] text-[var(--text-primary)] sm:text-[1.22rem]">
              {skyChart.captionText}
            </p>
            <p className="tabular-nums mt-1 text-[0.72rem] tracking-[0.12em] uppercase text-[var(--text-muted)]">
              {skyChart.timeNote} · {skyChart.visibleStarCount.toLocaleString()} stars above the horizon
            </p>
          </div>

          {onToggleConstellationLines && onTogglePlanetsAndMoon && (
            <div
              className="flex flex-wrap items-center justify-center gap-2"
              role="group"
              aria-label="Sky chart layers"
            >
              <button
                type="button"
                aria-pressed={showConstellationLines}
                onClick={onToggleConstellationLines}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-[0.7rem] tracking-[0.08em] uppercase transition-colors ${
                  showConstellationLines
                    ? 'border-[rgba(232,194,122,0.52)] bg-[rgba(232,194,122,0.14)] text-[var(--accent-gold-strong)]'
                    : 'border-[rgba(232,194,122,0.2)] bg-[rgba(16,22,39,0.55)] text-[var(--text-muted)] hover:border-[rgba(232,194,122,0.4)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Constellation lines</span>
              </button>
              <button
                type="button"
                aria-pressed={showPlanetsAndMoon}
                onClick={onTogglePlanetsAndMoon}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-[0.7rem] tracking-[0.08em] uppercase transition-colors ${
                  showPlanetsAndMoon
                    ? 'border-[rgba(232,194,122,0.52)] bg-[rgba(232,194,122,0.14)] text-[var(--accent-gold-strong)]'
                    : 'border-[rgba(232,194,122,0.2)] bg-[rgba(16,22,39,0.55)] text-[var(--text-muted)] hover:border-[rgba(232,194,122,0.4)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Orbit className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Moon &amp; planets</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
