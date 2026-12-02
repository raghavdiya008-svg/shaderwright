import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CASE_CATALOG,
  formatCaseBadge,
  getCaseBySlug,
  getCaseSlug,
  type CaseItem,
  type CaseStatus,
} from './data/cases';
import { WorldScene, type CameraPreset, type HoverInfo } from './scene/WorldScene';
import { CaseLightbox, IndexGridSheet } from './components/Overlays';
import { NavDrawer } from './components/NavDrawer';
import { StartDrawer } from './components/StartDrawer';
import { StudioPage } from './pages/StudioPage';
import { ColophonPage } from './pages/ColophonPage';
import { LegalPage } from './pages/LegalPage';
import { NotFoundPage } from './pages/NotFoundPage';

type DrawerState =
  | { kind: 'none' }
  | { kind: 'nav' }
  | { kind: 'start'; prefill: string };

type ActivePage = 'stage' | 'studio' | 'colophon' | 'privacy' | 'terms' | 'not-found';

function normalizePathname(raw: string): string {
  if (!raw || raw === '/index.html') return '/';
  const trimmed = raw.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

function parseInitialRoute() {
  const path = normalizePathname(window.location.pathname);
  const params = new URLSearchParams(window.location.search);
  const modalStart = params.get('modal') === 'start';

  let page: ActivePage = 'stage';
  let mode: 'orbit' | 'index' = 'orbit';
  let projectIndex: number | null = null;
  let startOpen = modalStart;

  if (path === '/' || path === '/index') {
    page = 'stage';
    mode = path === '/index' ? 'index' : 'orbit';
  } else if (path === '/start' || path === '/contact') {
    page = 'stage';
    startOpen = true;
  } else if (path === '/studio') {
    page = 'studio';
  } else if (path === '/colophon') {
    page = 'colophon';
  } else if (path === '/privacy') {
    page = 'privacy';
  } else if (path === '/terms') {
    page = 'terms';
  } else if (path.startsWith('/project/')) {
    const slug = path.slice('/project/'.length);
    const match = getCaseBySlug(slug);
    if (match) {
      projectIndex = match.id;
    } else {
      page = 'not-found';
    }
  } else {
    page = 'not-found';
  }

  return { page, mode, projectIndex, startOpen };
}

export default function App() {
  const initial = useRef(parseInitialRoute()).current;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<WorldScene | null>(null);
  const hoverCardRef = useRef<HTMLDivElement | null>(null);
  const returnPathRef = useRef<string>(initial.mode === 'index' ? '/index' : '/');

  const [activePage, setActivePage] = useState<ActivePage>(initial.page);
  const [viewMode, setViewMode] = useState<'orbit' | 'index'>(initial.mode);
  const viewModeRef = useRef<'orbit' | 'index'>(initial.mode);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('HERO');

  const [heroDeparted, setHeroDeparted] = useState(false);
  const [inRings, setInRings] = useState(false);
  const [nearEnd, setNearEnd] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [indexFilter, setIndexFilter] = useState<'ALL' | CaseStatus>('ALL');
  const [focalCaseId, setFocalCaseId] = useState(0);
  const [plateUrls, setPlateUrls] = useState<string[]>([]);

  // Active case clicked in WebGL or loaded via /project/[slug]
  const [dollyCaseId, setDollyCaseId] = useState<number | null>(initial.projectIndex);
  const [dollyArrived, setDollyArrived] = useState<boolean>(initial.projectIndex !== null);
  const [drawer, setDrawer] = useState<DrawerState>(
    initial.startOpen ? { kind: 'start', prefill: '' } : { kind: 'none' }
  );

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
    const parsed = parseInitialRoute();
    setActivePage(parsed.page);
    if (parsed.page === 'stage') {
      setViewMode(parsed.mode);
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
  }, []);

  useEffect(() => {
    window.addEventListener('popstate', syncFromLocation);
    return () => window.removeEventListener('popstate', syncFromLocation);
  }, [syncFromLocation]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const world = new WorldScene(canvas, {
      onTelemetry: (t) => {
        canvas.dataset.alt = t.camAltitude.toFixed(1);
        canvas.dataset.rot = t.rotationDeg.toFixed(1);
        canvas.dataset.view = t.inRings ? 'SANCTUARY' : 'HERO';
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
        returnPathRef.current = viewModeRef.current === 'index' ? '/index' : '/';
        setDollyCaseId(index);
        setDollyArrived(false);
      },
      onDollyArrived: (index) => {
        setDollyCaseId(index);
        setDollyArrived(true);
        const item = CASE_CATALOG[index];
        if (item) {
          pushUrl(`/project/${getCaseSlug(item)}`);
        }
      },
      onPlatesReady: (urls) => setPlateUrls(urls),
    });

    if (initial.projectIndex !== null) {
      world.focusCard(initial.projectIndex);
    }

    worldRef.current = world;
    return () => {
      world.dispose();
      worldRef.current = null;
    };
  }, [initial.projectIndex, pushUrl]);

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
    worldRef.current?.setExternalPaused(drawer.kind !== 'none' || isDocRoute);
  }, [drawer.kind, isDocRoute]);

  const handleCloseDolly = useCallback(() => {
    setDollyArrived(false);
    setDollyCaseId(null);
    worldRef.current?.unfocusCard();
    if (window.location.pathname.startsWith('/project/')) {
      pushUrl(returnPathRef.current || '/');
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
      setDollyCaseId(nextIndex);
      worldRef.current?.focusCard(nextIndex);
      const item = CASE_CATALOG[nextIndex];
      if (item) {
        pushUrl(`/project/${getCaseSlug(item)}`, true);
      }
    },
    [pushUrl]
  );

  const handleSelectCase = useCallback(
    (index: number) => {
      const fromIndex = viewModeRef.current === 'index' || activePage === 'studio';
      returnPathRef.current = activePage === 'studio' ? '/studio' : fromIndex ? '/index' : '/';
      const item = CASE_CATALOG[index];

      if (fromIndex) {
        setActivePage('stage');
        setDollyCaseId(index);
        setDollyArrived(true);
        worldRef.current?.focusCard(index);
        if (item) pushUrl(`/project/${getCaseSlug(item)}`);
      } else {
        setActivePage('stage');
        setViewMode('orbit');
        setDollyCaseId(index);
        setDollyArrived(false);
        worldRef.current?.setViewMode('orbit');
        worldRef.current?.focusCard(index);
      }
    },
    [activePage, pushUrl]
  );

  const navigateTo = useCallback(
    (targetPath: string) => {
      setDrawer({ kind: 'none' });
      const clean = normalizePathname(targetPath);
      if (clean === '/') {
        setActivePage('stage');
        setViewMode('orbit');
        handleCloseDolly();
        pushUrl('/');
      } else if (clean === '/index') {
        setActivePage('stage');
        setViewMode('index');
        setDollyArrived(false);
        setDollyCaseId(null);
        worldRef.current?.unfocusCard();
        pushUrl('/index');
      } else if (clean === '/studio') {
        setActivePage('studio');
        pushUrl('/studio');
      } else if (clean === '/colophon') {
        setActivePage('colophon');
        pushUrl('/colophon');
      } else if (clean === '/privacy') {
        setActivePage('privacy');
        pushUrl('/privacy');
      } else if (clean === '/terms') {
        setActivePage('terms');
        pushUrl('/terms');
      } else if (clean === '/start') {
        if (activePage !== 'stage') {
          returnPathRef.current = `/${activePage}`;
        } else {
          returnPathRef.current = viewMode === 'index' ? '/index' : '/';
        }
        setDrawer({ kind: 'start', prefill: '' });
        pushUrl('/start');
      } else {
        setActivePage('not-found');
        pushUrl(clean);
      }
    },
    [activePage, handleCloseDolly, pushUrl, viewMode]
  );

  const openStartDrawer = useCallback(
    (prefill = '') => {
      if (!window.location.pathname.startsWith('/start')) {
        returnPathRef.current =
          activePage === 'stage'
            ? viewMode === 'index'
              ? '/index'
              : '/'
            : `/${activePage}`;
      }
      setDrawer({ kind: 'start', prefill });
      pushUrl('/start');
    },
    [activePage, pushUrl, viewMode]
  );

  const closeStartDrawer = useCallback(() => {
    setDrawer({ kind: 'none' });
    const p = window.location.pathname;
    const hasModalParam = new URLSearchParams(window.location.search).get('modal') === 'start';
    if (p === '/start' || p === '/contact' || hasModalParam) {
      pushUrl(returnPathRef.current || '/');
    }
  }, [pushUrl]);

  const scrollToTrack = (target: 'top' | 'rings') => {
    setDrawer({ kind: 'none' });
    setActivePage('stage');
    setViewMode('orbit');
    handleCloseDolly();
    setCameraPreset(target === 'rings' ? 'SANCTUARY' : 'HERO');
    worldRef.current?.jumpToScrollFraction(target === 'rings' ? 0.58 : 0);
    pushUrl('/');
  };

  const handleCameraPreset = (preset: CameraPreset) => {
    setDrawer({ kind: 'none' });
    setActivePage('stage');
    setViewMode('orbit');
    handleCloseDolly();
    setCameraPreset(preset);
    worldRef.current?.setCameraPreset(preset);
    pushUrl('/');
  };

  const activePreviewItem: CaseItem =
    hoverInfo?.caseItem ??
    CASE_CATALOG[focalCaseId] ??
    CASE_CATALOG[0];

  const isHeroChromeActive =
    !isDocRoute && !heroDeparted && viewMode === 'orbit' && dollyCaseId === null;
  const showSanctuaryScrim =
    !isDocRoute && inRings && viewMode === 'orbit' && dollyCaseId === null;

  return (
    <>
      <div className="stage-shell">
        {/* Layer 1: Scaled Center Manifesto Lockup behind transparent WebGL canvas */}
        <div
          className={`center-manifesto${isHeroChromeActive ? '' : ' is-departed'}`}
          aria-hidden={!isHeroChromeActive}
        >
          <h1 className="center-manifesto__title">
            <span className="center-manifesto__primary">We&apos;re Shaderwright.</span>
            <span className="center-manifesto__secondary">A web studio.</span>
          </h1>
          <p className="center-manifesto__caption">[ 2026 // DIRECT ENGINEERING ]</p>
        </div>

        {/* Layer 2: Transparent WebGL 3D Aperture Stage */}
        <canvas
          ref={canvasRef}
          className="webgl-stage"
          aria-label="Shaderwright interactive 3D case rings"
        />
      </div>

      {/* Layer 3: Top Protective Scrim in Sanctuary Mode preventing card bleed behind header */}
      <div
        className={`sanctuary-top-scrim${showSanctuaryScrim ? ' is-active' : ''}`}
        aria-hidden="true"
      />

      {/* Native scroll runway collapsed cleanly when viewing Editorial Index */}
      <div
        className={`scroll-track${viewMode === 'index' || isDocRoute ? ' is-collapsed' : ''}`}
        aria-hidden="true"
      />

      {/* Architectural Top HUD Bar (shown on stage views) */}
      {!isDocRoute && (
        <>
          <div className="header-scrim" aria-hidden="true" />
          <header className="hud-top">
            <div className="hud-top__left">
              <a
                href="/"
                className="brand"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToTrack('top');
                }}
              >
                Shader<em>wright</em>
              </a>
            </div>

            <div className="hud-top__actions">
              <div className="mode-tablist" role="tablist" aria-label="View mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'orbit'}
                  className="mode-tab"
                  onClick={() => navigateTo('/')}
                >
                  Orbit
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'index'}
                  className="mode-tab"
                  onClick={() => navigateTo('/index')}
                >
                  Index
                </button>
              </div>

              <button
                type="button"
                className="arch-btn arch-btn--primary hud-cta-btn"
                onClick={() => openStartDrawer('')}
              >
                Start Project ↗
              </button>

              <button
                type="button"
                className="arch-btn"
                onClick={() => setDrawer({ kind: 'nav' })}
              >
                Menu
              </button>
            </div>
          </header>
        </>
      )}

      {activePage === 'stage' && (
        <main>
          {/* Architecturally Anchored Side Margin Rails */}
          <div
            className={`hero-annotations${isHeroChromeActive ? '' : ' is-departed'}`}
            aria-hidden={!isHeroChromeActive}
          >
            <div className="hero-note hero-note--left">
              <div className="hero-note__index">[ 01 // PRACTICE ]</div>
              <p className="hero-note__copy">
                Independent web studio engineering WebGL sites, product launches, and tactile
                interactive systems.
              </p>
            </div>
            <div className="hero-note hero-note--right">
              <div className="hero-note__index">[ 02 // EXECUTION ]</div>
              <p className="hero-note__copy">
                First shader sketch to shipped production code. Direct engineering, zero handoffs.
              </p>
            </div>
          </div>

          {/* Dual-Mode Editorial Monospace Archive Ledger */}
          {viewMode === 'index' && (
            <IndexGridSheet
              plateUrls={plateUrls}
              filter={indexFilter}
              onFilterChange={setIndexFilter}
              onSelect={handleSelectCase}
              telemetryText={indexTelemetryText}
            />
          )}
        </main>
      )}

      {activePage === 'studio' && (
        <StudioPage
          onNavigate={navigateTo}
          onOpenStart={(prefill) => openStartDrawer(prefill ?? '')}
          onSelectCaseBySlug={(slug) => {
            const found = getCaseBySlug(slug);
            if (found) handleSelectCase(found.id);
          }}
        />
      )}

      {activePage === 'colophon' && <ColophonPage onNavigate={navigateTo} />}
      {activePage === 'privacy' && <LegalPage kind="privacy" onNavigate={navigateTo} />}
      {activePage === 'terms' && <LegalPage kind="terms" onNavigate={navigateTo} />}
      {activePage === 'not-found' && <NotFoundPage onReinitialize={() => navigateTo('/')} />}

      {/* Architectural Bottom Chrome + Persistent Active Preview Module (Orbit Mode Only) */}
      {!isDocRoute && viewMode === 'orbit' && (
        <>
          <div className={`bottom-scrim${inRings ? ' is-active' : ''}`} aria-hidden="true" />
          <footer className="hud-bottom">
          <div className="hud-bottom__left">
            {plateUrls.length > 0 && dollyCaseId === null && (
              <button
                type="button"
                className="spec-inspector"
                onClick={() => handleSelectCase(activePreviewItem.id)}
                aria-label={`Inspect ${activePreviewItem.title}`}
              >
                <img
                  className="spec-inspector__thumb"
                  src={plateUrls[activePreviewItem.id]}
                  alt=""
                />
                <div className="spec-inspector__body">
                  <div className="spec-inspector__top">
                    <span className="spec-inspector__idx">
                      {formatCaseBadge(activePreviewItem, CASE_CATALOG.length)}
                    </span>
                    <span>
                      {activePreviewItem.year} · {hoverInfo ? 'FOCUS // LOCK' : 'DIAL // SYNC'}
                    </span>
                  </div>
                  <div className="spec-inspector__title">{activePreviewItem.title}</div>
                  <div className="spec-inspector__industry">{activePreviewItem.industry}</div>
                  <div className="spec-inspector__stack">{activePreviewItem.stack.join(' • ')}</div>
                </div>
              </button>
            )}

            {dollyCaseId === null && (
              <button
                type="button"
                className="scroll-cue"
                onClick={() => scrollToTrack(nearEnd ? 'top' : 'rings')}
              >
                {inRings
                  ? 'Drag any ring to spin · Hover to tilt · Click to dolly into case'
                  : '↓ Scroll down to dive into sanctuary · Drag any ring to orbit'}
              </button>
            )}
          </div>

          <div className="hud-bottom__right">
            <span className="socials-caption">Visit our socials:</span>
            <div className="social-row">
              <a
                href="https://github.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="arch-btn"
              >
                → GitHub
              </a>
              <a
                href="https://x.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="arch-btn"
              >
                → X
              </a>
              <a
                href="https://instagram.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="arch-btn"
              >
                → Instagram
              </a>
            </div>
          </div>
        </footer>
        </>
      )}

      {/* Magnetic Hover Cursor Tooltip (Orbit Mode Only) */}
      <div
        ref={hoverCardRef}
        className={`hover-card${!isDocRoute && viewMode === 'orbit' && hoverInfo && !isOverlayOpen && dollyCaseId === null ? ' is-visible' : ''}`}
        aria-hidden={isDocRoute || viewMode !== 'orbit' || !hoverInfo || isOverlayOpen || dollyCaseId !== null}
      >
        {hoverInfo && (
          <div className="hover-card__meta">
            <div className="hover-card__num">
              {formatCaseBadge(hoverInfo.caseItem, CASE_CATALOG.length)} ·{' '}
              {hoverInfo.caseItem.industry}
            </div>
            <div className="hover-card__title">{hoverInfo.caseItem.title}</div>
            <div className="hover-card__line">{hoverInfo.caseItem.line}</div>
          </div>
        )}
      </div>

      {/* Dynamic Case Study View (/project/[slug]) */}
      {dollyCaseId !== null && dollyArrived && (
        <CaseLightbox
          caseIndex={dollyCaseId}
          plateUrls={plateUrls}
          onClose={handleCloseDolly}
          onChangeIndex={handleStepDolly}
          onEnquire={(prefill) => {
            setDollyArrived(false);
            setDollyCaseId(null);
            worldRef.current?.unfocusCard();
            openStartDrawer(prefill);
          }}
        />
      )}

      {drawer.kind === 'nav' && (
        <NavDrawer
          activePreset={cameraPreset}
          onClose={() => setDrawer({ kind: 'none' })}
          onSelectOrbit={() => navigateTo('/')}
          onSelectIndex={() => navigateTo('/index')}
          onSelectSpecArchive={() => {
            setIndexFilter('spec');
            navigateTo('/index');
          }}
          onNavigate={navigateTo}
          onOpenStart={() => openStartDrawer('')}
          onCameraPreset={handleCameraPreset}
        />
      )}

      {drawer.kind === 'start' && (
        <StartDrawer prefillNote={drawer.prefill} onClose={closeStartDrawer} />
      )}
    </>
  );
}
