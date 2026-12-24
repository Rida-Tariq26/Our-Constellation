import { ArrowUpRight, Camera, Lock, Sparkles } from 'lucide-react';
import type { ConstellationConfig } from '../config/constellation.config';

interface ConstellationSidebarProps {
  config: ConstellationConfig;
  unlockedCount: number;
  nextStarIndex: number | null;
  starNames?: string[];
  onStarTap: (index: number) => void;
  onOpenMemory: (index: number) => void;
}

export function ConstellationSidebar({
  config,
  unlockedCount,
  nextStarIndex,
  starNames,
  onStarTap,
  onOpenMemory,
}: ConstellationSidebarProps) {
  const total = config.memories.length;
  const pct = total > 0 ? Math.round((unlockedCount / total) * 100) : 0;
  const nextMemory = nextStarIndex !== null ? config.memories[nextStarIndex] : null;
  const nextStarName = nextStarIndex !== null ? starNames?.[nextStarIndex] : undefined;

  return (
    <aside
      aria-label="Constellation chapters"
      className="observatory-panel hidden min-h-0 flex-col overflow-hidden rounded-[1.6rem] lg:flex lg:max-h-[calc(100svh-10.75rem)]"
    >
      {/* Top dedication & progress meter */}
      <div className="shrink-0 border-b border-[rgba(232,194,122,0.14)] px-6 pt-5 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[0.68rem] tracking-[0.2em] uppercase text-[var(--accent-gold)]">
              {config.mode === 'sky' ? 'The Sky That Night' : 'Connect the Stars'}
            </p>
            <p className="font-display mt-0.5 text-[1.65rem] leading-[1.1] italic text-[var(--text-primary)]">
              For {config.recipientName}
            </p>
          </div>
          <div className="shrink-0 text-end">
            <p className="font-display tabular-nums text-[1.55rem] leading-none text-[var(--accent-gold-strong)]">
              {unlockedCount}
              <span className="text-[1.1rem] text-[var(--text-subtle)]">/{total}</span>
            </p>
            <p className="tabular-nums mt-1 text-[0.66rem] tracking-[0.14em] uppercase text-[var(--text-muted)]">
              {pct}% connected
            </p>
          </div>
        </div>

        {/* Crisp golden progress filament */}
        <div
          className="relative mt-4 h-[3px] w-full overflow-hidden rounded-full bg-[rgba(255,248,234,0.12)]"
          aria-hidden="true"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[var(--accent-gold)] to-[var(--accent-gold-strong)] shadow-[0_0_12px_rgba(246,218,160,0.65)] transition-[width] duration-500 ease-out"
            style={{ width: `${(unlockedCount / Math.max(1, total)) * 100}%` }}
          />
        </div>

        {/* Subtle interactive next-star callout */}
        {nextMemory && nextStarIndex !== null && (
          <button
            type="button"
            onClick={() => onStarTap(nextStarIndex)}
            className="group mt-4 flex w-full items-center justify-between gap-3 rounded-xl border border-[rgba(232,194,122,0.34)] bg-[rgba(232,194,122,0.08)] px-4 py-3 text-start transition-colors hover:border-[rgba(232,194,122,0.62)] hover:bg-[rgba(232,194,122,0.14)]"
          >
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[0.68rem] font-medium tracking-[0.16em] uppercase text-[var(--accent-gold-strong)]">
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Next · Star {nextStarIndex + 1} of {total}
                </span>
              </p>
              <p className="font-display mt-0.5 truncate text-[1.06rem] italic text-[var(--text-primary)]">
                {nextStarName
                  ? `${nextStarName}${nextMemory.dateLabel ? ` · ${nextMemory.dateLabel}` : ''}`
                  : nextMemory.dateLabel
                    ? nextMemory.dateLabel
                    : 'Tap the glowing star in the sky'}
              </p>
            </div>
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[rgba(232,194,122,0.4)] bg-[rgba(12,17,32,0.6)] text-[var(--accent-gold-strong)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
        )}
      </div>

      {/* Scrollable ordered chapter timeline */}
      <div className="quiet-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
        <p className="mb-2.5 px-1 text-[0.68rem] tracking-[0.2em] uppercase text-[var(--text-subtle)]">
          Constellation ledger
        </p>

        <ol className="relative space-y-1">
          {config.memories.map((memory, index) => {
            const isUnlocked = index < unlockedCount;
            const isNext = index === nextStarIndex;
            const starName = starNames?.[index];
            const isLast = index === total - 1;

            return (
              <li key={memory.id} className="relative flex items-stretch gap-3">
                {/* Vertical connector rail */}
                {!isLast && (
                  <span
                    className={`pointer-events-none absolute top-7 bottom-0 left-[0.81rem] w-px ${
                      isUnlocked
                        ? 'bg-gradient-to-b from-[rgba(232,194,122,0.6)] to-[rgba(232,194,122,0.22)]'
                        : 'border-l border-dashed border-[rgba(232,194,122,0.18)]'
                    }`}
                    aria-hidden="true"
                  />
                )}

                {/* Timeline marker node */}
                <span
                  className="relative z-10 mt-3 flex h-[1.65rem] w-[1.65rem] shrink-0 items-center justify-center"
                  aria-hidden="true"
                >
                  {isUnlocked ? (
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent-gold-strong)] shadow-[0_0_10px_rgba(246,218,160,0.85)]" />
                  ) : isNext ? (
                    <span className="flex h-3.5 w-3.5 rotate-45 items-center justify-center border border-[var(--accent-gold-strong)] bg-[rgba(232,194,122,0.26)] shadow-[0_0_10px_rgba(232,194,122,0.5)]" />
                  ) : (
                    <span className="h-2 w-2 rounded-full border border-[rgba(205,192,170,0.42)] bg-[rgba(12,17,32,0.9)]" />
                  )}
                </span>

                {/* Interactive row or calm locked slot */}
                {isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => onOpenMemory(index)}
                    className="group mb-1 flex min-w-0 flex-1 items-start justify-between gap-2.5 rounded-xl border border-transparent px-2.5 py-2 text-start transition-colors hover:border-[rgba(232,194,122,0.28)] hover:bg-[rgba(232,194,122,0.08)]"
                  >
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.68rem] tracking-[0.14em] uppercase text-[var(--accent-gold)]">
                        <span className="tabular-nums">{String(index + 1).padStart(2, '0')}</span>
                        {memory.dateLabel && <span className="text-[var(--text-muted)]">{memory.dateLabel}</span>}
                        {starName && (
                          <span className="rounded-full border border-[rgba(232,194,122,0.26)] bg-[rgba(232,194,122,0.08)] px-1.5 py-[1px] text-[0.62rem] text-[var(--accent-gold-strong)]">
                            {starName}
                          </span>
                        )}
                      </p>
                      <p className="font-display mt-0.5 text-[1.06rem] leading-[1.24] text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-gold-strong)]">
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
                ) : isNext ? (
                  <button
                    type="button"
                    onClick={() => onStarTap(index)}
                    className="group mb-1 flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border border-[rgba(232,194,122,0.24)] bg-[rgba(232,194,122,0.05)] px-2.5 py-2 text-start transition-colors hover:border-[rgba(232,194,122,0.5)] hover:bg-[rgba(232,194,122,0.1)]"
                  >
                    <div className="min-w-0">
                      <p className="tabular-nums text-[0.68rem] tracking-[0.14em] uppercase text-[var(--accent-gold-strong)]">
                        {String(index + 1).padStart(2, '0')} · Ready to connect
                      </p>
                      <p className="font-display mt-0.5 text-[1.02rem] italic text-[var(--text-primary)]">
                        {starName ? starName : 'Tap pulsing star'}
                      </p>
                    </div>
                    <Sparkles
                      className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold)] transition-transform group-hover:scale-110"
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  <div className="mb-1 flex min-w-0 flex-1 items-center justify-between gap-2 px-2.5 py-2">
                    <p className="tabular-nums text-[0.72rem] tracking-[0.1em] text-[var(--text-subtle)]">
                      {String(index + 1).padStart(2, '0')} · Awaiting starlight
                    </p>
                    <Lock className="h-3 w-3 shrink-0 text-[var(--text-subtle)]/75" aria-hidden="true" />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {/* Quiet bottom colophon inside rail */}
      <div className="shrink-0 border-t border-[rgba(232,194,122,0.12)] px-6 py-3 text-[0.7rem] text-[var(--text-muted)]">
        <p className="font-display italic">
          Kept by {config.senderName}
          {config.mode === 'sky' && config.sky ? ` · ${config.sky.placeLabel}` : ''}
        </p>
      </div>
    </aside>
  );
}
