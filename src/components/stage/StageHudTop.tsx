import {
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type RefObject,
} from 'react';
import type { ActivePage, StageViewMode } from '../../app/router';
import { buildStageUrl } from '../../app/router';

interface StageHudTopProps {
  headerScrimRef: RefObject<HTMLDivElement>;
  brandRef: RefObject<HTMLAnchorElement>;
  brandShaderRef: RefObject<HTMLSpanElement>;
  brandWrightRef: RefObject<HTMLElement>;
  hudTopActionsRef: RefObject<HTMLElement>;
  activePage: ActivePage;
  viewMode: StageViewMode;
  navOpen: boolean;
  navDialogId: string;
  onBrandMouseEnter: () => void;
  onBrandClick: (e: ReactMouseEvent<HTMLAnchorElement>) => void;
  onNavigate: (path: string) => void;
  onOptIntoOrbit?: () => void;
  onOpenStart: () => void;
  onOpenNav: () => void;
}

export function StageHudTop({
  headerScrimRef,
  brandRef,
  brandShaderRef,
  brandWrightRef,
  hudTopActionsRef,
  activePage,
  viewMode,
  navOpen,
  navDialogId,
  onBrandMouseEnter,
  onBrandClick,
  onNavigate,
  onOptIntoOrbit,
  onOpenStart,
  onOpenNav,
}: StageHudTopProps) {
  const orbitTabRef = useRef<HTMLButtonElement | null>(null);
  const indexTabRef = useRef<HTMLButtonElement | null>(null);

  const isStage = activePage === 'stage';
  const showHeaderPrimaryCta = activePage !== 'studio';

  const handleTabKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>, mode: StageViewMode) => {
    if (
      e.key !== 'ArrowRight' &&
      e.key !== 'ArrowLeft' &&
      e.key !== 'Home' &&
      e.key !== 'End'
    ) {
      return;
    }
    e.preventDefault();
    const targetMode: StageViewMode =
      e.key === 'Home'
        ? 'orbit'
        : e.key === 'End'
          ? 'index'
          : mode === 'orbit'
            ? 'index'
            : 'orbit';

    const targetRef = targetMode === 'orbit' ? orbitTabRef : indexTabRef;
    if (targetMode === 'orbit') onOptIntoOrbit?.();
    onNavigate(buildStageUrl(targetMode));
    targetRef.current?.focus();
  };

  return (
    <>
      <div ref={headerScrimRef} className="header-scrim" aria-hidden="true" />
      <header className="hud-top">
        <div className="hud-top__left">
          <a
            ref={brandRef}
            href={buildStageUrl('orbit')}
            className="brand"
            aria-label="Shaderwright home"
            onMouseEnter={onBrandMouseEnter}
            onClick={onBrandClick}
          >
            <span ref={brandShaderRef} className="brand__shader">
              Shader
            </span>
            <em ref={brandWrightRef} className="brand__wright">
              wright
            </em>
          </a>
        </div>

        <nav ref={hudTopActionsRef} className="hud-top__actions" aria-label="Primary">
          <div className="mode-tablist" role="tablist" aria-label="Work view mode">
            <button
              ref={orbitTabRef}
              type="button"
              role="tab"
              aria-selected={isStage && viewMode === 'orbit'}
              tabIndex={!isStage || viewMode === 'orbit' ? 0 : -1}
              className="mode-tab"
              onClick={() => {
                onOptIntoOrbit?.();
                onNavigate(buildStageUrl('orbit'));
              }}
              onKeyDown={(e) => handleTabKeyDown(e, 'orbit')}
            >
              Orbit
            </button>
            <button
              ref={indexTabRef}
              type="button"
              role="tab"
              aria-selected={isStage && viewMode === 'index'}
              tabIndex={isStage && viewMode === 'index' ? 0 : -1}
              className="mode-tab"
              onClick={() => onNavigate(buildStageUrl('index'))}
              onKeyDown={(e) => handleTabKeyDown(e, 'index')}
            >
              Index
            </button>
          </div>

          {showHeaderPrimaryCta && (
            <button
              type="button"
              className="arch-btn arch-btn--primary hud-cta-btn"
              onClick={onOpenStart}
            >
              Start Project ↗
            </button>
          )}

          <button
            type="button"
            className="arch-btn hud-menu-btn"
            aria-expanded={navOpen}
            aria-controls={navDialogId}
            aria-haspopup="dialog"
            onClick={onOpenNav}
          >
            Menu
          </button>
        </nav>
      </header>
    </>
  );
}
