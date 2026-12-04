import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import {
  CASE_CATALOG,
  getCaseBySlug,
  getCaseSlug,
  type CaseItem,
  type CaseStatus,
} from '../data/cases';
import type { ScopeOption } from '../inquiry/validation';
import type { CameraPreset, HoverInfo, WorldScene } from '../scene/WorldScene';
import type { IntroPhaseState, StudioIntroTargets } from '../intro/studioIntro';
import { markIntroPlayed, registerStudioIntroReplay, shouldPlayIntro } from '../intro/shouldPlayIntro';
import {
  detectDeviceCapabilities,
  type DeviceCapabilityAssessment,
  type PerformanceTier,
} from '../perf/deviceTier';
import type { WorldPerfSample } from '../perf/PerfOverlay';
import { CaseLightbox } from '../components/archive/CaseLightbox';
import { IndexGridSheet } from '../components/archive/IndexGridSheet';
import { NavDrawer } from '../components/drawers/NavDrawer';
import { StartDrawer } from '../components/drawers/StartDrawer';
import { StageBackdrop } from '../components/stage/StageBackdrop';
import { StageHudTop } from '../components/stage/StageHudTop';
import { OrbitStageMain, StageHudBottom } from '../components/stage/StageHudBottom';
import { StudioPage } from '../pages/StudioPage';
import { ColophonPage } from '../pages/ColophonPage';
import { LegalPage } from '../pages/LegalPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import {
  buildStageUrl,
  buildWorkUrl,
  normalizePathname,
  parseInitialRoute,
  type ActivePage,
  type StageViewMode,
} from './router';

const PerfOverlay = import.meta.env.DEV ? lazy(() => import('../perf/PerfOverlay')) : null;

type DrawerState =
  | { kind: 'none' }
  | { kind: 'nav' }
  | { kind: 'start'; prefill: string; scopes?: ScopeOption[] };

const DEFAULT_HERO_CASE_ID = 4;
const WEBGL_READY_TIMEOUT_MS = 3000;
const NAV_DIALOG_ID = 'nav-drawer';

