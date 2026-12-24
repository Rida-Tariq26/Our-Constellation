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
  const hasPhoto = Boolean(memory?.photo);
  const photoFailed = Boolean(memory?.photo && failedPhotoUrl === memory.photo);
  const canGoPrev = memoryIndex > 0;
  const canGoNextUnlocked = memoryIndex + 1 < unlockedCount;

  useEffect(() => {
    setFailedPhotoUrl(null);
  }, [memory?.photo]);

  const animateClose = useCallback(async (afterClose: () => void) => {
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
  }, []);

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

  // ArrowLeft / ArrowRight keyboard navigation when browsing unlocked memories.
  useEffect(() => {
    if (!memory) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === 'ArrowLeft' && canGoPrev && !isAdvancingFlow) {
        event.preventDefault();
        onSelectIndex(memoryIndex - 1);
      } else if (event.key === 'ArrowRight' && canGoNextUnlocked && !isAdvancingFlow) {
        event.preventDefault();
        onSelectIndex(memoryIndex + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [memory, memoryIndex, canGoPrev, canGoNextUnlocked, isAdvancingFlow, onSelectIndex]);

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
      dialog.returnValue = '';
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);

    let cleanupFallback: (() => void) | undefined;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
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

  // Pass newly shipped `closedby` attribute cleanly without TS errors.
  const dialogExtraAttrs = { closedby: 'any' } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      data-has-photo={hasPhoto ? 'true' : 'false'}
      className="memory-dialog"
      {...dialogExtraAttrs}
    >
      {memory && (
        <div className="flex max-h-[min(92dvh,47rem)] flex-col overflow-hidden">
          {/* Top quiet header row */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[rgba(232,194,122,0.16)] px-5 py-2.5 sm:px-6">
            <div className="flex min-w-0 flex-wrap items-center gap-2 text-[0.72rem] tracking-[0.16em] uppercase text-[var(--text-muted)]">
              <Sparkles
                className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold)]"
                aria-hidden="true"
              />
              <span className="tabular-nums">
                Star {memoryIndex + 1} of {totalCount}
              </span>
              {starMeta && (
                <span className="rounded-full border border-[rgba(232,194,122,0.3)] bg-[rgba(232,194,122,0.1)] px-2.5 py-0.5 text-[0.68rem] tracking-[0.1em] text-[var(--accent-gold-strong)]">
                  {starMeta.name}
                  {starMeta.constellation ? ` · ${starMeta.constellation}` : ''}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => void animateClose(onClose)}
              aria-label="Close memory"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[rgba(255,248,234,0.09)] hover:text-[var(--text-primary)]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable middle region */}
          <div className="quiet-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {/* Optional keepsake photo framed like a darkroom print */}
            {memory.photo && (
              <figure className="px-5 pt-4 sm:px-6 sm:pt-5">
                {photoFailed ? (
                  <div
                    role="status"
                    className="flex aspect-[16/10] max-h-[18rem] w-full flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-[rgba(232,194,122,0.34)] bg-[rgba(12,17,32,0.78)] px-6 text-center"
                  >
                    <ImageOff
                      className="h-6 w-6 text-[var(--accent-gold)]"
                      aria-hidden="true"
                    />
                    <p className="font-display text-lg text-[var(--text-primary)]">
                      This keepsake photo couldn’t be loaded
                    </p>
                    <p className="max-w-xs text-xs leading-relaxed text-[var(--text-muted)]">
                      The memory is still safe right below. Please check that the image file exists in{' '}
                      <code className="rounded bg-[rgba(255,248,234,0.09)] px-1 py-0.5 text-[0.7rem]">
                        /public
                      </code>{' '}
                      with the exact same capitalization.
                    </p>
                  </div>
                ) : (
                  <div className="relative overflow-hidden rounded-xl border border-[rgba(232,194,122,0.24)] bg-[#0c1120] p-1.5 shadow-[0_14px_38px_rgba(4,6,14,0.52)]">
                    <div className="overflow-hidden rounded-[0.55rem]">
                      <img
                        src={memory.photo}
                        alt={memory.photoAlt ?? memory.title}
                        loading="lazy"
                        decoding="async"
                        onError={handlePhotoError}
                        className="aspect-[16/10] max-h-[18rem] w-full object-cover"
                      />
                    </div>
                  </div>
                )}

                {memory.photoCaption && (
                  <figcaption className="font-display mt-2.5 text-center text-[0.96rem] italic text-[var(--text-muted)]">
                    {memory.photoCaption}
                  </figcaption>
                )}
              </figure>
            )}

            {/* Memory copy (text-only cards receive keepsake stationery framing) */}
            <div
              className={
                hasPhoto
                  ? 'px-5 pt-4 pb-6 sm:px-6'
                  : 'relative mx-5 my-5 rounded-xl border border-[rgba(232,194,122,0.18)] bg-[rgba(12,17,32,0.46)] px-6 py-7 sm:mx-6 sm:px-8 sm:py-8'
              }
            >
              {!hasPhoto && (
                <>
                  <span className="atlas-corner top-2 left-2 border-t border-l" aria-hidden="true" />
                  <span className="atlas-corner top-2 right-2 border-t border-r" aria-hidden="true" />
                  <span className="atlas-corner bottom-2 left-2 border-b border-l" aria-hidden="true" />
                  <span className="atlas-corner right-2 bottom-2 border-r border-b" aria-hidden="true" />
                </>
              )}

              {memory.dateLabel && (
                <p className="text-[0.72rem] tracking-[0.2em] uppercase text-[var(--accent-gold)]">
                  {memory.dateLabel}
                </p>
              )}

              <h1
                id={titleId}
                className="font-display mt-1.5 text-[clamp(1.7rem,1.45rem+1.2vw,2.2rem)] leading-[1.14] font-normal text-[var(--text-primary)]"
              >
                {memory.title}
              </h1>

              {!hasPhoto && (
                <div
                  className="my-4 flex items-center gap-2.5 opacity-65"
                  aria-hidden="true"
                >
                  <span className="h-1.5 w-1.5 rotate-45 bg-[var(--accent-gold)]" />
                  <span className="h-px w-14 bg-gradient-to-r from-[var(--accent-gold)] to-transparent" />
                </div>
              )}

              <p className="mt-3 text-[0.97rem] leading-[1.78] text-[var(--text-primary)]/92">
                {memory.text}
              </p>
            </div>
          </div>

          {/* Sticky bottom actions — always visible without scrolling */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[rgba(232,194,122,0.16)] px-5 py-3.5 sm:px-6">
            {!isAdvancingFlow ? (
              <>
                <div className="flex items-center gap-2">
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

                  {/* Quiet chapter dot track on wider dialogs */}
                  <div
                    className="ml-1 hidden items-center gap-1.5 sm:flex"
                    aria-hidden="true"
                  >
                    {Array.from({ length: totalCount }, (_, i) => (
                      <span
                        key={i}
                        className={`rounded-full transition-all duration-200 ${
                          i === memoryIndex
                            ? 'h-1.5 w-4 bg-[var(--accent-gold-strong)]'
                            : i < unlockedCount
                              ? 'h-1.5 w-1.5 bg-[rgba(232,194,122,0.5)]'
                              : 'h-1.5 w-1.5 bg-[rgba(255,248,234,0.16)]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  autoFocus
                  onClick={() => void animateClose(onClose)}
                  className="gold-button inline-flex min-h-[44px] items-center justify-center rounded-full px-6 text-[0.74rem] font-semibold tracking-[0.12em] uppercase"
                >
                  Back to sky
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void animateClose(onClose)}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-transparent px-4 text-[0.74rem] tracking-[0.12em] uppercase text-[var(--text-muted)] transition-colors hover:border-[rgba(232,194,122,0.28)] hover:bg-[rgba(255,248,234,0.06)] hover:text-[var(--text-primary)]"
                >
                  Close
                </button>

                <button
                  type="button"
                  autoFocus
                  onClick={() => void animateClose(onAdvance)}
                  className="gold-button inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-6 text-[0.74rem] font-semibold tracking-[0.12em] uppercase"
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
