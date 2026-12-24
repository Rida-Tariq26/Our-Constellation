import type { ConstellationConfig } from '../config/constellation.config';

interface IntroScreenProps {
  config: ConstellationConfig;
  onBegin: () => void;
}

export function IntroScreen({ config, onBegin }: IntroScreenProps) {
  const starCount = config.memories.length;
  const isSky = config.mode === 'sky';

  return (
    <section className="animate-soft-fade mx-auto flex min-h-[calc(100svh-10.5rem)] max-w-xl flex-col items-center justify-center px-5 py-6 text-center">
      {/* Delicate four-point compass star emblem */}
      <div
        className="mb-8 flex h-14 w-14 items-center justify-center rounded-full border border-[rgba(232,194,122,0.28)] bg-[rgba(232,194,122,0.06)] shadow-[0_0_40px_rgba(232,194,122,0.16)]"
        aria-hidden="true"
      >
        <svg viewBox="0 0 48 48" className="h-7 w-7" fill="none">
          <path
            d="M24 5 L27.3 20.7 L43 24 L27.3 27.3 L24 43 L20.7 27.3 L5 24 L20.7 20.7 Z"
            fill="var(--accent-gold)"
          />
          <circle cx="24" cy="24" r="3" fill="var(--star-core)" />
        </svg>
      </div>

      <p className="text-xs tracking-[0.26em] uppercase text-[var(--text-muted)]">
        {config.introEyebrow ?? (isSky ? 'The night sky kept for' : 'A constellation kept for')}
      </p>

      <h1 className="font-display mt-3 text-[clamp(3.15rem,11vw,5.25rem)] leading-[0.98] font-normal italic tracking-[0.01em] text-[var(--text-primary)]">
        {config.recipientName}
      </h1>

      <div
        className="my-7 flex items-center gap-3 text-[var(--accent-gold)] opacity-75"
        aria-hidden="true"
      >
        <span className="h-px w-10 bg-gradient-to-r from-transparent to-[var(--accent-gold)]" />
        <span className="h-1.5 w-1.5 rotate-45 bg-[var(--accent-gold)]" />
        <span className="h-px w-10 bg-gradient-to-l from-transparent to-[var(--accent-gold)]" />
      </div>

      <p className="max-w-md text-[0.98rem] leading-[1.72] text-[var(--text-muted)]">
        {config.introText}
      </p>

      {isSky && config.sky && (
        <p className="mt-4 text-xs tracking-[0.12em] uppercase text-[var(--accent-gold)]/90">
          {config.sky.placeLabel} · {starCount} stars
        </p>
      )}

      {!isSky && (
        <p className="mt-4 text-xs tracking-[0.14em] uppercase text-[var(--text-muted)]/85">
          {starCount} {starCount === 1 ? 'memory' : 'memories'} to connect
        </p>
      )}

      <div className="mt-10 flex flex-col items-center gap-4">
        <button
          type="button"
          onClick={onBegin}
          className="gold-button inline-flex min-h-[48px] min-w-[168px] items-center justify-center gap-2 rounded-full px-8 py-3 text-sm font-medium tracking-[0.1em] uppercase"
        >
          <span>{config.beginLabel ?? 'Begin'}</span>
        </button>

        <p className="text-xs tracking-[0.06em] text-[var(--text-muted)]/80">
          From {config.senderName}
        </p>
      </div>
    </section>
  );
}
