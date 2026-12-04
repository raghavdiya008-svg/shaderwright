import type { KeyboardEvent as ReactKeyboardEvent, RefObject } from 'react';
import { CASE_CATALOG, formatCaseBadge, type CaseItem } from '../../data/cases';
import type { HoverInfo } from '../../scene/WorldScene';

interface OrbitStageMainProps {
  centerManifestoRef: RefObject<HTMLDivElement>;
  heroAnnotationsRef: RefObject<HTMLDivElement>;
  isHeroChromeActive: boolean;
  inRings: boolean;
  nearEnd: boolean;
  plateUrls: string[];
  dollyCaseId: number | null;
  activePreviewItem: CaseItem;
  hoverInfo: HoverInfo | null;
  orbitAnnouncement: string;
  orbitFallbackReason?: string | null;
  canTryOrbit?: boolean;
  contextStatus?: 'ok' | 'lost' | 'restored';
  onTryOrbit?: () => void;
  onSwitchToIndex?: () => void;
  onSelectCase: (index: number, immediate?: boolean) => void;
  onKeyboardStep: (delta: number, verticalDir?: -1 | 1) => void;
  onScrollTrack: (target: 'top' | 'rings') => void;
}

function getRingTierForCase(caseId: number): number {
  if (caseId < 8) return 1;
  if (caseId < 17) return 2;
  if (caseId < 26) return 3;
  return 4;
}

