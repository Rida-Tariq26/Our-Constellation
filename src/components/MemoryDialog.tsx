import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ImageOff, Sparkles, X } from 'lucide-react';
import type { MemoryItem } from '../config/constellation.config';

interface MemoryDialogProps {
  memory: MemoryItem | null;
  memoryIndex: number;
  totalCount: number;
  unlockedCount: number;
  /** True when the recipient just unlocked this memory and is advancing forward. */
  isAdvancingFlow: boolean;
  /** Optional real astronomical star name + constellation in sky mode. */
  starMeta?: { name: string; constellation?: string };
  onClose: () => void;
  onAdvance: () => void;
  onSelectIndex: (index: number) => void;
}

let cachedSupportsDisplayTransition: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (cachedSupportsDisplayTransition !== undefined) return cachedSupportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  cachedSupportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return cachedSupportsDisplayTransition;
}

function supportsTopLayerExit(): boolean {
  return Boolean(window.CSS?.supports?.('overlay', 'auto')) && canTransitionDisplay();
}

export function MemoryDialog({
  memory,
  memoryIndex,
  totalCount,
  unlockedCount,
  isAdvancingFlow,
  starMeta,
  onClose,
  onAdvance,
  onSelectIndex,
}: MemoryDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);
  const closingRef = useRef(false);

  const isLastMemory = memoryIndex === totalCount - 1;
  const photoFailed = Boolean(memory?.photo && failedPhotoUrl === memory.photo);

  useEffect(() => {
    setFailedPhotoUrl(null);
  }, [memory?.photo]);

  const animateClose = useCallback(
    async (afterClose: () => void) => {
      const dialog = dialogRef.current;
      if (!dialog || !dialog.open || closingRef.current) {
        afterClose();
        return;
      }

      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!supportsTopLayerExit() && !prefersReduced) {
        closingRef.current = true;
        dialog.setAttribute('data-closing', '');
        const animations = dialog.getAnimations({ subtree: true });
        if (animations.length > 0) {
          await Promise.race([
            Promise.allSettled(animations.map((a) => a.finished)),
            new Promise((resolve) => window.setTimeout(resolve, 420)),
          ]);
        }
        dialog.removeAttribute('data-closing');
        closingRef.current = false;
      }

      if (dialog.open) {
        dialog.close();
      }
      afterClose();
    },
    []
  );

  // Open/close native <dialog> via showModal() so browser provides inert page,
  // focus containment, top layer, Escape/back-gesture dismissal, and focus return.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (memory && !dialog.open) {
      dialog.removeAttribute('data-closing');
      dialog.showModal();
    } else if (!memory && dialog.open) {
      dialog.close();
    }
  }, [memory]);

  // Route native cancel requests (Esc / back gesture) through animated close
  // and provide light-dismiss fallback for browsers without `closedby="any"`.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (event: Event) => {
      event.preventDefault();
      void animateClose(onClose);
    };

    const handleClose = () => {
      // Clear returnValue so stale values never leak across dismissals.
      dialog.returnValue = '';
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);

    let cleanupFallback: (() => void) | undefined;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom;
      };
      let pressedOutside = false;
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e)) {
          void animateClose(onClose);
        }
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupFallback = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
      cleanupFallback?.();
    };
  }, [animateClose, onClose]);

  const handlePhotoError = () => {
    if (!memory?.photo) return;
    console.error(`[Our Constellation] Failed to load memory photo asset: ${memory.photo}`);
    setFailedPhotoUrl(memory.photo);
  };

  const canGoPrev = memoryIndex > 0;
  const canGoNextUnlocked = memoryIndex + 1 < unlockedCount;

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={titleId}
      className="memory-dialog"
      {...({} as Record<string, unknown>)}
    >
      {memory && (
        <div className="flex max-h-[min(92dvh,45rem)] flex-col overflow-hidden">
          {/* Top quiet header row */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[rgba(232,194,122,0.14)] px-5 py-2.5 sm:px-6">
            <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs tracking-[0.16em] uppercase text-[var(--text-muted)]">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold)]" aria-hidden="true" />
              <span>
                Star {memoryIndex + 1} of {totalCount}
              </span>
              {starMeta && (
                <span className="rounded-full border border-[rgba(232,194,122,0.28)] bg-[rgba(232,194,122,0.08)] px-2.5 py-0.5 text-[0.68rem] tracking-[0.12em] text-[var(--accent-gold)]">
                  {starMeta.name}
                  {starMeta.constellation ? ` · ${starMeta.constellation}` : ''}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => void animateClose(onClose)}
              aria-label="Close memory"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[rgba(255,248,234,0.08)] hover:text-[var(--text-primary)]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable middle region (single scrollbar only on very short viewports) */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {/* Optional keepsake photo */}
            {memory.photo && (
              <figure className="px-5 pt-4 sm:px-6">
                {photoFailed ? (
                  <div
                    role="status"
                    className="flex aspect-[16/10] max-h-[17rem] w-full flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-[rgba(232,194,122,0.3)] bg-[rgba(13,18,34,0.72)] px-6 text-center"
                  >
                    <ImageOff className="h-6 w-6 text-[var(--accent-gold)]/75" aria-hidden="true" />
                    <p className="font-display text-lg text-[var(--text-primary)]">
                      This keepsake photo couldn’t be loaded
                    </p>
                    <p className="max-w-xs text-xs leading-relaxed text-[var(--text-muted)]">
                      The memory is still safe right below. Please check that the image file exists in{' '}
                      <code className="rounded bg-[rgba(255,248,234,0.08)] px-1 py-0.5 text-[0.7rem]">
                        /public
                      </code>{' '}
                      with the exact same capitalization.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-[rgba(232,194,122,0.18)] bg-[#0f1526]">
                    <img
                      src={memory.photo}
                      alt={memory.photoAlt ?? memory.title}
                      loading="lazy"
                      decoding="async"
                      onError={handlePhotoError}
                      className="aspect-[16/10] max-h-[17rem] w-full object-cover"
                    />
                  </div>
                )}

                {memory.photoCaption && (
                  <figcaption className="font-display mt-2 text-center text-[0.92rem] italic text-[var(--text-muted)]">
                    {memory.photoCaption}
                  </figcaption>
                )}
              </figure>
            )}

            {/* Memory copy */}
            <div className="px-5 pt-4 pb-5 sm:px-6">
              {memory.dateLabel && (
                <p className="text-[0.72rem] tracking-[0.2em] uppercase text-[var(--accent-gold)]/90">
                  {memory.dateLabel}
                </p>
              )}

              <h1
                id={titleId}
                className="font-display mt-1 text-[clamp(1.65rem,4.8vw,2.1rem)] leading-[1.14] font-normal text-[var(--text-primary)]"
              >
                {memory.title}
              </h1>

              <p className="mt-3 text-[0.95rem] leading-[1.72] text-[var(--text-primary)]/88">
                {memory.text}
              </p>
            </div>
          </div>

          {/* Sticky bottom actions — always visible without scrolling */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[rgba(232,194,122,0.14)] px-5 py-3.5 sm:px-6">
            {!isAdvancingFlow ? (
              <>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!canGoPrev}
                    onClick={() => onSelectIndex(memoryIndex - 1)}
                    aria-label="Previous memory"
                    className="glass-pill inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={!canGoNextUnlocked}
                    onClick={() => onSelectIndex(memoryIndex + 1)}
                    aria-label="Next unlocked memory"
                    className="glass-pill inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <button
                  type="button"
                  autoFocus
                  onClick={() => void animateClose(onClose)}
                  className="gold-button inline-flex min-h-[44px] items-center justify-center rounded-full px-6 text-xs font-medium tracking-[0.12em] uppercase"
                >
                  Back to sky
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void animateClose(onClose)}
                  className="min-h-[44px] rounded-full px-4 text-xs tracking-[0.12em] uppercase text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
                >
                  Close
                </button>

                <button
                  type="button"
                  autoFocus
                  onClick={() => void animateClose(onAdvance)}
                  className="gold-button inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-6 text-xs font-medium tracking-[0.12em] uppercase"
                >
                  <span>{isLastMemory ? 'See our constellation' : 'Next star'}</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
