import { useId } from 'react';
import type { CameraPreset } from '../scene/WorldScene';
import { useModalDialog } from './ui';

interface NavDrawerProps {
  activePreset: CameraPreset;
  onClose: () => void;
  onSelectOrbit: () => void;
  onSelectIndex: () => void;
  onSelectSpecArchive: () => void;
  onNavigate: (path: string) => void;
  onOpenStart: () => void;
  onCameraPreset: (preset: CameraPreset) => void;
}

export function NavDrawer({
  activePreset,
  onClose,
  onSelectOrbit,
  onSelectIndex,
  onSelectSpecArchive,
  onNavigate,
  onOpenStart,
  onCameraPreset,
}: NavDrawerProps) {
  const dialogRef = useModalDialog(onClose);
  const titleId = useId();

  return (
    <dialog ref={dialogRef} className="native-dialog" aria-labelledby={titleId}>
      <div
        className="drawer-backdrop"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="drawer-panel">
          <div>
            <div className="drawer-head">
              <h1 id={titleId} className="brand">
                Shader<em>wright</em>
              </h1>
              <button type="button" className="arch-btn" onClick={onClose}>
                Close ✕
              </button>
            </div>

            <nav className="nav-ledger" aria-label="Primary studio navigation">
              <button type="button" className="nav-ledger__item" onClick={onSelectOrbit}>
                <span className="nav-ledger__code">01 // ORBIT</span>
                <span className="nav-ledger__desc">3D Ring Stage</span>
              </button>
              <button type="button" className="nav-ledger__item" onClick={onSelectIndex}>
                <span className="nav-ledger__code">02 // INDEX</span>
                <span className="nav-ledger__desc">Selected Works Ledger</span>
              </button>
              <button
                type="button"
                className="nav-ledger__item"
                onClick={() => onNavigate('/studio')}
              >
                <span className="nav-ledger__code">03 // STUDIO &amp; LAB</span>
                <span className="nav-ledger__desc">Manifesto, Capabilities &amp; R&amp;D</span>
              </button>
              <button type="button" className="nav-ledger__item" onClick={onSelectSpecArchive}>
                <span className="nav-ledger__code">04 // SPEC ARCHIVE</span>
                <span className="nav-ledger__desc">Ready-to-Ship Concepts</span>
              </button>
              <button type="button" className="nav-ledger__item" onClick={onOpenStart}>
                <span className="nav-ledger__code">05 // INITIATE BUILD</span>
                <span className="nav-ledger__desc">Scope &amp; Direct Booking</span>
              </button>
            </nav>

            <div className="drawer-telemetry-section">
              <div className="drawer-section-header">[ CAMERA TELEMETRY ]</div>
              <div className="telemetry-presets" role="group" aria-label="Camera viewport presets">
                <button
                  type="button"
                  className={`telemetry-preset-btn${activePreset === 'FRONTAL' ? ' is-active' : ''}`}
                  onClick={() => onCameraPreset('FRONTAL')}
                >
                  <span>↳ PERSPECTIVE: FRONTAL [ DEFAULT ]</span>
                  {activePreset === 'FRONTAL' && (
                    <span className="telemetry-preset-dot" aria-hidden="true">
                      ●
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  className={`telemetry-preset-btn${activePreset === 'HERO' ? ' is-active' : ''}`}
                  onClick={() => onCameraPreset('HERO')}
                >
                  <span>↳ PERSPECTIVE: OVERHEAD APERTURE</span>
                  {activePreset === 'HERO' && (
                    <span className="telemetry-preset-dot" aria-hidden="true">
                      ●
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  className={`telemetry-preset-btn${activePreset === 'SANCTUARY' ? ' is-active' : ''}`}
                  onClick={() => onCameraPreset('SANCTUARY')}
                >
                  <span>↳ PERSPECTIVE: IN-RING SANCTUARY</span>
                  {activePreset === 'SANCTUARY' && (
                    <span className="telemetry-preset-dot" aria-hidden="true">
                      ●
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="studio-meta">
            <div className="studio-meta__highlight">
              Engagements from $5,000 // Q1–Q2 Production Schedule Open
            </div>
            <div>
              Direct email:{' '}
              <a href="mailto:hello@shaderwright.studio" className="studio-meta__link">
                hello@shaderwright.studio
              </a>
            </div>
            <div className="studio-meta__legal">
              <span>© 2026 Shaderwright</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                className="studio-meta__legal-link"
                onClick={() => onNavigate('/colophon')}
              >
                Colophon
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                className="studio-meta__legal-link"
                onClick={() => onNavigate('/privacy')}
              >
                Privacy
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                className="studio-meta__legal-link"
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