export function OrbitStageMain({
  centerManifestoRef,
  heroAnnotationsRef,
  isHeroChromeActive,
  inRings,
  nearEnd,
  plateUrls,
  dollyCaseId,
  activePreviewItem,
  hoverInfo,
  orbitAnnouncement,
  orbitFallbackReason,
  canTryOrbit,
  contextStatus = 'ok',
  onTryOrbit,
  onSwitchToIndex,
  onSelectCase,
  onKeyboardStep,
  onScrollTrack,
}: OrbitStageMainProps) {
  const handleInspectorKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onKeyboardStep(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onKeyboardStep(-1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onKeyboardStep(9, 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      onKeyboardStep(-9, -1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      onKeyboardStep(-activePreviewItem.id);
    } else if (e.key === 'End') {
      e.preventDefault();
      onKeyboardStep(CASE_CATALOG.length - 1 - activePreviewItem.id);
    }
  };

  return (
    <main id="main-content" tabIndex={-1} aria-label="Shaderwright 3D Work Showcase">
      {/* Center Manifesto Lockup */}
      <div
        ref={centerManifestoRef}
        className={`center-manifesto${isHeroChromeActive ? '' : ' is-departed'}`}
      >
        <h1 className="center-manifesto__title">
          <span className="center-manifesto__primary">We&apos;re Shaderwright.</span>
          <span className="center-manifesto__secondary">A web studio.</span>
        </h1>
        <p className="center-manifesto__caption">
          [ {new Date().getFullYear()} // DIRECT ENGINEERING ]
        </p>

        {orbitFallbackReason && (
          <div className="orbit-fallback-card" role="region" aria-label="3D view paused notice">
            <p className="orbit-fallback-card__copy">{orbitFallbackReason}</p>
            <div className="orbit-fallback-card__actions">
              {onSwitchToIndex && (
                <button type="button" className="arch-btn" onClick={onSwitchToIndex}>
                  Open Index Archive →
                </button>
              )}
              {canTryOrbit && onTryOrbit && (
                <button type="button" className="arch-btn" onClick={onTryOrbit}>
                  Try the Orbit view
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {contextStatus !== 'ok' && (
        <div className="webgl-status-banner" role="status" aria-live="polite">
          <span>
            {contextStatus === 'lost'
              ? '3D graphics context interrupted — recovering…'
              : '3D graphics context restored cleanly.'}
          </span>
          {contextStatus === 'lost' && onSwitchToIndex && (
            <button type="button" className="arch-btn" onClick={onSwitchToIndex}>
              Switch to Index
            </button>
          )}
        </div>
      )}

      {/* Framing Annotations */}
      <div
        ref={heroAnnotationsRef}
        className={`hero-annotations${isHeroChromeActive ? '' : ' is-departed'}`}
        aria-hidden={!isHeroChromeActive}
      >
        <div className="hero-note hero-note--left">
          <div className="hero-note__index">[ 01 // PRACTICE ]</div>
          <p className="hero-note__copy">
            Independent web studio engineering WebGL sites, product launches, and tactile interactive
            systems.
          </p>
        </div>
        <div className="hero-note hero-note--right">
          <div className="hero-note__index">[ 02 // EXECUTION ]</div>
          <p className="hero-note__copy">
            First shader sketch to shipped production code. Direct engineering, zero handoffs.
          </p>
        </div>
      </div>

      {/* Screen-reader live announcement when rotating or selecting Orbit rings via keyboard */}
      <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {orbitAnnouncement}
      </div>

      {/* Accessible mirror of all 36 canvas thumbnails rendered on 3D rings */}
      <section className="visually-hidden" aria-label="3D ring project thumbnails">
        <h2>Project Plates Rendered in Orbit</h2>
        <ul>
          {CASE_CATALOG.map((item) => (
            <li key={item.id}>
              Ring {getRingTierForCase(item.id)}, Case {String(item.id + 1).padStart(2, '0')} of{' '}
              {CASE_CATALOG.length}: {item.title} ({item.industry}, {item.year}) —{' '}
              {item.heroHeading} {item.heroItalic}. Stack: {item.stack.join(', ')}. Status:{' '}
              {item.statusLabel}.
            </li>
          ))}
        </ul>
      </section>

      {/* Bottom-left Interactive Orbit Case Inspector & Ring Keyboard Controls */}
      <div className={`bottom-scrim${inRings ? ' is-active' : ''}`} aria-hidden="true" />
      {dollyCaseId === null && (
        <div className="orbit-bottom-dock">
          <div className="hud-bottom__left">
            <div className="orbit-inspector-row">
              <button
                type="button"
                className="spec-inspector"
                onClick={() => onSelectCase(activePreviewItem.id, true)}
                onKeyDown={handleInspectorKeyDown}
              >
                <div className="spec-inspector__thumb-wrap">
                  {plateUrls[activePreviewItem.id] ? (
                    <img
                      className="spec-inspector__thumb"
                      src={plateUrls[activePreviewItem.id]}
                      width={88}
                      height={55}
                      alt=""
                    />
                  ) : (
                    <div className="spec-inspector__thumb-fallback" aria-hidden="true">
                      {String(activePreviewItem.id + 1).padStart(2, '0')}
                    </div>
                  )}
                </div>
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
                  <span className="visually-hidden">
                    — Open case study. Use Left and Right arrow keys to rotate rings, Up and Down
                    arrows to switch ring tier.
                  </span>
                </div>
              </button>
              <div className="orbit-step-controls" role="group" aria-label="Orbit ring rotation controls">
                <button
                  type="button"
                  className="arch-btn orbit-step-btn"
                  aria-label="Rotate rings to previous project"
                  onClick={() => onKeyboardStep(-1)}
                >
                  <span aria-hidden="true">←</span>
                </button>
                <button
                  type="button"
                  className="arch-btn orbit-step-btn"
                  aria-label="Rotate rings to next project"
                  onClick={() => onKeyboardStep(1)}
                >
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              className="scroll-cue"
              onClick={() => onScrollTrack(nearEnd ? 'top' : 'rings')}
            >
              {inRings
                ? 'Drag any ring or press Left/Right arrows · Click or Enter to inspect'
                : '↓ Scroll or press Down arrow for sanctuary · Left/Right arrows rotate rings'}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

interface StageHudBottomProps {
  hudBottomRef: RefObject<HTMLElement>;
}

export function StageHudBottom({ hudBottomRef }: StageHudBottomProps) {
  return (
    <footer ref={hudBottomRef} className="hud-bottom">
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
          <a href="https://x.com/" target="_blank" rel="noopener noreferrer" className="arch-btn">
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
  );
}
