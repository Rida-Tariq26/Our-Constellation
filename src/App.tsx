import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import {
  constellationConfig,
  sampleConfigs,
  showModePreviewToggle,
  type ConstellationConfig,
  type ConstellationMode,
} from './config/constellation.config';
import { resolveCustomStarPoints } from './lib/shapes';
import {
  computeSkyChart,
  loadConstellationLines,
  loadStarCatalog,
  type ComputedSkyChart,
} from './lib/astronomy';
import { getAmbientAudioState } from './lib/audio';
import { buildThemeStyle } from './lib/theme';
import { NightSkyBackdrop } from './components/NightSkyBackdrop';
import { IntroScreen } from './components/IntroScreen';
import { ConstellationStage } from './components/ConstellationStage';
import { MemoryDialog } from './components/MemoryDialog';
import { FinalRevealPanel } from './components/FinalRevealPanel';

type ViewPhase = 'intro' | 'exploring' | 'complete';

function readInitialMode(): ConstellationMode {
  if (showModePreviewToggle && typeof window !== 'undefined') {
    const param = new URLSearchParams(window.location.search).get('mode');
    if (param === 'custom' || param === 'sky') return param;
  }
  return constellationConfig.mode;
}

function usePrefersReducedMotion(): boolean {
  const [prefersReduced, setPrefersReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setPrefersReduced(event.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return prefersReduced;
}

export default function App() {
  const [activeMode, setActiveMode] = useState<ConstellationMode>(readInitialMode);
  const activeConfig: ConstellationConfig = useMemo(() => {
    if (!showModePreviewToggle) return constellationConfig;
    return sampleConfigs[activeMode];
  }, [activeMode]);

  const [phase, setPhase] = useState<ViewPhase>('intro');
  const [unlockedCount, setUnlockedCount] = useState<number>(0);
  const [openMemoryIndex, setOpenMemoryIndex] = useState<number | null>(null);
  const [isAdvancingFlow, setIsAdvancingFlow] = useState<boolean>(false);

  // Accessibility: respect system reduced-motion AND offer a manual pause control (WCAG 2.2.2).
  const prefersReducedMotion = usePrefersReducedMotion();
  const [userPausedMotion, setUserPausedMotion] = useState<boolean>(false);
  const motionPaused = prefersReducedMotion || userPausedMotion;

  // Reserved audio hook (no audio plays in this version).
  const ambientAudio = getAmbientAudioState(activeConfig.assets.music);

  // Polite live-region announcement (cleared while modal dialog makes page inert).
  const [announcement, setAnnouncement] = useState<string>('');
  const pendingLineTimerRef = useRef<number | null>(null);

  // Mode 2 lazy-loaded sky state.
  const [skyChart, setSkyChart] = useState<ComputedSkyChart | null>(null);
  const [skyLoading, setSkyLoading] = useState<boolean>(false);
  const [skyError, setSkyError] = useState<string | null>(null);
  const [skyRetryCount, setSkyRetryCount] = useState<number>(0);

  const themeStyle = useMemo(() => buildThemeStyle(activeConfig.theme), [activeConfig.theme]);

  const totalMemories = activeConfig.memories.length;

  // Keep page <title> aligned with recipient and experience phase.
  useEffect(() => {
    const modeLabel =
      activeConfig.mode === 'sky' ? 'The Sky That Night' : 'Our Constellation';
    if (phase === 'complete') {
      document.title = `${activeConfig.recipientName}’s Constellation — Complete | Kindred Web Gifts`;
    } else {
      document.title = `For ${activeConfig.recipientName} — ${modeLabel} | Kindred Web Gifts`;
    }
  }, [activeConfig.mode, activeConfig.recipientName, phase]);

  // Reset journey cleanly whenever the live demo switches mode.
  const switchDemoMode = useCallback((nextMode: ConstellationMode) => {
    if (pendingLineTimerRef.current !== null) {
      window.clearTimeout(pendingLineTimerRef.current);
      pendingLineTimerRef.current = null;
    }
    setActiveMode(nextMode);
    setPhase('intro');
    setUnlockedCount(0);
    setOpenMemoryIndex(null);
    setIsAdvancingFlow(false);
    setAnnouncement('');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('mode', nextMode);
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  // Lazy-load the offline star catalog & constellation lines ONLY in sky mode.
  useEffect(() => {
    if (activeConfig.mode !== 'sky' || !activeConfig.sky) {
      setSkyChart(null);
      setSkyError(null);
      setSkyLoading(false);
      return;
    }

    let cancelled = false;
    const sky = activeConfig.sky;
    setSkyLoading(true);
    setSkyError(null);

    Promise.all([
      loadStarCatalog(activeConfig.assets.starCatalog),
      sky.showConstellationLines !== false
        ? loadConstellationLines(activeConfig.assets.constellationLines).catch((err) => {
            console.warn('[Our Constellation] Continuing without background constellation lines:', err);
            return [];
          })
        : Promise.resolve([]),
    ])
      .then(([catalog, lines]) => {
        if (cancelled) return;
        const chart = computeSkyChart(sky, activeConfig.memories, catalog, lines);
        setSkyChart(chart);
        setSkyLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to load the offline star catalog.';
        setSkyError(message);
        setSkyLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeConfig, skyRetryCount]);

  // Clean up any queued reveal timer on unmount.
  useEffect(() => {
    return () => {
      if (pendingLineTimerRef.current !== null) {
        window.clearTimeout(pendingLineTimerRef.current);
      }
    };
  }, []);

  // Resolve star positions and closing-loop flag for either mode.
  const customLayout = useMemo(
    () => resolveCustomStarPoints(activeConfig.shape, activeConfig.memories),
    [activeConfig.shape, activeConfig.memories]
  );

  const starPoints = useMemo(() => {
    if (activeConfig.mode === 'sky' && skyChart) {
      return skyChart.memoryStars.map((s) => ({ x: s.x, y: s.y }));
    }
    return customLayout.points;
  }, [activeConfig.mode, skyChart, customLayout.points]);

  const starNames = useMemo(() => {
    if (activeConfig.mode === 'sky' && skyChart) {
      return skyChart.memoryStars.map((s) => s.starName);
    }
    return undefined;
  }, [activeConfig.mode, skyChart]);

  const closeLoop =
    activeConfig.mode === 'sky'
      ? Boolean(activeConfig.sky?.closeLoop)
      : customLayout.closeLoop;

  const nextStarIndex =
    phase === 'exploring' && unlockedCount < totalMemories ? unlockedCount : null;

  const handleBegin = useCallback(() => {
    setPhase('exploring');
    setUnlockedCount(0);
    setOpenMemoryIndex(null);
    setIsAdvancingFlow(false);
    setAnnouncement(`Ready. Tap star 1 of ${totalMemories} to begin.`);
  }, [totalMemories]);

  const handleReplay = useCallback(() => {
    if (pendingLineTimerRef.current !== null) {
      window.clearTimeout(pendingLineTimerRef.current);
      pendingLineTimerRef.current = null;
    }
    setOpenMemoryIndex(null);
    setIsAdvancingFlow(false);
    setUnlockedCount(0);
    setPhase('exploring');
    setAnnouncement(`Constellation reset. Tap star 1 of ${totalMemories} to begin again.`);
    window.scrollTo({ top: 0, behavior: motionPaused ? 'auto' : 'smooth' });
  }, [motionPaused, totalMemories]);

  const handleStarTap = useCallback(
    (index: number) => {
      // Already unlocked: revisit cleanly without advancing the chain.
      if (index < unlockedCount) {
        setIsAdvancingFlow(false);
        setOpenMemoryIndex(index);
        return;
      }

      // Next star in sequence: connect the golden line, then open its memory card.
      if (index === unlockedCount) {
        const nextUnlocked = unlockedCount + 1;
        setUnlockedCount(nextUnlocked);
        setIsAdvancingFlow(true);

        // Give the golden line a brief moment to draw smoothly before the card rises.
        const drawLeadMs = motionPaused || index === 0 ? 80 : 520;
        if (pendingLineTimerRef.current !== null) {
          window.clearTimeout(pendingLineTimerRef.current);
        }
        pendingLineTimerRef.current = window.setTimeout(() => {
          setOpenMemoryIndex(index);
          pendingLineTimerRef.current = null;
        }, drawLeadMs);
      }
    },
    [unlockedCount, motionPaused]
  );

  const handleDialogClose = useCallback(() => {
    const justFinished = isAdvancingFlow && unlockedCount >= totalMemories;
    setOpenMemoryIndex(null);
    setIsAdvancingFlow(false);

    if (justFinished) {
      setPhase('complete');
      setAnnouncement(
        `Your constellation is complete. All ${totalMemories} memories are connected.`
      );
    } else if (unlockedCount < totalMemories && phase === 'exploring') {
      setAnnouncement(
        `Connected ${unlockedCount} of ${totalMemories}. Tap star ${unlockedCount + 1} next.`
      );
    }
  }, [isAdvancingFlow, unlockedCount, totalMemories, phase]);

  const handleDialogAdvance = useCallback(() => {
    const wasLast = unlockedCount >= totalMemories;
    setOpenMemoryIndex(null);
    setIsAdvancingFlow(false);

    if (wasLast) {
      setPhase('complete');
      setAnnouncement(
        `Your constellation is complete. All ${totalMemories} memories are connected.`
      );
      return;
    }

    setAnnouncement(
      `Connected ${unlockedCount} of ${totalMemories}. Tap star ${unlockedCount + 1} next.`
    );
  }, [unlockedCount, totalMemories]);

  const activeMemory =
    openMemoryIndex !== null ? activeConfig.memories[openMemoryIndex] ?? null : null;

  const activeStarMeta =
    openMemoryIndex !== null && activeConfig.mode === 'sky' && skyChart
      ? (() => {
          const item = skyChart.memoryStars[openMemoryIndex];
          return item ? { name: item.starName, constellation: item.constellation } : undefined;
        })()
      : undefined;

  return (
    <div style={themeStyle} className="relative flex min-h-svh flex-col text-[var(--text-primary)]">
      <NightSkyBackdrop
        motionPaused={motionPaused}
        density={activeConfig.mode === 'sky' ? 'soft' : 'lush'}
      />

      {/* Top minimal chrome (optional live-demo mode switcher only when enabled) */}
      <header className="relative z-10 flex w-full flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-2 sm:px-6 sm:pt-5">
        <div className="flex items-center gap-2 text-[0.72rem] tracking-[0.2em] uppercase text-[var(--text-muted)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
          <span>Our Constellation</span>
        </div>

        {showModePreviewToggle && (
          <nav aria-label="Experience mode preview">
            <div className="glass-pill inline-flex rounded-full p-1">
              <button
                type="button"
                aria-pressed={activeMode === 'custom'}
                onClick={() => switchDemoMode('custom')}
                className={`min-h-[36px] rounded-full px-3.5 text-[0.7rem] tracking-[0.08em] uppercase transition-colors sm:px-4 ${
                  activeMode === 'custom'
                    ? 'bg-[var(--accent-gold)] font-medium text-[#131726]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Connect the Stars
              </button>
              <button
                type="button"
                aria-pressed={activeMode === 'sky'}
                onClick={() => switchDemoMode('sky')}
                className={`min-h-[36px] rounded-full px-3.5 text-[0.7rem] tracking-[0.08em] uppercase transition-colors sm:px-4 ${
                  activeMode === 'sky'
                    ? 'bg-[var(--accent-gold)] font-medium text-[#131726]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                The Sky That Night
              </button>
            </div>
          </nav>
        )}
      </header>

      <main className="relative z-10 flex flex-1 flex-col justify-center px-4 pb-8 sm:px-6">
        {/* Polite status announcer (never placed inside modal dialog) */}
        <p className="visually-hidden" aria-live="polite" aria-atomic="true">
          {openMemoryIndex === null ? announcement : ''}
        </p>

        {phase === 'intro' ? (
          <IntroScreen config={activeConfig} onBegin={handleBegin} />
        ) : (
          <div className="mx-auto w-full max-w-2xl pt-2 pb-6">
            {/* Quiet progress bar & header */}
            <div className="mb-5 text-center sm:mb-6">
              <p className="text-[0.7rem] tracking-[0.22em] uppercase text-[var(--accent-gold)]/90">
                {phase === 'complete'
                  ? `Constellation for ${activeConfig.recipientName}`
                  : `${unlockedCount} of ${totalMemories} connected`}
              </p>

              {/* Minimal progress filament */}
              <div
                className="mx-auto mt-2.5 h-[2px] w-32 overflow-hidden rounded-full bg-[rgba(255,248,234,0.12)]"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full bg-[var(--accent-gold)] transition-[width] duration-500 ease-out"
                  style={{ width: `${(unlockedCount / Math.max(1, totalMemories)) * 100}%` }}
                />
              </div>

              {phase === 'exploring' && (
                <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
                  {unlockedCount === 0
                    ? activeConfig.promptHint ?? 'Tap the glowing star to trace the first line'
                    : unlockedCount < totalMemories
                      ? 'Tap the next pulsing star—or revisit any glowing star already connected'
                      : 'All stars connected'}
                </p>
              )}
            </div>

            {/* Sky Mode loading / friendly error state */}
            {activeConfig.mode === 'sky' && skyLoading && (
              <div
                role="status"
                className="mx-auto flex aspect-square max-w-[34rem] flex-col items-center justify-center rounded-full border border-[rgba(232,194,122,0.18)] bg-[rgba(15,21,38,0.52)] px-8 text-center"
              >
                <Sparkles className="mb-3 h-6 w-6 text-[var(--accent-gold)]" aria-hidden="true" />
                <p className="font-display text-xl italic text-[var(--text-primary)]">
                  Calculating the sky over {activeConfig.sky?.placeLabel}…
                </p>
                <p className="mt-2 text-xs text-[var(--text-muted)]">
                  Positioning visible stars offline in your browser.
                </p>
              </div>
            )}

            {activeConfig.mode === 'sky' && !skyLoading && skyError && (
              <div
                role="alert"
                className="mx-auto max-w-md rounded-2xl border border-[rgba(228,167,157,0.38)] bg-[rgba(28,22,36,0.92)] px-6 py-7 text-center"
              >
                <AlertCircle
                  className="mx-auto mb-3 h-6 w-6 text-[var(--accent-soft)]"
                  aria-hidden="true"
                />
                <h1 className="font-display text-2xl text-[var(--text-primary)]">
                  We couldn’t load the star chart
                </h1>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-muted)]">
                  {skyError} Make sure the star catalog JSON files exist inside{' '}
                  <code className="rounded bg-[rgba(255,248,234,0.08)] px-1.5 py-0.5 text-xs">
                    /public/data/
                  </code>{' '}
                  with exact lowercase filenames.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSkyRetryCount((n) => n + 1)}
                    className="gold-button inline-flex min-h-[44px] items-center justify-center rounded-full px-5 text-xs font-medium tracking-[0.1em] uppercase"
                  >
                    Try again
                  </button>
                  {showModePreviewToggle && (
                    <button
                      type="button"
                      onClick={() => switchDemoMode('custom')}
                      className="glass-pill inline-flex min-h-[44px] items-center justify-center rounded-full px-5 text-xs tracking-[0.08em] uppercase text-[var(--text-primary)]"
                    >
                      Open Connect the Stars
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Main interactive constellation stage */}
            {(activeConfig.mode === 'custom' || (!skyLoading && !skyError && skyChart)) && (
              <>
                <ConstellationStage
                  mode={activeConfig.mode}
                  memories={activeConfig.memories}
                  starPoints={starPoints}
                  starNames={starNames}
                  closeLoop={closeLoop}
                  unlockedCount={unlockedCount}
                  nextStarIndex={nextStarIndex}
                  isComplete={phase === 'complete'}
                  skyChart={skyChart}
                  motionPaused={motionPaused}
                  onStarTap={handleStarTap}
                />

                {/* Friendly soft note if a configured star was below the horizon */}
                {activeConfig.mode === 'sky' &&
                  skyChart &&
                  skyChart.warnings.length > 0 && (
                    <p
                      role="status"
                      className="mx-auto mt-3 max-w-md text-center text-[0.72rem] leading-relaxed text-[var(--text-muted)]/85"
                    >
                      {skyChart.warnings[0]}
                    </p>
                  )}

                {/* Unlocked quick-revisit strip during exploration */}
                {phase === 'exploring' && unlockedCount > 0 && (
                  <div className="mt-6 text-center">
                    <p className="mb-2 text-[0.68rem] tracking-[0.18em] uppercase text-[var(--text-muted)]/80">
                      Connected memories
                    </p>
                    <ul className="flex flex-wrap justify-center gap-2" role="list">
                      {activeConfig.memories.slice(0, unlockedCount).map((mem, idx) => (
                        <li key={mem.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setIsAdvancingFlow(false);
                              setOpenMemoryIndex(idx);
                            }}
                            className="glass-pill inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-xs text-[var(--text-primary)]/90 transition-colors hover:text-[var(--accent-gold-strong)]"
                          >
                            <span className="font-display text-sm text-[var(--accent-gold)]">
                              {idx + 1}
                            </span>
                            <span className="max-w-[9rem] truncate">
                              {starNames?.[idx] ?? mem.title}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Completion reveal letter + replay */}
                {phase === 'complete' && (
                  <FinalRevealPanel
                    config={activeConfig}
                    skyCaption={activeConfig.mode === 'sky' ? skyChart?.captionText : undefined}
                    starNames={starNames}
                    onReplay={handleReplay}
                    onOpenMemory={(idx) => {
                      setIsAdvancingFlow(false);
                      setOpenMemoryIndex(idx);
                    }}
                  />
                )}
              </>
            )}
          </div>
        )}
      </main>

      {/* Subtle footer with WCAG 2.2.2 Pause/Resume sky motion control & brand mark */}
      <footer className="relative z-10 mt-auto flex flex-wrap items-center justify-between gap-3 px-4 pt-2 pb-5 text-[0.7rem] text-[var(--text-muted)]/80 sm:px-6">
        <div className="flex items-center gap-2">
          {!prefersReducedMotion ? (
            <button
              type="button"
              onClick={() => setUserPausedMotion((prev) => !prev)}
              className="glass-pill inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-[0.68rem] tracking-[0.08em] uppercase text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
            >
              {userPausedMotion ? (
                <>
                  <Play className="h-3 w-3" aria-hidden="true" />
                  <span>Resume motion</span>
                </>
              ) : (
                <>
                  <Pause className="h-3 w-3" aria-hidden="true" />
                  <span>Pause motion</span>
                </>
              )}
            </button>
          ) : (
            <span className="inline-flex min-h-[44px] items-center px-2 text-[0.68rem] tracking-[0.08em] uppercase">
              Reduced motion active
            </span>
          )}

          {phase === 'exploring' && (
            <button
              type="button"
              onClick={handleReplay}
              className="glass-pill inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-[0.68rem] tracking-[0.08em] uppercase text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Replay</span>
            </button>
          )}

          {/* Future audio toggle placeholder (inactive in v1) */}
          {ambientAudio.available && (
            <button
              type="button"
              onClick={ambientAudio.toggle}
              className="glass-pill inline-flex min-h-[44px] items-center rounded-full px-3.5 text-[0.68rem] tracking-[0.08em] uppercase"
            >
              Sound
            </button>
          )}
        </div>

        <p className="tracking-[0.14em] uppercase">Kindred Web Gifts</p>
      </footer>

      {/* Native accessible modal <dialog> for memory cards */}
      <MemoryDialog
        memory={activeMemory}
        memoryIndex={openMemoryIndex ?? 0}
        totalCount={totalMemories}
        unlockedCount={unlockedCount}
        isAdvancingFlow={isAdvancingFlow}
        starMeta={activeStarMeta}
        onClose={handleDialogClose}
        onAdvance={handleDialogAdvance}
        onSelectIndex={(idx) => {
          setIsAdvancingFlow(false);
          setOpenMemoryIndex(idx);
        }}
      />
    </div>
  );
}
