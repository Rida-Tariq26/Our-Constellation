import { RotateCcw, Sparkles } from 'lucide-react';
import type { ConstellationConfig } from '../config/constellation.config';

interface FinalRevealPanelProps {
  config: ConstellationConfig;
  skyCaption?: string;
  starNames?: string[];
  onReplay: () => void;
  onOpenMemory: (index: number) => void;
}

export function FinalRevealPanel({
  config,
  skyCaption,
  starNames,
  onReplay,
  onOpenMemory,
}: FinalRevealPanelProps) {
  return (
    <section
      aria-labelledby="constellation-complete-title"
      className="animate-soft-rise mx-auto mt-8 max-w-xl px-2 pb-4 text-center"
    >
      <div className="rounded-2xl border border-[rgba(232,194,122,0.28)] bg-[rgba(20,26,44,0.78)] px-6 py-8 shadow-[0_24px_70px_rgba(4,6,14,0.52)] backdrop-blur-md sm:px-9 sm:py-10">
        <div
          className="mx-auto mb-5 flex h-10 w-10 items-center justify-center rounded-full border border-[rgba(232,194,122,0.3)] bg-[rgba(232,194,122,0.08)]"
          aria-hidden="true"
        >
          <Sparkles className="h-4 w-4 text-[var(--accent-gold)]" />
        </div>

        <p className="text-[0.72rem] tracking-[0.24em] uppercase text-[var(--accent-gold)]/90">
          {config.memories.length} of {config.memories.length} stars connected
        </p>

        <h2
          id="constellation-complete-title"
          className="font-display mt-3 text-[clamp(2rem,6vw,2.75rem)] leading-[1.1] font-normal italic text-[var(--text-primary)]"
        >
          {config.finalTitle ?? `For ${config.recipientName}`}
        </h2>

        <p className="mx-auto mt-5 max-w-md text-[0.97rem] leading-[1.82] text-[var(--text-primary)]/88">
          {config.finalMessage}
        </p>

        <div className="mt-7 flex flex-col items-center gap-1">
          <p className="text-xs tracking-[0.12em] text-[var(--text-muted)]">
            {config.finalSignOff ?? 'With love,'}
          </p>
          <p className="font-display text-2xl italic text-[var(--accent-gold)]">
            {config.senderName}
          </p>
        </div>

        {skyCaption && (
          <p className="mt-5 border-t border-[rgba(232,194,122,0.14)] pt-4 text-xs tracking-[0.06em] text-[var(--text-muted)]">
            {skyCaption}
          </p>
        )}

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onReplay}
            className="glass-pill inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-6 text-xs font-medium tracking-[0.12em] uppercase text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Replay</span>
          </button>
        </div>
      </div>

      {/* Revisit any unlocked memory cleanly */}
      <div className="mt-7">
        <p className="mb-3 text-[0.7rem] tracking-[0.2em] uppercase text-[var(--text-muted)]">
          Revisit a star
        </p>
        <ul className="flex flex-wrap justify-center gap-2" role="list">
          {config.memories.map((memory, index) => (
            <li key={memory.id}>
              <button
                type="button"
                onClick={() => onOpenMemory(index)}
                className="glass-pill inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-xs text-[var(--text-primary)]/90 transition-colors hover:text-[var(--accent-gold-strong)]"
              >
                <span className="font-display text-sm text-[var(--accent-gold)]">
                  {index + 1}
                </span>
                <span className="max-w-[11rem] truncate">
                  {starNames?.[index] ? `${starNames[index]}` : memory.title}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
