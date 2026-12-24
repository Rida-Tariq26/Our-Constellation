import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AlertCircle, Compass, Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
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
import { ConstellationSidebar } from './components/ConstellationSidebar';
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

function formatCoordShort(lat: number, lon: number): string {
  const fmt = (v: number, pos: string, neg: string) =>
    `${Math.abs(v).toFixed(2)}°${v >= 0 ? pos : neg}`;
  return `${fmt(lat, 'N', 'S')} · ${fmt(lon, 'E', 'W')}`;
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

  // Interactive Sky Mode layer toggles (synced to activeConfig defaults on mode change).
  const [showConstellationLines, setShowConstellationLines] = useState<boolean>(
    () => activeConfig.sky?.showConstellationLines !== false
  );
  const [showPlanetsAndMoon, setShowPlanetsAndMoon] = useState<boolean>(
    () => activeConfig.sky?.showPlanetsAndMoon !== false
  );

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

  // Progressive View Transitions helper (respects reduced motion & manual pause).
  const runViewTransition = useCallback(
    (update: () => void, focusTargetId?: string) => {
      const doc = document as Document & {
        startViewTransition?: (cb: () => void) => { finished: Promise<void> };
      };
      const focusAfter = () => {
        if (!focusTargetId) return;
        window.requestAnimationFrame(() => {
          document.getElementById(focusTargetId)?.focus({ preventScroll: true });
        });
      };

      if (motionPaused || typeof doc.startViewTransition !== 'function') {
        update();
        focusAfter();
        return;
      }

      const transition = doc.startViewTransition(() => {
        flushSync(update);
      });
      transition.finished.finally(focusAfter);
    },
    [motionPaused]
  );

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

  // Reset sky layer toggles when switching configs.
  useEffect(() => {
    setShowConstellationLines(activeConfig.sky?.showConstellationLines !== false);
    setShowPlanetsAndMoon(activeConfig.sky?.showPlanetsAndMoon !== false);
  }, [activeConfig]);

  // Reset journey cleanly whenever the live demo switches mode.
  const switchDemoMode = useCallback(
    (nextMode: ConstellationMode) => {
      if (nextMode === activeMode && phase === 'intro') return;
      if (pendingLineTimerRef.current !== null) {
        window.clearTimeout(pendingLineTimerRef.current);
        pendingLineTimerRef.current = null;
      }
      runViewTransition(() => {
        setActiveMode(nextMode);
        setPhase('intro');
        setUnlockedCount(0);
        setOpenMemoryIndex(null);
        setIsAdvancingFlow(false);
        setAnnouncement('');
      }, 'view-heading');
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('mode', nextMode);
        window.history.replaceState({}, '', url.toString());
      }
    },
    [activeMode, phase, runViewTransition]
  );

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

  const handleReturnToIntro = useCallback(() => {
    if (pendingLineTimerRef.current !== null) {
      window.clearTimeout(pendingLineTimerRef.current);
      pendingLineTimerRef.current = null;
    }
    runViewTransition(() => {
      setOpenMemoryIndex(null);
      setIsAdvancingFlow(false);
      setPhase('intro');
    }, 'view-heading');
  }, [runViewTransition]);

  const handleBegin = useCallback(() => {
    runViewTransition(() => {
      setPhase('exploring');
      setUnlockedCount(0);
      setOpenMemoryIndex(null);
      setIsAdvancingFlow(false);
      setAnnouncement(`Ready. Tap star 1 of ${totalMemories} to begin.`);
    }, 'view-heading');
  }, [runViewTransition, totalMemories]);

  const handleReplay = useCallback(() => {
    if (pendingLineTimerRef.current !== null) {
      window.clearTimeout(pendingLineTimerRef.current);
      pendingLineTimerRef.current = null;
    }
    runViewTransition(() => {
      setOpenMemoryIndex(null);
      setIsAdvancingFlow(false);
      setUnlockedCount(0);
      setPhase('exploring');
      setAnnouncement(`Constellation reset. Tap star 1 of ${totalMemories} to begin again.`);
    }, 'view-heading');
    window.scrollTo({ top: 0, behavior: motionPaused ? 'auto' : 'smooth' });
  }, [motionPaused, runViewTransition, totalMemories]);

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

        const drawLeadMs = motionPaused || index === 0 ? 90 : 500;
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
      runViewTransition(() => {
        setPhase('complete');
        setAnnouncement(
          `Your constellation is complete. All ${totalMemories} memories are connected.`
        );
      }, 'constellation-complete-title');
    } else if (unlockedCount < totalMemories && phase === 'exploring') {
      setAnnouncement(
        `Connected ${unlockedCount} of ${totalMemories}. Tap star ${unlockedCount + 1} next.`
      );
    }
  }, [isAdvancingFlow, unlockedCount, totalMemories, phase, runViewTransition]);

  const handleDialogAdvance = useCallback(() => {
    const wasLast = unlockedCount >= totalMemories;
    setOpenMemoryIndex(null);
    setIsAdvancingFlow(false);

    if (wasLast) {
      runViewTransition(() => {
        setPhase('complete');
        setAnnouncement(
          `Your constellation is complete. All ${totalMemories} memories are connected.`
        );
      }, 'constellation-complete-title');
      return;
    }

    setAnnouncement(
      `Connected ${unlockedCount} of ${totalMemories}. Tap star ${unlockedCount + 1} next.`
    );
  }, [unlockedCount, totalMemories, runViewTransition]);

  const activeMemory =
    openMemoryIndex !== null ? activeConfig.memories[openMemoryIndex] ?? null : null;

  const activeStarMeta =
    openMemoryIndex !== null && activeConfig.mode === 'sky' && skyChart
      ? (() => {
          const item = skyChart.memoryStars[openMemoryIndex];
          return item ? { name: item.starName, constellation: item.constellation } : undefined;
        })()
      : undefined;

  const plateMetaLeft =
    activeConfig.mode === 'sky' && activeConfig.sky
      ? `Plate II · ${activeConfig.sky.placeLabel}`
      : `Plate I · ${
          activeConfig.shape.preset === 'custom'
            ? 'Custom Constellation'
            : `${activeConfig.shape.preset.charAt(0).toUpperCase()}${activeConfig.shape.preset.slice(1)} Constellation`
        }`;

  const plateMetaRight =
    activeConfig.mode === 'sky' && activeConfig.sky
      ? formatCoordShort(activeConfig.sky.latitude, activeConfig.sky.longitude)
      : `${unlockedCount} / ${totalMemories} lit`;

  return (
    <div style={themeStyle} className="relative flex min-h-svh flex-col text-[var(--text-primary)]">
      <NightSkyBackdrop
        motionPaused={motionPaused}
        density={activeConfig.mode === 'sky' ? 'soft' : 'lush'}
      />

      {/* Minimal refined header bar */}
      <header className="relative z-10 flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-3.5 lg:border-b lg:border-[rgba(232,194,122,0.1)] lg:bg-[rgba(10,14,26,0.28)] lg:px-8 lg:backdrop-blur-sm">
        <div className="flex items-center gap-3">
          {phase !== 'intro' ? (
            <button
              type="button"
              onClick={handleReturnToIntro}
              aria-label="Return to cover for Our Constellation"
              className="group inline-flex min-h-[40px] items-center gap-2 rounded-full pr-2 text-[0.72rem] tracking-[0.2em] uppercase text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
            >
              <Sparkles
                className="h-3.5 w-3.5 text-[var(--accent-gold)] transition-transform duration-200 group-hover:scale-110"
                aria-hidden="true"
              />
              <span>Our Constellation</span>
            </button>
          ) : (
            <div className="inline-flex min-h-[40px] items-center gap-2 text-[0.72rem] tracking-[0.2em] uppercase text-[var(--text-muted)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
              <span>Our Constellation</span>
            </div>
          )}
        </div>

        {/* Center quiet dedication note on wide desktop screens during exploration */}
        {phase !== 'intro' && (
          <p className="hidden items-center gap-2 text-[0.72rem] tracking-[0.14em] uppercase text-[var(--text-subtle)] xl:flex">
            {activeConfig.mode === 'sky' ? (
              <Compass className="h-3.5 w-3.5 text-[var(--accent-gold)]/85" aria-hidden="true" />
            ) : null}
            <span>
              For <span className="font-display text-[0.98rem] normal-case italic tracking-normal text-[var(--text-primary)]">{activeConfig.recipientName}</span>
            </span>
            <span aria-hidden="true" className="text-[rgba(232,194,122,0.45)]">
              ·
            </span>
            <span>
              {activeConfig.mode === 'sky' && activeConfig.sky
                ? activeConfig.sky.placeLabel
                : `Kept by ${activeConfig.senderName}`}
            </span>
          </p>
        )}

        {showModePreviewToggle && (
          <nav aria-label="Experience mode preview">
            <div className="glass-pill inline-flex rounded-full p-1">
              <button
                type="button"
                aria-pressed={activeMode === 'custom'}
                onClick={() => switchDemoMode('custom')}
                className={`min-h-[38px] rounded-full px-3.5 text-[0.69rem] tracking-[0.09em] uppercase transition-colors sm:px-4 ${
                  activeMode === 'custom'
                    ? 'bg-[var(--accent-gold)] font-semibold text-[#111524] shadow-[0_2px_10px_rgba(232,194,122,0.3)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                Connect the Stars
              </button>
              <button
                type="button"
                aria-pressed={activeMode === 'sky'}
                onClick={() => switchDemoMode('sky')}
                className={`min-h-[38px] rounded-full px-3.5 text-[0.69rem] tracking-[0.09em] uppercase transition-colors sm:px-4 ${
                  activeMode === 'sky'
                    ? 'bg-[var(--accent-gold)] font-semibold text-[#111524] shadow-[0_2px_10px_rgba(232,194,122,0.3)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                The Sky That Night
              </button>
            </div>
          </nav>
        )}
      </header>

      <main className="relative z-10 flex flex-1 flex-col justify-center px-4 py-3 sm:px-6 lg:px-8 lg:py-4">
        {/* Polite status announcer (never placed inside modal dialog) */}
        <p className="visually-hidden" aria-live="polite" aria-atomic="true">
          {openMemoryIndex === null ? announcement : ''}
        </p>

        {phase === 'intro' ? (
          <IntroScreen
            config={activeConfig}
            motionPaused={motionPaused}
            onBegin={handleBegin}
          />
        ) : (
          <div className="animate-soft-fade mx-auto w-full max-w-2xl lg:grid lg:max-w-[80rem] lg:grid-cols-[minmax(0,1.22fr)_minmax(22rem,26rem)] lg:items-center lg:gap-8 xl:gap-12">
            {/* Left / Mobile top: Atlas Plate wrapping the interactive ConstellationStage */}
            <div className="atlas-stage-plate">
              {/* Engraved brass corner ticks (desktop atlas plate only) */}
              <span
                className="atlas-corner top-3 left-3 hidden border-t border-l lg:block"
                aria-hidden="true"
              />
              <span
                className="atlas-corner top-3 right-3 hidden border-t border-r lg:block"
                aria-hidden="true"
              />
              <span
                className="atlas-corner bottom-3 left-3 hidden border-b border-l lg:block"
                aria-hidden="true"
              />
              <span
                className="atlas-corner right-3 bottom-3 hidden border-r border-b lg:block"
                aria-hidden="true"
              />

              {/* Responsive plate caption & single semantic <h1> (clean title on mobile, engraved bar on desktop) */}
              <div className="mb-5 text-center sm:mb-6 lg:mb-3 lg:flex lg:items-center lg:justify-between lg:gap-4 lg:border-b lg:border-[rgba(232,194,122,0.12)] lg:pb-2.5 lg:text-start">
                <h1
                  id="view-heading"
                  tabIndex={-1}
                  className="font-display text-[1.16rem] italic text-[var(--text-primary)] outline-none lg:font-body lg:text-[0.7rem] lg:not-italic lg:tracking-[0.18em] lg:uppercase lg:text-[var(--text-muted)]"
                >
                  <span className="lg:hidden">
                    {phase === 'complete'
                      ? `Constellation for ${activeConfig.recipientName}`
                      : `For ${activeConfig.recipientName}`}
                  </span>
                  <span className="hidden lg:inline">{plateMetaLeft}</span>
                </h1>

                <span className="tabular-nums hidden text-[0.7rem] tracking-[0.16em] uppercase text-[var(--accent-gold)] lg:inline">
                  {plateMetaRight}
                </span>

                {/* Mobile progress readout & filament bar */}
                <div className="lg:hidden">
                  <p className="tabular-nums mt-0.5 text-[0.7rem] tracking-[0.2em] uppercase text-[var(--accent-gold)]">
                    {phase === 'complete'
                      ? `${totalMemories} of ${totalMemories} connected`
                      : `${unlockedCount} of ${totalMemories} connected`}
                  </p>

                  <div
                    className="mx-auto mt-2.5 h-[2px] w-32 overflow-hidden rounded-full bg-[rgba(255,248,234,0.14)]"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full bg-[var(--accent-gold)] transition-[width] duration-500 ease-out"
                      style={{ width: `${(unlockedCount / Math.max(1, totalMemories)) * 100}%` }}
                    />
                  </div>

                  {phase === 'exploring' && (
                    <p className="mt-3 text-[0.78rem] leading-relaxed text-[var(--text-muted)]">
                      {unlockedCount === 0
                        ? activeConfig.promptHint ?? 'Tap the glowing star to trace the first line'
                        : unlockedCount < totalMemories
                          ? 'Tap the next pulsing star—or revisit any connected star'
                          : 'All stars connected'}
                    </p>
                  )}
                </div>
              </div>

              {/* Sky Mode loading state */}
              {activeConfig.mode === 'sky' && skyLoading && (
                <div
                  role="status"
                  className="mx-auto flex aspect-square max-w-[32rem] flex-col items-center justify-center rounded-full border border-[rgba(232,194,122,0.24)] bg-[rgba(14,20,36,0.6)] px-8 text-center"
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

              {/* Sky Mode friendly error state */}
              {activeConfig.mode === 'sky' && !skyLoading && skyError && (
                <div
                  role="alert"
                  className="mx-auto max-w-md rounded-2xl border border-[rgba(228,167,157,0.42)] bg-[rgba(26,21,36,0.94)] px-6 py-7 text-center"
                >
                  <AlertCircle
                    className="mx-auto mb-3 h-6 w-6 text-[var(--accent-soft)]"
                    aria-hidden="true"
                  />
                  <h2 className="font-display text-2xl text-[var(--text-primary)]">
                    We couldn’t load the star chart
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-muted)]">
                    {skyError} Make sure the star catalog JSON files exist inside{' '}
                    <code className="rounded bg-[rgba(255,248,234,0.09)] px-1.5 py-0.5 text-xs">
                      /public/data/
                    </code>{' '}
                    with exact lowercase filenames.
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSkyRetryCount((n) => n + 1)}
                      className="gold-button inline-flex min-h-[44px] items-center justify-center rounded-full px-5 text-xs font-semibold tracking-[0.1em] uppercase"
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
                    showConstellationLines={showConstellationLines}
                    showPlanetsAndMoon={showPlanetsAndMoon}
                    onToggleConstellationLines={
                      activeConfig.mode === 'sky'
                        ? () => setShowConstellationLines((prev) => !prev)
                        : undefined
                    }
                    onTogglePlanetsAndMoon={
                      activeConfig.mode === 'sky'
                        ? () => setShowPlanetsAndMoon((prev) => !prev)
                        : undefined
                    }
                    motionPaused={motionPaused}
                    onStarTap={handleStarTap}
                  />

                  {/* Quiet desktop prompt directly beneath Custom Mode stage */}
                  {activeConfig.mode === 'custom' && phase === 'exploring' && (
                    <p className="mt-3 hidden text-center text-[0.76rem] text-[var(--text-muted)] lg:block">
                      {unlockedCount === 0
                        ? activeConfig.promptHint ?? 'Tap the glowing star to trace our first line'
                        : 'Tap the next pulsing star in the sky—or select any chapter in the ledger'}
                    </p>
                  )}

                  {/* Friendly soft note if a configured star was below the horizon */}
                  {activeConfig.mode === 'sky' && skyChart && skyChart.warnings.length > 0 && (
                    <p
                      role="status"
                      className="mx-auto mt-3 max-w-md text-center text-[0.72rem] leading-relaxed text-[var(--text-muted)]"
                    >
                      {skyChart.warnings[0]}
                    </p>
                  )}

                  {/* Mobile unlocked quick-revisit strip (desktop uses the side ledger instead) */}
                  {phase === 'exploring' && unlockedCount > 0 && (
                    <div className="mt-6 text-center lg:hidden">
                      <p className="mb-2 text-[0.7rem] tracking-[0.18em] uppercase text-[var(--text-muted)]">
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
                              className="glass-pill inline-flex min-h-[44px] items-center gap-2 rounded-full px-3.5 text-[0.75rem] text-[var(--text-primary)] transition-colors hover:text-[var(--accent-gold-strong)]"
                            >
                              <span className="font-display tabular-nums text-[0.95rem] text-[var(--accent-gold)]">
                                {idx + 1}
                              </span>
                              <span>{starNames?.[idx] ?? mem.title}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Right / Mobile bottom: Companion Ledger during exploring, Final Reveal Letter on complete */}
            {phase === 'exploring' ? (
              <ConstellationSidebar
                config={activeConfig}
                unlockedCount={unlockedCount}
                nextStarIndex={nextStarIndex}
                starNames={starNames}
                onStarTap={handleStarTap}
                onOpenMemory={(idx) => {
                  setIsAdvancingFlow(false);
                  setOpenMemoryIndex(idx);
                }}
              />
            ) : (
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
          </div>
        )}
      </main>

      {/* Subtle footer with WCAG 2.2.2 Pause/Resume sky motion control & brand mark */}
      <footer className="relative z-10 mt-auto flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[0.72rem] text-[var(--text-muted)] sm:px-6 lg:border-t lg:border-[rgba(232,194,122,0.08)] lg:px-8">
        <div className="flex items-center gap-2">
          {!prefersReducedMotion ? (
            <button
              type="button"
              onClick={() => setUserPausedMotion((prev) => !prev)}
              className="glass-pill inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 text-[0.69rem] tracking-[0.08em] uppercase text-[var(--text-muted)] hover:text-[var(--text-primary)]"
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
            <span className="inline-flex min-h-[40px] items-center px-2 text-[0.69rem] tracking-[0.08em] uppercase text-[var(--text-muted)]">
              Reduced motion active
            </span>
          )}

          {phase === 'exploring' && (
            <button
              type="button"
              onClick={handleReplay}
              className="glass-pill inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 text-[0.69rem] tracking-[0.08em] uppercase text-[var(--text-muted)] hover:text-[var(--text-primary)]"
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
              className="glass-pill inline-flex min-h-[40px] items-center rounded-full px-3.5 text-[0.69rem] tracking-[0.08em] uppercase"
            >
              Sound
            </button>
          )}
        </div>

        <p className="hidden text-[0.68rem] tracking-[0.12em] text-[var(--text-subtle)] lg:block">
          {phase === 'intro'
            ? 'Private digital keepsake · Interactive star chart'
            : 'Arrows step through memories · Esc closes card'}
        </p>

        <p className="tracking-[0.16em] uppercase text-[var(--text-muted)]">Kindred Web Gifts</p>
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