export default function App() {
  const capabilitiesRef = useRef<DeviceCapabilityAssessment | null>(null);
  if (!capabilitiesRef.current) {
    capabilitiesRef.current = detectDeviceCapabilities();
  }
  const capabilities = capabilitiesRef.current;

  const initial = useRef(
    parseInitialRoute({
      defaultViewMode: capabilities.defaultToIndex ? 'index' : 'orbit',
    })
  ).current;

  const [activeTier, setActiveTier] = useState<PerformanceTier>(capabilities.tier);
  const activeTierRef = useRef<PerformanceTier>(capabilities.tier);
  const [orbitOptIn, setOrbitOptIn] = useState<boolean>(false);
  const orbitOptInRef = useRef<boolean>(false);
  const [canvasMountKey, setCanvasMountKey] = useState<number>(0);
  const [contextStatus, setContextStatus] = useState<'ok' | 'lost' | 'restored'>('ok');
  const [perfAutoMessage, setPerfAutoMessage] = useState<string | null>(null);
  const [perfSample, setPerfSample] = useState<WorldPerfSample | null>(null);
  const lastRotationDegRef = useRef<number>(0);
  const lastFocalCaseRef = useRef<number>(DEFAULT_HERO_CASE_ID);

  const debugPerfEnabled =
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('debug') === 'perf';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<WorldScene | null>(null);
  const hoverCardRef = useRef<HTMLDivElement | null>(null);
  const returnModeRef = useRef<StageViewMode>(initial.mode);
  const returnPathRef = useRef<string>(buildStageUrl(initial.mode));

  const obsidianVeilRef = useRef<HTMLDivElement | null>(null);
  const headerScrimRef = useRef<HTMLDivElement | null>(null);
  const brandRef = useRef<HTMLAnchorElement | null>(null);
  const brandShaderRef = useRef<HTMLSpanElement | null>(null);
  const brandWrightRef = useRef<HTMLElement | null>(null);
  const hudTopActionsRef = useRef<HTMLElement | null>(null);
  const telemetryPingRef = useRef<HTMLDivElement | null>(null);
  const centerManifestoRef = useRef<HTMLDivElement | null>(null);
  const heroAnnotationsRef = useRef<HTMLDivElement | null>(null);
  const hudBottomRef = useRef<HTMLElement | null>(null);

  const canAutoPlayIntro =
    !capabilities.signals.reducedMotion &&
    capabilities.signals.webgl2 &&
    capabilities.tier !== 'fallback' &&
    initial.page === 'stage' &&
    initial.mode === 'orbit' &&
    initial.projectIndex === null &&
    !initial.startOpen &&
    shouldPlayIntro();

  const shouldAutoPlayInitialIntro = useRef<boolean>(canAutoPlayIntro).current;

  const [introPhase, setIntroPhase] = useState<'waiting' | 'playing' | 'done'>(
    shouldAutoPlayInitialIntro ? 'waiting' : 'done'
  );
  const isIntroPlayingRef = useRef<boolean>(shouldAutoPlayInitialIntro);
  const sharedIntroStateRef = useRef<IntroPhaseState>(
    shouldAutoPlayInitialIntro
      ? { seed: 0, iris: 0, raster: 0, spinFactor: 0, camPull: 0 }
      : { seed: 1, iris: 1, raster: 1, spinFactor: 1, camPull: 1 }
  );
  const pendingReplayRef = useRef<boolean>(false);
  const worldReadyWaiterRef = useRef<((timeoutMs?: number) => Promise<void>) | null>(null);
  const [replayToken, setReplayToken] = useState(0);
  const introCleanupRef = useRef<(() => void) | null>(null);
  const hoverScrambleCancelRef = useRef<(() => void) | null>(null);
  const lastHoverScrambleRef = useRef<number>(0);

  const [activePage, setActivePage] = useState<ActivePage>(initial.page);
  const activePageRef = useRef<ActivePage>(initial.page);
  const [viewMode, setViewMode] = useState<StageViewMode>(initial.mode);
  const viewModeRef = useRef<StageViewMode>(initial.mode);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('HERO');

  const [heroDeparted, setHeroDeparted] = useState(false);
  const [inRings, setInRings] = useState(false);
  const [nearEnd, setNearEnd] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [indexFilter, setIndexFilter] = useState<'ALL' | CaseStatus>('ALL');
  const [focalCaseId, setFocalCaseId] = useState(DEFAULT_HERO_CASE_ID);
  const [orbitAnnouncement, setOrbitAnnouncement] = useState('');
  const [plateUrls, setPlateUrls] = useState<string[]>([]);

  const isFallbackBlocked =
    !capabilities.signals.webgl2 ||
    ((capabilities.tier === 'fallback' || activeTier === 'fallback') && !orbitOptIn);
  const shouldMountOrbitWebGL =
    activePage === 'stage' && viewMode === 'orbit' && !isFallbackBlocked;

  const [sceneStatus, setSceneStatus] = useState<'initializing' | 'ready' | 'fallback'>(
    isFallbackBlocked ? 'fallback' : 'initializing'
  );

  useEffect(() => {
    activeTierRef.current = activeTier;
    orbitOptInRef.current = orbitOptIn;
  }, [activeTier, orbitOptIn]);

  const [dollyCaseId, setDollyCaseId] = useState<number | null>(initial.projectIndex);
  const [dollyArrived, setDollyArrived] = useState<boolean>(initial.projectIndex !== null);
  const dollyArrivedRef = useRef<boolean>(initial.projectIndex !== null);
  const [drawer, setDrawer] = useState<DrawerState>(
    initial.startOpen ? { kind: 'start', prefill: '' } : { kind: 'none' }
  );
  const drawerRef = useRef<DrawerState['kind']>(initial.startOpen ? 'start' : 'none');

  const isOverlayOpen = dollyArrived || drawer.kind !== 'none';
  const isDocRoute = activePage !== 'stage';

  const pushUrl = useCallback((targetUrl: string, replace = false) => {
    const current = `${window.location.pathname}${window.location.search}`;
    if (current === targetUrl) return;
    if (replace) {
      window.history.replaceState(null, '', targetUrl);
    } else {
      window.history.pushState(null, '', targetUrl);
    }
  }, []);

  const syncFromLocation = useCallback(() => {
    const parsed = parseInitialRoute({
      defaultViewMode: capabilities.defaultToIndex ? 'index' : 'orbit',
    });
    setActivePage(parsed.page);
    if (parsed.page === 'stage') {
      setViewMode(parsed.mode);
      returnModeRef.current = parsed.mode;
      if (parsed.projectIndex !== null) {
        setDollyCaseId(parsed.projectIndex);
        setDollyArrived(true);
        worldRef.current?.focusCard(parsed.projectIndex);
      } else {
        setDollyArrived(false);
        setDollyCaseId(null);
        worldRef.current?.unfocusCard();
      }
      if (parsed.startOpen) {
        setDrawer({ kind: 'start', prefill: '' });
      } else {
        setDrawer((prev) => (prev.kind === 'start' ? { kind: 'none' } : prev));
      }
    } else {
      setDollyArrived(false);
      setDollyCaseId(null);
      if (parsed.startOpen) {
        setDrawer({ kind: 'start', prefill: '' });
      } else {
        setDrawer({ kind: 'none' });
      }
    }
  }, [capabilities.defaultToIndex]);

  useEffect(() => {
    window.addEventListener('popstate', syncFromLocation);
    return () => window.removeEventListener('popstate', syncFromLocation);
  }, [syncFromLocation]);

  const ensurePlateThumbnail = useCallback((index: number) => {
    if (worldRef.current) {
      worldRef.current.ensurePlateUrl(index);
      return;
    }
    const item = CASE_CATALOG[index];
    if (!item) return;
    void import('../scene/plateRenderer').then(({ renderCasePlateDataUrl }) => {
      const url = renderCasePlateDataUrl(item, { width: 512, height: 320 });
      setPlateUrls((prev) => {
        if (prev[index]) return prev;
        const next = [...prev];
        next[index] = url;
        return next;
      });
    });
  }, []);

  const launchIntroSequence = useCallback(() => {
    const brandEl = brandRef.current;
    const shaderEl = brandShaderRef.current;
    const wrightEl = brandWrightRef.current;
    if (!brandEl || !shaderEl || !wrightEl || capabilities.signals.reducedMotion) {
      isIntroPlayingRef.current = false;
      setIntroPhase('done');
      worldRef.current?.setIntroPlaying(false);
      return;
    }

    const topControls = hudTopActionsRef.current
      ? (Array.from(hudTopActionsRef.current.children) as HTMLElement[]).filter(
          (el) => window.getComputedStyle(el).display !== 'none'
        )
      : [];

    const bottomElements: HTMLElement[] = [];
    const orbitDockEl = document.querySelector('.hud-bottom__left') as HTMLElement | null;
    if (orbitDockEl && window.getComputedStyle(orbitDockEl).display !== 'none') {
      Array.from(orbitDockEl.children).forEach((child) => {
        bottomElements.push(child as HTMLElement);
      });
    }
    if (hudBottomRef.current) {
      const rightEl = hudBottomRef.current.querySelector('.hud-bottom__right') as HTMLElement | null;
      if (rightEl && window.getComputedStyle(rightEl).display !== 'none') {
        bottomElements.push(rightEl);
      }
    }

    hoverScrambleCancelRef.current?.();
    introCleanupRef.current?.();

    const targets: StudioIntroTargets = {
      obsidianVeilEl: obsidianVeilRef.current,
      brandEl,
      shaderEl,
      wrightEl,
      headerScrimEl: headerScrimRef.current,
      topControls,
      telemetryPingEl: telemetryPingRef.current,
      centerManifestoEl: centerManifestoRef.current,
      heroAnnotationsEl: heroAnnotationsRef.current,
      bottomElements,
      introState: sharedIntroStateRef.current,
      getWorld: () => worldRef.current,
      waitForWorldReady: (timeoutMs = 1800) =>
        worldReadyWaiterRef.current ? worldReadyWaiterRef.current(timeoutMs) : Promise.resolve(),
      onStart: () => {
        markIntroPlayed();
        isIntroPlayingRef.current = true;
        setIntroPhase('playing');
      },
      onHudReady: () => {
        setIntroPhase('done');
        const params = new URLSearchParams(window.location.search);
        if (params.has('intro') || params.has('skip')) {
          params.delete('intro');
          params.delete('skip');
          const nextQuery = params.toString();
          const cleanUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
          window.history.replaceState(null, '', cleanUrl);
        }
      },
      onComplete: () => {
        isIntroPlayingRef.current = false;
        setIntroPhase('done');
        introCleanupRef.current = null;
      },
    };

    let cancelled = false;
    let innerCleanup: (() => void) | null = null;
    introCleanupRef.current = () => {
      cancelled = true;
      innerCleanup?.();
    };

    void import('../intro/studioIntro').then(({ playStudioIntro }) => {
      if (cancelled) return;
      innerCleanup = playStudioIntro(targets);
    });
  }, [capabilities.signals.reducedMotion]);

  // Mount & cleanly dispose Three.js WorldScene strictly when Orbit WebGL view is active
  useEffect(() => {
    if (!shouldMountOrbitWebGL) {
      if (worldRef.current) {
        worldRef.current.dispose();
        worldRef.current = null;
        setCanvasMountKey((k) => k + 1);
      }
      setSceneStatus(isFallbackBlocked ? 'fallback' : 'initializing');
      setPerfSample(null);
      setContextStatus('ok');
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    let sceneReadyFired = false;
    let isBooting = false;
    let worldReadySettled = false;
    const worldReadyResolvers: Array<() => void> = [];
    const resolveWorldWaiters = () => {
      if (worldReadySettled) return;
      worldReadySettled = true;
      worldReadyResolvers.splice(0, worldReadyResolvers.length).forEach((resolve) => resolve());
    };
    let introRafId = 0;
    let contextRestoreTimerId = 0;

    worldReadyWaiterRef.current = (timeoutMs = 1800) => {
      if (disposed || worldReadySettled) return Promise.resolve();
      return new Promise<void>((resolve) => {
        let timerId = 0;
        const done = () => {
          window.clearTimeout(timerId);
          resolve();
        };
        worldReadyResolvers.push(done);
        timerId = window.setTimeout(done, timeoutMs);
      });
    };

    setSceneStatus('initializing');
    const fallbackTimerId = window.setTimeout(() => {
      if (disposed || sceneReadyFired) return;
      setSceneStatus('fallback');
      resolveWorldWaiters();
      if (isIntroPlayingRef.current) {
        isIntroPlayingRef.current = false;
        setIntroPhase('done');
      }
    }, WEBGL_READY_TIMEOUT_MS);

    const bootOrbitScene = async () => {
      if (disposed || worldRef.current || isBooting) return;
      isBooting = true;
      try {
        const { WorldScene: WorldSceneCtor } = await import('../scene/WorldScene');
        if (disposed || worldRef.current) return;
        const sceneTier = activeTierRef.current === 'full' ? 'full' : 'lite';
        const playIntroInitially = Boolean(isIntroPlayingRef.current);
        const world = new WorldSceneCtor(canvas, {
          tier: sceneTier,
          reducedMotion: capabilities.signals.reducedMotion,
          initialRotationDeg: lastRotationDegRef.current,
          initialFocalCaseIndex: lastFocalCaseRef.current,
          playIntroInitially,
          introState: sharedIntroStateRef.current,
          onPerfSample: debugPerfEnabled ? (sample) => setPerfSample(sample) : undefined,
          onPerfTierChange: (nextTier, reason) => {
            if (disposed) return;
            if (nextTier === 'lite') {
              activeTierRef.current = 'lite';
              setActiveTier('lite');
              setPerfAutoMessage('Adjusted 3D resolution to maintain smooth responsiveness.');
            } else {
              const userExplicitlyRequestedOrbit =
                orbitOptInRef.current || initial.explicitViewMode === 'orbit';
              if (userExplicitlyRequestedOrbit) {
                setPerfAutoMessage(
                  `Elevated frame times detected (${reason}) — Switch to Index for 60 FPS scrolling.`
                );
              } else {
                activeTierRef.current = 'fallback';
                orbitOptInRef.current = false;
                setActiveTier('fallback');
                setOrbitOptIn(false);
                setPerfAutoMessage(
                  `Switched out of 3D mode (${reason}) to keep scrolling responsive.`
                );
              }
            }
          },
          onContextStatus: (status) => {
            if (disposed) return;
            window.clearTimeout(contextRestoreTimerId);
            setContextStatus(status);
            if (status === 'restored') {
              contextRestoreTimerId = window.setTimeout(() => {
                setContextStatus('ok');
              }, 2600);
            }
          },
          onTelemetry: (t) => {
            canvas.dataset.alt = t.camAltitude.toFixed(1);
            canvas.dataset.rot = t.rotationDeg.toFixed(1);
            canvas.dataset.view = t.inRings ? 'SANCTUARY' : 'HERO';
            lastRotationDegRef.current = t.rotationDeg;
            lastFocalCaseRef.current = t.activeIndex;
            const departed = t.inRings || t.scrollP > 0.08;
            setHeroDeparted((prev) => (prev !== departed ? departed : prev));
            setFocalCaseId((prev) => (prev !== t.activeIndex ? t.activeIndex : prev));
            setInRings((prev) => (prev !== t.inRings ? t.inRings : prev));
            setNearEnd((prev) => (prev !== t.nearEnd ? t.nearEnd : prev));
          },
          onHoverChange: (info) => {
            setHoverInfo(info);
            const card = hoverCardRef.current;
            if (card && info) {
              const pad = 18;
              const x = info.x + pad + 276 > window.innerWidth ? info.x - 286 : info.x + pad;
              const y = info.y + pad + 82 > window.innerHeight ? info.y - 90 : info.y + pad;
              card.style.transform = `translate3d(${x}px, ${y}px, 0)`;
            }
          },
          onSelectCardStart: (index) => {
            returnModeRef.current = viewModeRef.current;
            returnPathRef.current = buildStageUrl(viewModeRef.current);
            worldRef.current?.ensurePlateUrl(index);
            setDollyCaseId(index);
            setDollyArrived(false);
          },
          onDollyArrived: (index) => {
            worldRef.current?.ensurePlateUrl(index);
            setDollyCaseId(index);
            setDollyArrived(true);
            const item = CASE_CATALOG[index];
            if (item) {
              pushUrl(buildWorkUrl(getCaseSlug(item), returnModeRef.current));
            }
          },
          onPlatesReady: (urls) => setPlateUrls(urls),
          onSceneReady: () => {
            if (disposed || sceneReadyFired) return;
            sceneReadyFired = true;
            window.clearTimeout(fallbackTimerId);
            setSceneStatus('ready');
          },
        });

        if (initial.projectIndex !== null && initial.page === 'stage') {
          world.ensurePlateUrl(initial.projectIndex);
          world.focusCard(initial.projectIndex);
        }

        world.setIntroPlaying(isIntroPlayingRef.current);
        world.setViewMode(viewModeRef.current);
        world.setExternalPaused(
          drawerRef.current !== 'none' || dollyArrivedRef.current || activePageRef.current !== 'stage'
        );
        worldRef.current = world;
        void world.waitUntilReady(1600).then(() => {
          if (!disposed) resolveWorldWaiters();
        });
      } catch {
        sceneReadyFired = true;
        window.clearTimeout(fallbackTimerId);
        setSceneStatus('fallback');
        isIntroPlayingRef.current = false;
        setIntroPhase('done');
        resolveWorldWaiters();
      } finally {
        isBooting = false;
      }
    };

    // Always boot WebGL immediately so initial entry intro has compiled shaders & hydrated plates
    // ready before the obsidian veil lifts, and refreshes show all rings on frame 1 with zero fade lag.
    void bootOrbitScene();

    if (shouldAutoPlayInitialIntro && isIntroPlayingRef.current) {
      introRafId = requestAnimationFrame(() => {
        if (!disposed) {
          launchIntroSequence();
        }
      });
    }

    return () => {
      disposed = true;
      worldReadyWaiterRef.current = null;
      resolveWorldWaiters();
      cancelAnimationFrame(introRafId);
      window.clearTimeout(fallbackTimerId);
      window.clearTimeout(contextRestoreTimerId);
      hoverScrambleCancelRef.current?.();
      introCleanupRef.current?.();
      introCleanupRef.current = null;
      worldRef.current?.dispose();
      worldRef.current = null;
    };
  }, [
    capabilities.signals.reducedMotion,
    debugPerfEnabled,
    initial.explicitViewMode,
    initial.page,
    initial.projectIndex,
    isFallbackBlocked,
    launchIntroSequence,
    pushUrl,
    shouldAutoPlayInitialIntro,
    shouldMountOrbitWebGL,
  ]);

  const filteredIndexCount =
    indexFilter === 'ALL'
      ? CASE_CATALOG.length
      : CASE_CATALOG.filter((item) => item.status === indexFilter).length;
  const archiveFilterLabel =
    indexFilter === 'ALL'
      ? 'ALL'
      : indexFilter === 'production'
        ? 'PRODUCTION'
        : indexFilter === 'lab'
          ? 'LAB // R&D'
          : 'SPEC // WIP';
  const indexTelemetryText = `${String(filteredIndexCount).padStart(2, '0')} ENTRIES · FILTER: ${archiveFilterLabel}`;

  useEffect(() => {
    viewModeRef.current = viewMode;
    worldRef.current?.setViewMode(viewMode);
  }, [viewMode]);

  useEffect(() => {
    activePageRef.current = activePage;
    dollyArrivedRef.current = dollyArrived;
    drawerRef.current = drawer.kind;
    worldRef.current?.setExternalPaused(drawer.kind !== 'none' || dollyArrived || isDocRoute);
  }, [activePage, dollyArrived, drawer.kind, isDocRoute]);

  const handleCloseDolly = useCallback(() => {
    setDollyArrived(false);
    setDollyCaseId(null);
    worldRef.current?.unfocusCard();
    const p = window.location.pathname;
    if (p.startsWith('/work/') || p.startsWith('/project/')) {
      pushUrl(returnPathRef.current || buildStageUrl(returnModeRef.current));
    }
  }, [pushUrl]);

  useEffect(() => {
    if (dollyCaseId === null || dollyArrived) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleCloseDolly();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dollyCaseId, dollyArrived, handleCloseDolly]);

  const handleStepDolly = useCallback(
    (nextIndex: number) => {
      ensurePlateThumbnail(nextIndex);
      setDollyCaseId(nextIndex);
      worldRef.current?.focusCard(nextIndex);
      const item = CASE_CATALOG[nextIndex];
      if (item) {
        pushUrl(buildWorkUrl(getCaseSlug(item), returnModeRef.current), true);
      }
    },
    [ensurePlateThumbnail, pushUrl]
  );

  const handleSelectCase = useCallback(
    (index: number, immediate = false) => {
      const fromIndex = viewModeRef.current === 'index';
      const currentMode: StageViewMode = fromIndex ? 'index' : 'orbit';
      returnModeRef.current = currentMode;
      returnPathRef.current = activePage === 'studio' ? '/studio' : buildStageUrl(currentMode);

      const item = CASE_CATALOG[index];
      const world = worldRef.current;
      ensurePlateThumbnail(index);

      if (immediate || fromIndex || activePage === 'studio' || !world) {
        setActivePage('stage');
        setDollyCaseId(index);
        setDollyArrived(true);
        world?.focusCard(index);
        if (item) pushUrl(buildWorkUrl(getCaseSlug(item), currentMode));
      } else {
        setActivePage('stage');
        setViewMode('orbit');
        setDollyCaseId(index);
        setDollyArrived(false);
        world.setViewMode('orbit');
        world.focusCard(index);
      }
    },
    [activePage, ensurePlateThumbnail, pushUrl]
  );

  const handleOrbitKeyboardStep = useCallback(
    (delta: number, verticalDir?: -1 | 1) => {
      const total = CASE_CATALOG.length;
      const nextIdx = (((focalCaseId + delta) % total) + total) % total;
      const nextItem = CASE_CATALOG[nextIdx];
      setHoverInfo(null);
      setFocalCaseId(nextIdx);
      worldRef.current?.stepOrbitByKeyboard(nextIdx, delta >= 0 ? 0.36 : -0.36);

      if (verticalDir === 1) {
        worldRef.current?.transitionToView('SANCTUARY');
        setCameraPreset('SANCTUARY');
      } else if (verticalDir === -1) {
        worldRef.current?.transitionToView('HERO');
        setCameraPreset('HERO');
      }

      if (nextItem) {
        const tierLabel = verticalDir
          ? verticalDir > 0
            ? ' — Sanctuary ring view'
            : ' — Overhead ring aperture'
          : '';
        setOrbitAnnouncement(
          `Focused case ${nextIdx + 1} of ${total}: ${nextItem.title}, ${nextItem.industry}, ${nextItem.year}${tierLabel}. Press Enter to inspect.`
        );
      }
    },
    [focalCaseId]
  );

  const openStartDrawer = useCallback(
    (prefill = '', scopes?: ScopeOption[]) => {
      if (
        !window.location.pathname.startsWith('/start') &&
        !window.location.pathname.startsWith('/contact')
      ) {
        returnPathRef.current =
          activePage === 'stage' ? buildStageUrl(viewMode) : `/${activePage}`;
      }
      setDrawer({ kind: 'start', prefill, scopes });
      pushUrl('/start');
    },
    [activePage, pushUrl, viewMode]
  );

  const closeStartDrawer = useCallback(() => {
    setDrawer({ kind: 'none' });
    const p = window.location.pathname;
    const hasModalParam = new URLSearchParams(window.location.search).get('modal') === 'start';
    if (p === '/start' || p === '/contact' || hasModalParam) {
      pushUrl(returnPathRef.current || buildStageUrl(returnModeRef.current));
    }
  }, [pushUrl]);

  const navigateTo = useCallback(
    (targetUrl: string) => {
      setDrawer({ kind: 'none' });
      const parsedUrl = new URL(targetUrl, window.location.origin);
      const clean = normalizePathname(parsedUrl.pathname);
      const viewParam = parsedUrl.searchParams.get('view');

      if (clean === '/' || clean === '/index') {
        const nextMode: StageViewMode =
          clean === '/index' || viewParam === 'index' ? 'index' : 'orbit';
        setActivePage('stage');
        setViewMode(nextMode);
        returnModeRef.current = nextMode;
        handleCloseDolly();
        pushUrl(buildStageUrl(nextMode));
      } else if (clean === '/studio') {
        setDollyArrived(false);
        setDollyCaseId(null);
        setActivePage('studio');
        pushUrl('/studio');
      } else if (clean === '/colophon') {
        setDollyArrived(false);
        setDollyCaseId(null);
        setActivePage('colophon');
        pushUrl('/colophon');
      } else if (clean === '/privacy') {
        setDollyArrived(false);
        setDollyCaseId(null);
        setActivePage('privacy');
        pushUrl('/privacy');
      } else if (clean === '/terms') {
        setDollyArrived(false);
        setDollyCaseId(null);
        setActivePage('terms');
        pushUrl('/terms');
      } else if (clean === '/start' || clean === '/contact') {
        openStartDrawer('');
      } else if (clean.startsWith('/work/') || clean.startsWith('/project/')) {
        const prefix = clean.startsWith('/work/') ? '/work/' : '/project/';
        const found = getCaseBySlug(clean.slice(prefix.length));
        if (found) {
          handleSelectCase(found.id);
        } else {
          setActivePage('not-found');
          pushUrl(clean);
        }
      } else {
        setActivePage('not-found');
        pushUrl(clean);
      }
    },
    [handleCloseDolly, handleSelectCase, openStartDrawer, pushUrl]
  );

  const scrollToTrack = (target: 'top' | 'rings') => {
    setDrawer({ kind: 'none' });
    setActivePage('stage');
    setViewMode('orbit');
    returnModeRef.current = 'orbit';
    handleCloseDolly();
    setCameraPreset(target === 'rings' ? 'SANCTUARY' : 'HERO');
    worldRef.current?.jumpToScrollFraction(target === 'rings' ? 0.58 : 0);
    pushUrl(buildStageUrl('orbit'));
  };

  const handleCameraPreset = (preset: CameraPreset) => {
    setDrawer({ kind: 'none' });
    setActivePage('stage');
    setViewMode('orbit');
    returnModeRef.current = 'orbit';
    handleCloseDolly();
    setCameraPreset(preset);
    worldRef.current?.setCameraPreset(preset);
    pushUrl(buildStageUrl('orbit'));
  };

  const handleReplayStudioIntro = useCallback(() => {
    const world = worldRef.current;
    introCleanupRef.current?.();
    introCleanupRef.current = null;
    hoverScrambleCancelRef.current?.();

    setDrawer({ kind: 'none' });
    setDollyArrived(false);
    setDollyCaseId(null);
    setActivePage('stage');
    setViewMode('orbit');
    returnModeRef.current = 'orbit';
    setCameraPreset('HERO');
    world?.setViewMode('orbit');
    world?.setExternalPaused(false);
    world?.prepareIntroReplay();

    isIntroPlayingRef.current = !capabilities.signals.reducedMotion && shouldMountOrbitWebGL;
    pendingReplayRef.current = !capabilities.signals.reducedMotion && shouldMountOrbitWebGL;
    setIntroPhase(capabilities.signals.reducedMotion || !shouldMountOrbitWebGL ? 'done' : 'waiting');
    setReplayToken((n) => n + 1);
    pushUrl(buildStageUrl('orbit'));
  }, [capabilities.signals.reducedMotion, pushUrl, shouldMountOrbitWebGL]);

  useEffect(() => {
    registerStudioIntroReplay(handleReplayStudioIntro);
    return () => registerStudioIntroReplay(null);
  }, [handleReplayStudioIntro]);

  useEffect(() => {
    if (!pendingReplayRef.current || isDocRoute || viewMode !== 'orbit' || drawer.kind !== 'none') {
      return;
    }
    pendingReplayRef.current = false;
    const rafId = requestAnimationFrame(() => {
      launchIntroSequence();
    });
    return () => cancelAnimationFrame(rafId);
  }, [drawer.kind, introPhase, isDocRoute, launchIntroSequence, replayToken, viewMode]);

  const handleBrandMouseEnter = () => {
    if (isIntroPlayingRef.current || capabilities.signals.reducedMotion) return;
    const now = performance.now();
    if (now - lastHoverScrambleRef.current < 320) return;
    lastHoverScrambleRef.current = now;

    const shaderEl = brandShaderRef.current;
    const wrightEl = brandWrightRef.current;
    if (!shaderEl || !wrightEl) return;

    hoverScrambleCancelRef.current?.();
    let cancelled = false;
    let cancelShader = () => {};
    let cancelWright = () => {};
    hoverScrambleCancelRef.current = () => {
      cancelled = true;
      cancelShader();
      cancelWright();
    };
    void import('../intro/decryptText').then(({ decryptText }) => {
      if (cancelled) return;
      cancelShader = decryptText(shaderEl, 'Shader', 180, 0);
      cancelWright = decryptText(wrightEl, 'wright', 240, 0);
    });
  };

  const handleOptIntoOrbit = useCallback(() => {
    orbitOptInRef.current = true;
    setOrbitOptIn(true);
    setPerfAutoMessage(null);
    if (capabilities.signals.webgl2 && activeTierRef.current === 'fallback') {
      activeTierRef.current = 'lite';
      setActiveTier('lite');
    }
  }, [capabilities.signals.webgl2]);

  const handleTryOrbit = useCallback(() => {
    handleOptIntoOrbit();
    navigateTo(buildStageUrl('orbit'));
  }, [handleOptIntoOrbit, navigateTo]);

  const handleBrandClick = (e: ReactMouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (isIntroPlayingRef.current) return;

    if (activePage !== 'stage' || viewMode === 'index') {
      navigateTo(buildStageUrl('orbit'));
      worldRef.current?.returnToZero();
      return;
    }

    setDrawer({ kind: 'none' });
    setDollyArrived(false);
    setDollyCaseId(null);
    setCameraPreset('HERO');
    worldRef.current?.returnToZero();
    pushUrl(buildStageUrl('orbit'));
  };

  const handleSkipToContent = (e: ReactMouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const mainEl = document.getElementById('main-content');
    if (mainEl) {
      mainEl.focus({ preventScroll: false });
      mainEl.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  };

  const activePreviewItem: CaseItem =
    hoverInfo?.caseItem ?? CASE_CATALOG[focalCaseId] ?? CASE_CATALOG[0];

  const isHeroChromeActive =
    !isDocRoute && !heroDeparted && viewMode === 'orbit' && dollyCaseId === null;
  const showSanctuaryScrim =
    !isDocRoute && inRings && viewMode === 'orbit' && dollyCaseId === null;

  const appIntroClass = [
    introPhase === 'waiting'
      ? 'is-intro-waiting is-intro-locked'
      : introPhase === 'playing'
        ? 'is-intro-locked'
        : '',
    sceneStatus === 'fallback' ? 'is-webgl-fallback' : '',
  ]
    .filter(Boolean)
    .join(' ') || undefined;

  const indexOrbitNote = (() => {
    if (!capabilities.signals.webgl2) {
      return 'WebGL2 is unavailable in this browser — showing full interactive Index archive.';
    }
    if (perfAutoMessage) {
      return perfAutoMessage;
    }
    if (capabilities.tier === 'fallback') {
      return 'Lightweight Index active to honor reduced-motion, Save-Data, or constrained device settings.';
    }
    if (capabilities.isMobileOrTouch) {
      return 'Showing responsive Index on mobile & touch for fast scrolling.';
    }
    return null;
  })();

  const orbitFallbackReason = (() => {
    if (viewMode !== 'orbit' || activePage !== 'stage') return null;
    if (!capabilities.signals.webgl2) {
      return 'WebGL2 graphics acceleration is unavailable here. Explore every case study smoothly in the Index archive.';
    }
    if (perfAutoMessage && activeTier === 'fallback' && !orbitOptIn) {
      return perfAutoMessage;
    }
    if (isFallbackBlocked || sceneStatus === 'fallback') {
      if (capabilities.signals.reducedMotion) {
        return '3D Orbit is paused to respect your Reduced Motion preference.';
      }
      if (capabilities.signals.saveData || capabilities.signals.reducedData) {
        return '3D Orbit is paused to honor Data Saver / reduced-data preferences.';
      }
      return '3D Orbit is paused by default on this constrained device profile.';
    }
    return null;
  })();

  return (
    <div className={appIntroClass}>
      <a href="#main-content" className="skip-link" onClick={handleSkipToContent}>
        Skip to content
      </a>

      <StageBackdrop
        obsidianVeilRef={obsidianVeilRef}
        canvasRef={canvasRef}
        shouldRenderCanvas={shouldMountOrbitWebGL}
        canvasMountKey={canvasMountKey}
        telemetryPingRef={telemetryPingRef}
        hoverCardRef={hoverCardRef}
        showSanctuaryScrim={showSanctuaryScrim}
        isDocRoute={isDocRoute}
        viewMode={viewMode}
        isOverlayOpen={isOverlayOpen}
        dollyCaseId={dollyCaseId}
        hoverInfo={hoverInfo}
      />

      <StageHudTop
        headerScrimRef={headerScrimRef}
        brandRef={brandRef}
        brandShaderRef={brandShaderRef}
        brandWrightRef={brandWrightRef}
        hudTopActionsRef={hudTopActionsRef}
        activePage={activePage}
        viewMode={viewMode}
        navOpen={drawer.kind === 'nav'}
        navDialogId={NAV_DIALOG_ID}
        onBrandMouseEnter={handleBrandMouseEnter}
        onBrandClick={handleBrandClick}
        onNavigate={navigateTo}
        onOptIntoOrbit={handleOptIntoOrbit}
        onOpenStart={() => openStartDrawer('')}
        onOpenNav={() => setDrawer({ kind: 'nav' })}
      />

      {activePage === 'stage' && viewMode === 'orbit' && (
        <>
          <OrbitStageMain
            centerManifestoRef={centerManifestoRef}
            heroAnnotationsRef={heroAnnotationsRef}
            isHeroChromeActive={isHeroChromeActive}
            inRings={inRings}
            nearEnd={nearEnd}
            plateUrls={plateUrls}
            dollyCaseId={dollyCaseId}
            activePreviewItem={activePreviewItem}
            hoverInfo={hoverInfo}
            orbitAnnouncement={orbitAnnouncement}
            orbitFallbackReason={orbitFallbackReason}
            canTryOrbit={capabilities.canOptIntoOrbit}
            contextStatus={contextStatus}
            onTryOrbit={handleTryOrbit}
            onSwitchToIndex={() => navigateTo(buildStageUrl('index'))}
            onSelectCase={handleSelectCase}
            onKeyboardStep={handleOrbitKeyboardStep}
            onScrollTrack={scrollToTrack}
          />
          <StageHudBottom hudBottomRef={hudBottomRef} />
        </>
      )}

      {activePage === 'stage' && viewMode === 'index' && (
        <IndexGridSheet
          plateUrls={plateUrls}
          filter={indexFilter}
          onFilterChange={setIndexFilter}
          onSelect={handleSelectCase}
          onEnsurePlate={ensurePlateThumbnail}
          telemetryText={indexTelemetryText}
          orbitNote={indexOrbitNote}
          canTryOrbit={capabilities.canOptIntoOrbit}
          onTryOrbit={handleTryOrbit}
        />
      )}

      {activePage === 'studio' && (
        <StudioPage
          returnMode={returnModeRef.current}
          onNavigate={navigateTo}
          onOpenStart={(prefill) => openStartDrawer(prefill ?? '')}
          onSelectCaseBySlug={(slug) => {
            const found = getCaseBySlug(slug);
            if (found) handleSelectCase(found.id);
          }}
        />
      )}

      {activePage === 'colophon' && (
        <ColophonPage returnMode={returnModeRef.current} onNavigate={navigateTo} />
      )}
      {activePage === 'privacy' && (
        <LegalPage kind="privacy" returnMode={returnModeRef.current} onNavigate={navigateTo} />
      )}
      {activePage === 'terms' && (
        <LegalPage kind="terms" returnMode={returnModeRef.current} onNavigate={navigateTo} />
      )}
      {activePage === 'not-found' && (
        <NotFoundPage onReinitialize={() => navigateTo(buildStageUrl('orbit'))} />
      )}

      {dollyCaseId !== null && dollyArrived && (
        <CaseLightbox
          caseIndex={dollyCaseId}
          plateUrls={plateUrls}
          onClose={handleCloseDolly}
          onChangeIndex={handleStepDolly}
          onEnquire={(prefill, scopes) => {
            setDollyArrived(false);
            setDollyCaseId(null);
            worldRef.current?.unfocusCard();
            openStartDrawer(prefill, scopes);
          }}
        />
      )}

      <NavDrawer
        id={NAV_DIALOG_ID}
        isOpen={drawer.kind === 'nav'}
        activePage={activePage}
        viewMode={viewMode}
        isSpecFilterActive={indexFilter === 'spec'}
        isStartOpen={drawer.kind === 'start'}
        activePreset={cameraPreset}
        onClose={() => setDrawer({ kind: 'none' })}
        onSelectWork={() => {
          setIndexFilter('ALL');
          handleTryOrbit();
        }}
        onSelectSpecArchive={() => {
          setIndexFilter('spec');
          navigateTo(buildStageUrl('index'));
        }}
        onNavigate={navigateTo}
        onOpenStart={() => openStartDrawer('')}
        onCameraPreset={(preset) => {
          handleOptIntoOrbit();
          handleCameraPreset(preset);
        }}
        onReplayIntro={() => {
          handleOptIntoOrbit();
          handleReplayStudioIntro();
        }}
      />

      {drawer.kind === 'start' && (
        <StartDrawer
          prefillNote={drawer.prefill}
          prefillScopes={drawer.scopes}
          onClose={closeStartDrawer}
        />
      )}

      {import.meta.env.DEV && debugPerfEnabled && PerfOverlay && (
        <Suspense fallback={null}>
          <PerfOverlay
            capabilities={capabilities}
            activeTier={activeTier}
            viewMode={viewMode}
            sample={perfSample}
          />
        </Suspense>
      )}
    </div>
  );
}
