import { ArrowRight, Compass, Sparkles } from 'lucide-react';
import type { ConstellationConfig } from '../config/constellation.config';

interface IntroScreenProps {
  config: ConstellationConfig;
  motionPaused: boolean;
  onBegin: () => void;
}

function formatCoord(value: number, positive: string, negative: string): string {
  const abs = Math.abs(value);
  const deg = Math.floor(abs);
  const min = Math.round((abs - deg) * 60);
  const paddedMin = String(min === 60 ? 0 : min).padStart(2, '0');
  const adjustedDeg = min === 60 ? deg + 1 : deg;
  return `${adjustedDeg}°${paddedMin}′${value >= 0 ? positive : negative}`;
}

function formatSkyDateShort(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

const ASTROLABE_TICKS = Array.from({ length: 72 }, (_, i) => {
  const deg = i * 5;
  const rad = (deg * Math.PI) / 180;
  const major = deg % 90 === 0;
  const medium = deg % 30 === 0;
  const rOuter = 212;
  const rInner = major ? 196 : medium ? 202 : 206;
  return {
    x1: 250 + Math.sin(rad) * rInner,
    y1: 250 - Math.cos(rad) * rInner,
    x2: 250 + Math.sin(rad) * rOuter,
    y2: 250 - Math.cos(rad) * rOuter,
    major,
    medium,
  };
});

// Abstract decorative star positions for the cover medallion (never spoils the gift shape)
const MEDALLION_STARS = [
  { x: 182, y: 158, r: 2.3, o: 0.72 },
  { x: 298, y: 132, r: 1.7, o: 0.55 },
  { x: 356, y: 208, r: 2.6, o: 0.85 },
  { x: 318, y: 294, r: 1.9, o: 0.62 },
  { x: 232, y: 348, r: 2.2, o: 0.7 },
  { x: 146, y: 278, r: 1.6, o: 0.52 },
  { x: 214, y: 222, r: 1.5, o: 0.45 },
  { x: 278, y: 206, r: 1.4, o: 0.48 },
  { x: 266, y: 286, r: 1.3, o: 0.42 },
  { x: 164, y: 198, r: 1.2, o: 0.36 },
  { x: 332, y: 162, r: 1.2, o: 0.38 },
  { x: 196, y: 320, r: 1.1, o: 0.34 },
  { x: 296, y: 338, r: 1.2, o: 0.36 },
  { x: 368, y: 258, r: 1.1, o: 0.32 },
  { x: 132, y: 232, r: 1.2, o: 0.36 },
];

export function IntroScreen({ config, motionPaused, onBegin }: IntroScreenProps) {
  const starCount = config.memories.length;
  const isSky = config.mode === 'sky';

  const firstDate = config.memories[0]?.dateLabel;
  const lastDate = config.memories[config.memories.length - 1]?.dateLabel;
  const spanLabel =
    firstDate && lastDate && firstDate !== lastDate
      ? `${firstDate} – ${lastDate}`
      : firstDate ?? 'Collected moments';

  const shapeLabel =
    config.shape.preset === 'custom'
      ? 'Bespoke chart'
      : `${config.shape.preset.charAt(0).toUpperCase()}${config.shape.preset.slice(1)} keepsake`;

  const coordText =
    isSky && config.sky
      ? `${formatCoord(config.sky.latitude, 'N', 'S')} · ${formatCoord(config.sky.longitude, 'E', 'W')}`
      : null;

  const skyDateLabel = isSky && config.sky ? formatSkyDateShort(config.sky.date) : null;

  return (
    <section
      className={`animate-soft-fade mx-auto grid w-full max-w-[74rem] flex-1 items-center px-2 py-4 sm:px-4 lg:grid-cols-[minmax(0,1.06fr)_minmax(22rem,0.94fr)] lg:gap-14 lg:py-2 xl:gap-20 ${
        motionPaused ? 'motion-paused' : ''
      }`}
    >
      {/* Left / Mobile centered dedication typography */}
      <div className="mx-auto flex max-w-xl flex-col items-center text-center lg:mx-0 lg:items-start lg:text-start">
        {/* Delicate four-point compass star emblem (centered hero mark on mobile, compact badge on desktop) */}
        <div
          className="mb-6 flex h-14 w-14 items-center justify-center rounded-full border border-[rgba(232,194,122,0.34)] bg-[rgba(232,194,122,0.08)] shadow-[0_0_40px_rgba(232,194,122,0.18)] lg:mb-5 lg:h-11 lg:w-11"
          aria-hidden="true"
        >
          <svg viewBox="0 0 48 48" className="h-7 w-7 lg:h-5 lg:w-5" fill="none">
            <path
              d="M24 5 L27.3 20.7 L43 24 L27.3 27.3 L24 43 L20.7 27.3 L5 24 L20.7 20.7 Z"
              fill="var(--accent-gold)"
            />
            <circle cx="24" cy="24" r="3" fill="var(--star-core)" />
          </svg>
        </div>

        <p className="text-[0.74rem] tracking-[0.24em] uppercase text-[var(--accent-gold)]">
          {config.introEyebrow ?? (isSky ? 'The night sky kept for' : 'A constellation kept for')}
        </p>

        <h1
          id="view-heading"
          tabIndex={-1}
          className="font-display mt-2.5 text-[clamp(3.1rem,2.3rem+3.8vw,5.6rem)] leading-[0.96] font-normal italic tracking-[0.005em] text-[var(--text-primary)] outline-none"
        >
          {config.recipientName}
        </h1>

        <div
          className="my-6 flex items-center gap-3 text-[var(--accent-gold)] opacity-80 lg:my-6"
          aria-hidden="true"
        >
          <span className="h-px w-10 bg-gradient-to-r from-transparent to-[var(--accent-gold)] lg:hidden" />
          <span className="h-1.5 w-1.5 rotate-45 bg-[var(--accent-gold)]" />
          <span className="h-px w-10 bg-gradient-to-l from-transparent to-[var(--accent-gold)] lg:w-20 lg:bg-gradient-to-r lg:from-[var(--accent-gold)] lg:to-transparent" />
        </div>

        <p className="max-w-[42ch] text-[0.98rem] leading-[1.74] text-[var(--text-muted)] lg:text-[1.06rem] lg:leading-[1.78]">
          {config.introText}
        </p>

        {/* Mobile quiet edition readout */}
        <p className="mt-4 text-[0.74rem] tracking-[0.14em] uppercase text-[var(--accent-gold)] lg:hidden">
          {isSky && config.sky
            ? `${config.sky.placeLabel} · ${starCount} stars`
            : `${starCount} ${starCount === 1 ? 'memory' : 'memories'} to connect`}
        </p>

        {/* Desktop structured edition dossier */}
        <dl className="mt-7 hidden w-full max-w-[30rem] grid-cols-3 gap-4 border-y border-[var(--border-hairline)] py-4 lg:grid">
          <div>
            <dt className="text-[0.68rem] tracking-[0.18em] uppercase text-[var(--text-subtle)]">
              Edition
            </dt>
            <dd className="font-display mt-1 text-[1.15rem] italic text-[var(--text-primary)]">
              {isSky ? 'Real sky chart' : shapeLabel}
            </dd>
          </div>
          <div>
            <dt className="text-[0.68rem] tracking-[0.18em] uppercase text-[var(--text-subtle)]">
              {isSky ? 'Date' : 'Chapter'}
            </dt>
            <dd className="font-display mt-1 text-[1.15rem] italic text-[var(--text-primary)]">
              {isSky && skyDateLabel ? skyDateLabel : spanLabel}
            </dd>
          </div>
          <div>
            <dt className="text-[0.68rem] tracking-[0.18em] uppercase text-[var(--text-subtle)]">
              Stars
            </dt>
            <dd className="font-display tabular-nums mt-1 text-[1.15rem] italic text-[var(--text-primary)]">
              {starCount} {starCount === 1 ? 'memory' : 'memories'}
            </dd>
          </div>
        </dl>

        {/* Primary CTA + sender attribution */}
        <div className="mt-8 flex flex-col items-center gap-4 lg:mt-8 lg:flex-row lg:gap-6">
          <button
            type="button"
            onClick={onBegin}
            className="gold-button group inline-flex min-h-[48px] min-w-[178px] items-center justify-center gap-2.5 rounded-full px-8 py-3 text-[0.78rem] font-semibold tracking-[0.14em] uppercase"
          >
            <span>{config.beginLabel ?? 'Begin'}</span>
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>

          <p className="font-display text-[1.05rem] italic tracking-[0.02em] text-[var(--text-muted)]">
            From {config.senderName}
          </p>
        </div>
      </div>

      {/* Right column (Desktop lg+): Heirloom Celestial Astrolabe Medallion Plate */}
      <div className="relative hidden lg:flex lg:flex-col lg:items-center lg:justify-center">
        <div className="observatory-plate relative w-full max-w-[30rem] rounded-[2rem] p-7">
          {/* Engraved brass corner brackets */}
          <span className="atlas-corner top-3 left-3 border-t border-l" aria-hidden="true" />
          <span className="atlas-corner top-3 right-3 border-t border-r" aria-hidden="true" />
          <span className="atlas-corner bottom-3 left-3 border-b border-l" aria-hidden="true" />
          <span className="atlas-corner right-3 bottom-3 border-r border-b" aria-hidden="true" />

          {/* Top plate label */}
          <div className="mb-3 flex items-center justify-between text-[0.68rem] tracking-[0.18em] uppercase text-[var(--text-subtle)]">
            <span className="inline-flex items-center gap-1.5">
              {isSky ? (
                <Compass className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
              )}
              <span>{isSky ? 'Plate II · Stereographic' : 'Plate I · Custom Atlas'}</span>
            </span>
            <span className="tabular-nums text-[var(--accent-gold)]">
              {isSky && config.sky?.time ? config.sky.time : `${starCount} nodes`}
            </span>
          </div>

          {/* Bespoke SVG Astrolabe Medallion */}
          <div className="relative mx-auto aspect-square w-full max-w-[24.5rem]">
            <svg viewBox="0 0 500 500" className="h-full w-full" aria-hidden="true">
              <defs>
                <radialGradient id="medallion-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(232, 194, 122, 0.16)" />
                  <stop offset="52%" stopColor="rgba(26, 36, 66, 0.56)" />
                  <stop offset="100%" stopColor="rgba(10, 14, 26, 0.9)" />
                </radialGradient>
                <filter id="medallion-star-glow" x="-60%" y="-60%" width="220%" height="220%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Soft dome fill */}
              <circle cx="250" cy="250" r="196" fill="url(#medallion-glow)" />

              {/* Static outer graduation ring */}
              <circle
                cx="250"
                cy="250"
                r="212"
                fill="none"
                stroke="rgba(232, 194, 122, 0.28)"
                strokeWidth="1"
              />
              <circle
                cx="250"
                cy="250"
                r="196"
                fill="none"
                stroke="rgba(232, 194, 122, 0.42)"
                strokeWidth="1.2"
              />
              {ASTROLABE_TICKS.map((tick, idx) => (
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
                        : 'rgba(232, 194, 122, 0.2)'
                  }
                  strokeWidth={tick.major ? 1.5 : 0.85}
                />
              ))}

              {/* Cardinal bearings */}
              <text
                x="250"
                y="22"
                textAnchor="middle"
                fill="rgba(232, 194, 122, 0.88)"
                fontSize="13"
                letterSpacing="3"
                style={{ fontFamily: 'var(--font-body)' }}
              >
                N
              </text>
              <text
                x="250"
                y="489"
                textAnchor="middle"
                fill="rgba(205, 192, 170, 0.78)"
                fontSize="12"
                letterSpacing="3"
                style={{ fontFamily: 'var(--font-body)' }}
              >
                S
              </text>
              <text
                x="18"
                y="254"
                textAnchor="middle"
                fill="rgba(205, 192, 170, 0.78)"
                fontSize="12"
                letterSpacing="2"
                style={{ fontFamily: 'var(--font-body)' }}
              >
                E
              </text>
              <text
                x="482"
                y="254"
                textAnchor="middle"
                fill="rgba(205, 192, 170, 0.78)"
                fontSize="12"
                letterSpacing="2"
                style={{ fontFamily: 'var(--font-body)' }}
              >
                W
              </text>

              {/* Slowly drifting equatorial / ecliptic rings */}
              <g className="animate-slow-orbit">
                <circle
                  cx="250"
                  cy="250"
                  r="156"
                  fill="none"
                  stroke="rgba(232, 194, 122, 0.16)"
                  strokeWidth="0.9"
                  strokeDasharray="2 7"
                />
                <ellipse
                  cx="250"
                  cy="250"
                  rx="156"
                  ry="84"
                  transform="rotate(-24 250 250)"
                  fill="none"
                  stroke="rgba(232, 194, 122, 0.18)"
                  strokeWidth="0.9"
                />
                <circle cx="388" cy="186" r="2.6" fill="var(--accent-gold)" opacity="0.82" />
              </g>

              <g className="animate-slow-orbit-reverse">
                <circle
                  cx="250"
                  cy="250"
                  r="112"
                  fill="none"
                  stroke="rgba(228, 167, 157, 0.18)"
                  strokeWidth="0.9"
                  strokeDasharray="4 10"
                />
                <circle cx="138" cy="250" r="2" fill="var(--accent-soft)" opacity="0.72" />
              </g>

              {/* Subtle crosshairs */}
              <g stroke="rgba(232, 194, 122, 0.12)" strokeWidth="0.8">
                <line x1="250" y1="68" x2="250" y2="432" />
                <line x1="68" y1="250" x2="432" y2="250" />
              </g>

              {/* Delicate whisper-soft unconnected reference thread */}
              <g fill="none" stroke="rgba(232, 194, 122, 0.24)" strokeWidth="0.9" strokeDasharray="3 6">
                <polyline points="182,158 298,132 356,208 318,294 232,348 146,278 214,222" />
              </g>

              {/* Luminous abstract stars inside medallion */}
              <g filter="url(#medallion-star-glow)">
                {MEDALLION_STARS.map((st, idx) => (
                  <circle
                    key={idx}
                    cx={st.x}
                    cy={st.y}
                    r={st.r}
                    fill={idx < 4 ? 'var(--star-core)' : 'var(--accent-gold)'}
                    opacity={st.o}
                  />
                ))}
              </g>

              {/* Central compass star emblem */}
              <g transform="translate(250, 250)">
                <circle
                  r="26"
                  fill="rgba(232, 194, 122, 0.08)"
                  stroke="rgba(232, 194, 122, 0.34)"
                  strokeWidth="0.9"
                />
                <path
                  d="M0 -18 L3.2 -3.2 L18 0 L3.2 3.2 L0 18 L-3.2 3.2 L-18 0 L-3.2 -3.2 Z"
                  fill="var(--accent-gold)"
                  opacity="0.92"
                />
                <circle r="3.2" fill="var(--star-core)" />
              </g>
            </svg>
          </div>

          {/* Bottom plate engraving */}
          <div className="mt-3 border-t border-[rgba(232,194,122,0.14)] pt-3 text-center">
            {isSky && config.sky ? (
              <>
                <p className="font-display text-[1.08rem] italic text-[var(--text-primary)]">
                  {config.sky.placeLabel}
                </p>
                <p className="tabular-nums mt-0.5 text-[0.68rem] tracking-[0.16em] uppercase text-[var(--text-muted)]">
                  {coordText}
                </p>
              </>
            ) : (
              <>
                <p className="font-display text-[1.08rem] italic text-[var(--text-primary)]">
                  Follow the pulsing star to begin
                </p>
                <p className="mt-0.5 text-[0.68rem] tracking-[0.16em] uppercase text-[var(--text-muted)]">
                  Interactive keepsake · Kept privately for {config.recipientName}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
