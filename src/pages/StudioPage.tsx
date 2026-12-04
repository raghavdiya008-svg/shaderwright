import { buildStageUrl, type StageViewMode } from '../app/router';
import { CASE_CATALOG, getCaseSlug } from '../data/cases';

interface StudioPageProps {
  returnMode: StageViewMode;
  onNavigate: (path: string) => void;
  onOpenStart: (prefill?: string) => void;
  onSelectCaseBySlug: (slug: string) => void;
}

export function StudioPage({
  returnMode,
  onNavigate,
  onOpenStart,
  onSelectCaseBySlug,
}: StudioPageProps) {
  const labEntries = CASE_CATALOG.filter((item) => item.status === 'lab');

  return (
    <div className="doc-page">
      <main id="main-content" tabIndex={-1} className="doc-shell doc-shell--wide" aria-label="Shaderwright About and Studio Lab">
        <div className="doc-topbar">
          <button
            type="button"
            className="doc-backlink"
            onClick={() => onNavigate(buildStageUrl(returnMode))}
          >
            {returnMode === 'index' ? '← Return to Index' : '← Return to Orbit'}
          </button>
          <div className="doc-topbar__actions">
            <button type="button" className="arch-btn" onClick={() => onNavigate('/colophon')}>
              Colophon (credits &amp; stack)
            </button>
            <div className="doc-cta-wrap">
              <button
                type="button"
                className="arch-btn arch-btn--primary"
                onClick={() => onOpenStart()}
              >
                Start Project →
              </button>
              <span className="cta-stylized-sub" aria-hidden="true">
                Initiate Build
              </span>
            </div>
          </div>
        </div>

        <section className="doc-header" aria-labelledby="studio-page-title">
          <div className="doc-kicker">[ 03 // ABOUT · STUDIO &amp; LAB // EST. 2022 ]</div>
          <h1 id="studio-page-title" className="doc-title">
            Direct <em>Engineering</em>
          </h1>
          <p className="doc-lead">
            Independent creative technology practice shipping WebGL2/WebGPU flagships, product
            launch systems, and interactive 3D architecture with zero agency handoffs.
          </p>
        </section>

        <section className="doc-section" aria-labelledby="studio-caps-heading">
          <h2 id="studio-caps-heading" className="doc-section__key">
            CAPABILITIES
          </h2>
          <div className="studio-caps-grid">
            <article className="studio-cap-col">
              <span className="studio-cap-col__idx">01 /</span>
              <h3>WebGL2 &amp; GLSL Systems</h3>
              <p>
                Bespoke 3D stages, dual-FBO optical refraction, signed-distance geometry, and
                deterministic 60 FPS animation loops authored directly in raw GLSL and Three.js.
              </p>
            </article>
            <article className="studio-cap-col">
              <span className="studio-cap-col__idx">02 /</span>
              <h3>Product Launch Flagships</h3>
              <p>
                Tactile hardware reveals, interactive telemetry explorers, and editorial commerce
                built for founders who refuse cookie-cutter marketing templates.
              </p>
            </article>
            <article className="studio-cap-col">
              <span className="studio-cap-col__idx">03 /</span>
              <h3>Spec &amp; Rapid Adaptation</h3>
              <p>
                Pre-engineered architectural prototypes deployable in five days—combining proven
                shader cores with custom brand typography, assets, and production deployment.
              </p>
            </article>
          </div>
        </section>

        <section className="doc-section" aria-labelledby="studio-lab-heading">
          <h2 id="studio-lab-heading" className="doc-section__key">
            R&amp;D LAB &amp; INTERNAL MODULES
          </h2>
          <div className="studio-lab-list">
            {labEntries.map((item) => (
              <button
                key={item.id}
                type="button"
                className="studio-lab-row"
                onClick={() => onSelectCaseBySlug(getCaseSlug(item))}
              >
                <span className="studio-lab-row__id">
                  [ {String(item.id + 1).padStart(2, '0')} ]
                </span>
                <span className="studio-lab-row__title">{item.title}</span>
                <span className="studio-lab-row__stack">{item.stack.join(' • ')}</span>
                <span className="studio-lab-row__arrow" aria-hidden="true">
                  Inspect ↗
                </span>
                <span className="visually-hidden"> — case study</span>
              </button>
            ))}
          </div>
        </section>
      </main>

      <footer className="doc-footer doc-shell doc-shell--wide">
        <span>Engagements from $5,000 // Production Schedule Open</span>
        <div className="doc-footer__links">
          <button type="button" onClick={() => onNavigate('/colophon')}>
            Colophon (credits &amp; stack)
          </button>
          <button type="button" onClick={() => onNavigate('/privacy')}>
            Privacy
          </button>
          <button type="button" onClick={() => onNavigate('/terms')}>
            Terms
          </button>
        </div>
      </footer>
    </div>
  );
}
