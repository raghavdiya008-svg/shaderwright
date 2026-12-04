import { useId } from 'react';
import type { ActivePage, StageViewMode } from '../../app/router';
import { STUDIO_CONTACT } from '../../inquiry/validation';
import type { CameraPreset } from '../../scene/WorldScene';
import { useModalDialog } from '../ui';

interface NavDrawerProps {
  id: string;
  isOpen: boolean;
  activePage: ActivePage;
  viewMode: StageViewMode;
  isSpecFilterActive: boolean;
  isStartOpen: boolean;
  activePreset: CameraPreset;
  onClose: () => void;
  onSelectWork: () => void;
  onSelectSpecArchive: () => void;
  onNavigate: (path: string) => void;
  onOpenStart: () => void;
  onCameraPreset: (preset: CameraPreset) => void;
  onReplayIntro: () => void;
}

export function NavDrawer({
  id,
  isOpen,
  activePage,
  viewMode,
  isSpecFilterActive,
  isStartOpen,
  activePreset,
  onClose,
  onSelectWork,
  onSelectSpecArchive,
  onNavigate,
  onOpenStart,
  onCameraPreset,
  onReplayIntro,
}: NavDrawerProps) {
  const dialogRef = useModalDialog(onClose, '.hud-menu-btn', isOpen);
  const titleId = useId();

  const isWorkCurrent = activePage === 'stage' && !(viewMode === 'index' && isSpecFilterActive);
  const isSpecCurrent = activePage === 'stage' && viewMode === 'index' && isSpecFilterActive;
  const isAboutCurrent = activePage === 'studio';
  const isColophonCurrent = activePage === 'colophon';

  return (
    <dialog
      id={id}
      ref={dialogRef}
      className="native-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className="drawer-backdrop"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="drawer-panel">
          <div>
            <div className="drawer-head">
              <h2 id={titleId} className="brand">
                Shader<em>wright</em>
              </h2>
              <button type="button" className="arch-btn" onClick={onClose}>
                Close <span className="visually-hidden">navigation menu</span>
                <span aria-hidden="true"> ✕</span>
              </button>
            </div>

            <nav className="nav-ledger" aria-label="Menu destinations">
              <button
                type="button"
                className={`nav-ledger__item${isWorkCurrent ? ' is-current' : ''}`}
                aria-current={isWorkCurrent ? 'page' : undefined}
                onClick={onSelectWork}
              >
                <span className="nav-ledger__code">01 // WORK</span>
                <span className="nav-ledger__desc">Orbit Stage &amp; Selected Works</span>
              </button>
              <button
                type="button"
                className={`nav-ledger__item${isSpecCurrent ? ' is-current' : ''}`}
                aria-current={isSpecCurrent ? 'page' : undefined}
                onClick={onSelectSpecArchive}
              >
                <span className="nav-ledger__code">02 // SPEC ARCHIVE</span>
                <span className="nav-ledger__desc">Ready-to-Ship Concepts</span>
              </button>
              <button
                type="button"
                className={`nav-ledger__item${isAboutCurrent ? ' is-current' : ''}`}
                aria-current={isAboutCurrent ? 'page' : undefined}
                onClick={() => onNavigate('/studio')}
              >
                <span className="nav-ledger__code">03 // ABOUT</span>
                <span className="nav-ledger__desc">Studio &amp; Lab · Manifesto &amp; R&amp;D</span>
              </button>
              <button
                type="button"
                className={`nav-ledger__item${isStartOpen ? ' is-current' : ''}`}
                aria-current={isStartOpen ? 'page' : undefined}
                onClick={onOpenStart}
              >
                <span className="nav-ledger__code">04 // CONTACT</span>
                <span className="nav-ledger__desc">Start Project · Initiate Build</span>
              </button>
              <button
                type="button"
                className={`nav-ledger__item${isColophonCurrent ? ' is-current' : ''}`}
                aria-current={isColophonCurrent ? 'page' : undefined}
                onClick={() => onNavigate('/colophon')}
              >
                <span className="nav-ledger__code">05 // COLOPHON</span>
                <span className="nav-ledger__desc">Colophon (credits &amp; stack)</span>
              </button>
            </nav>

            <div className="drawer-telemetry-section">
              <div className="drawer-section-header">[ CAMERA TELEMETRY ]</div>
              <div className="telemetry-presets" role="group" aria-label="Camera viewport presets">
                <button
                  type="button"
                  className={`telemetry-preset-btn${activePreset === 'FRONTAL' ? ' is-active' : ''}`}
                  aria-pressed={activePreset === 'FRONTAL'}
                  onClick={() => onCameraPreset('FRONTAL')}
                >
                  <span>↳ PERSPECTIVE: FRONTAL [ DEFAULT ]</span>
                  {activePreset === 'FRONTAL' && (
                    <span className="telemetry-preset-dot" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  className={`telemetry-preset-btn${activePreset === 'HERO' ? ' is-active' : ''}`}
                  aria-pressed={activePreset === 'HERO'}
                  onClick={() => onCameraPreset('HERO')}
                >
                  <span>↳ PERSPECTIVE: OVERHEAD APERTURE</span>
                  {activePreset === 'HERO' && (
                    <span className="telemetry-preset-dot" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  className={`telemetry-preset-btn${activePreset === 'SANCTUARY' ? ' is-active' : ''}`}
                  aria-pressed={activePreset === 'SANCTUARY'}
                  onClick={() => onCameraPreset('SANCTUARY')}
                >
                  <span>↳ PERSPECTIVE: IN-RING SANCTUARY</span>
                  {activePreset === 'SANCTUARY' && (
                    <span className="telemetry-preset-dot" aria-hidden="true" />
                  )}
                </button>
              </div>
              <button
                type="button"
                className="telemetry-preset-btn telemetry-replay-btn"
                onClick={onReplayIntro}
              >
                <span>[ ↺ Replay Studio Intro ]</span>
              </button>
            </div>
          </div>

          <div className="studio-meta">
            <div className="studio-meta__highlight">
              Engagements from $5,000 // Production Schedule Open
            </div>
            <div className="studio-meta__contact-row">
              <span>Direct email:</span>
              <a href={`mailto:${STUDIO_CONTACT.email}`} className="studio-meta__link">
                {STUDIO_CONTACT.email}
              </a>
            </div>
            <div className="studio-meta__social-row">
              <span>Socials:</span>
              <a
                href="https://github.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="studio-meta__legal-link"
              >
                → GitHub
              </a>
              <a
                href="https://x.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="studio-meta__legal-link"
              >
                → X
              </a>
              <a
                href="https://instagram.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="studio-meta__legal-link"
              >
                → Instagram
              </a>
            </div>
            <div className="studio-meta__legal">
              <span>© {new Date().getFullYear()} Shaderwright</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                className="studio-meta__legal-link"
                aria-current={activePage === 'privacy' ? 'page' : undefined}
                onClick={() => onNavigate('/privacy')}
              >
                Privacy
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                className="studio-meta__legal-link"
                aria-current={activePage === 'terms' ? 'page' : undefined}
                onClick={() => onNavigate('/terms')}
              >
                Terms
              </button>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
