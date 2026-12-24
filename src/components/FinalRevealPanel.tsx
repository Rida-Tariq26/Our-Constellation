import { useState } from 'react';
import { BookOpen, Camera, ListOrdered, RotateCcw, Sparkles } from 'lucide-react';
import type { ConstellationConfig } from '../config/constellation.config';

interface FinalRevealPanelProps {
  config: ConstellationConfig;
  skyCaption?: string;
  starNames?: string[];
  onReplay: () => void;
  onOpenMemory: (index: number) => void;
}

type DesktopTab = 'letter' | 'memories';

export function FinalRevealPanel({
  config,
  skyCaption,
  starNames,
  onReplay,
  onOpenMemory,
}: FinalRevealPanelProps) {
  const [desktopTab, setDesktopTab] = useState<DesktopTab>('letter');
  const total = config.memories.length;

  return (
    <section
      aria-labelledby="constellation-complete-title"
      className="animate-soft-rise mx-auto mt-7 w-full max-w-xl pb-4 lg:mx-0 lg:mt-0 lg:flex lg:max-h-[calc(100svh-10.75rem)] lg:max-w-none lg:flex-col lg:pb-0"
    >
      <div className="observatory-panel relative flex flex-col overflow-hidden rounded-[1.6rem] lg:min-h-0 lg:flex-1">
        {/* Engraved corner ticks */}
        <span className="atlas-corner top-3 left-3 border-t border-l" aria-hidden="true" />
        <span className="atlas-corner top-3 right-3 border-t border-r" aria-hidden="true" />
        <span className="atlas-corner bottom-3 left-3 border-b border-l" aria-hidden="true" />
        <span className="atlas-corner right-3 bottom-3 border-r border-b" aria-hidden="true" />

        {/* Desktop segmented switcher: Letter | Memories */}
        <div className="hidden shrink-0 items-center justify-between gap-3 border-b border-[rgba(232,194,122,0.16)] px-6 py-3.5 lg:flex">
          <div
            role="tablist"
            aria-label="Completion view"
            className="inline-flex rounded-full border border-[rgba(232,194,122,0.22)] bg-[rgba(12,17,32,0.65)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={desktopTab === 'letter'}
              onClick={() => setDesktopTab('letter')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-[0.7rem] tracking-[0.1em] uppercase transition-colors ${
                desktopTab === 'letter'
                  ? 'bg-[var(--accent-gold)] font-semibold text-[#111524]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Letter</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={desktopTab === 'memories'}
              onClick={() => setDesktopTab('memories')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-[0.7rem] tracking-[0.1em] uppercase transition-colors ${
                desktopTab === 'memories'
                  ? 'bg-[var(--accent-gold)] font-semibold text-[#111524]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <ListOrdered className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="tabular-nums">Memories ({total})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onReplay}
            className="glass-pill inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-[0.7rem] tracking-[0.1em] uppercase text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Replay</span>
          </button>
        </div>

        {/* Letter content (always visible on mobile, active tab on desktop) */}
        <div
          className={`quiet-scroll px-6 py-8 text-center sm:px-9 sm:py-10 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain lg:px-8 lg:py-8 lg:text-start ${
            desktopTab === 'memories' ? 'lg:hidden' : 'lg:block'
          }`}
        >
          <div
            className="mx-auto mb-5 flex h-11 w-11 items-center justify-center rounded-full border border-[rgba(232,194,122,0.34)] bg-[rgba(232,194,122,0.1)] shadow-[0_0_28px_rgba(232,194,122,0.16)] lg:mx-0"
            aria-hidden="true"
          >
            <Sparkles className="h-4.5 w-4.5 text-[var(--accent-gold-strong)]" />
          </div>

          <p className="tabular-nums text-[0.72rem] tracking-[0.22em] uppercase text-[var(--accent-gold)]">
            {total} of {total} stars connected
          </p>

          <h2
            id="constellation-complete-title"
            tabIndex={-1}
            className="font-display mt-3 text-[clamp(1.95rem,1.45rem+2.2vw,2.65rem)] leading-[1.08] font-normal italic text-[var(--text-primary)] outline-none"
          >
            {config.finalTitle ?? `For ${config.recipientName}`}
          </h2>

          <div
            className="my-5 flex items-center justify-center gap-2.5 opacity-75 lg:justify-start"
            aria-hidden="true"
          >
            <span className="h-px w-8 bg-gradient-to-r from-transparent to-[var(--accent-gold)] lg:hidden" />
            <span className="h-1.5 w-1.5 rotate-45 bg-[var(--accent-gold)]" />
            <span className="h-px w-16 bg-gradient-to-r from-[var(--accent-gold)] to-transparent" />
          </div>

          <p className="mx-auto max-w-[44ch] text-[0.98rem] leading-[1.82] text-[var(--text-primary)]/92 lg:mx-0">
            {config.finalMessage}
          </p>

          <div className="mt-7 flex flex-col items-center gap-1 lg:items-start">
            <p className="text-[0.76rem] tracking-[0.12em] uppercase text-[var(--text-muted)]">
              {config.finalSignOff ?? 'With love,'}
            </p>
            <p className="font-display text-[1.9rem] leading-tight italic text-[var(--accent-gold-strong)]">
              {config.senderName}
            </p>
          </div>

          {skyCaption && (
            <p className="mt-6 border-t border-[rgba(232,194,122,0.16)] pt-4 text-[0.74rem] tracking-[0.06em] text-[var(--text-muted)]">
              {skyCaption}
            </p>
          )}

          {/* Mobile Replay CTA (desktop already shows Replay in the rail header) */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3 lg:hidden">
            <button
              type="button"
              onClick={onReplay}
              className="glass-pill inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-6 text-[0.74rem] font-medium tracking-[0.12em] uppercase text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Replay</span>
            </button>
          </div>
        </div>

        {/* Desktop tab 2: Full untruncated memory index */}
        <div
          className={`quiet-scroll hidden min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 ${
            desktopTab === 'memories' ? 'lg:block' : 'lg:hidden'
          }`}
        >
          <p className="mb-3 px-1 text-[0.68rem] tracking-[0.2em] uppercase text-[var(--text-subtle)]">
            Every star connected
          </p>
          <ol className="space-y-1.5">
            {config.memories.map((memory, index) => {
              const starName = starNames?.[index];
              return (
                <li key={memory.id}>
                  <button
                    type="button"
                    onClick={() => onOpenMemory(index)}
                    className="group flex w-full items-start justify-between gap-3 rounded-xl border border-[rgba(232,194,122,0.14)] bg-[rgba(12,17,32,0.42)] px-3.5 py-2.5 text-start transition-colors hover:border-[rgba(232,194,122,0.45)] hover:bg-[rgba(232,194,122,0.09)]"
                  >
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.68rem] tracking-[0.14em] uppercase text-[var(--accent-gold)]">
                        <span className="tabular-nums">{String(index + 1).padStart(2, '0')}</span>
                        {memory.dateLabel && (
                          <span className="text-[var(--text-muted)]">{memory.dateLabel}</span>
                        )}
                        {starName && (
                          <span className="rounded-full border border-[rgba(232,194,122,0.26)] bg-[rgba(232,194,122,0.08)] px-1.5 py-[1px] text-[0.62rem] text-[var(--accent-gold-strong)]">
                            {starName}
                          </span>
                        )}
                      </p>
                      <p className="font-display mt-0.5 text-[1.08rem] leading-[1.24] text-[var(--text-primary)] group-hover:text-[var(--accent-gold-strong)]">
                        {memory.title}
                      </p>
                    </div>
                    {memory.photo && (
                      <span className="mt-1 inline-flex shrink-0 items-center text-[var(--text-subtle)] group-hover:text-[var(--accent-gold)]">
                        <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="visually-hidden">(includes photo)</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {/* Mobile revisit grid (untruncated pills below the letter card) */}
      <div className="mt-7 px-1 text-center lg:hidden">
        <p className="mb-3 text-[0.72rem] tracking-[0.2em] uppercase text-[var(--text-muted)]">
          Revisit a star
        </p>
        <ul className="flex flex-wrap justify-center gap-2" role="list">
          {config.memories.map((memory, index) => (
            <li key={memory.id}>
              <button
                type="button"
                onClick={() => onOpenMemory(index)}
                className="glass-pill inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-[0.76rem] text-[var(--text-primary)] transition-colors hover:text-[var(--accent-gold-strong)]"
              >
                <span className="font-display tabular-nums text-[0.96rem] text-[var(--accent-gold)]">
                  {index + 1}
                </span>
                <span>{starNames?.[index] ?? memory.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
