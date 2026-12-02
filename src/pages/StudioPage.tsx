import { CASE_CATALOG, getCaseSlug } from '../data/cases';

interface StudioPageProps {
  onNavigate: (path: string) => void;
  onOpenStart: (prefill?: string) => void;
  onSelectCaseBySlug: (slug: string) => void;
}

export function StudioPage({ onNavigate, onOpenStart, onSelectCaseBySlug }: StudioPageProps) {
  const labEntries = CASE_CATALOG.filter((item) => item.status === 'lab');

  return (
    <main className="doc-page" aria-label="Shaderwright Studio and Lab">
      <div className="doc-shell doc-shell--wide">
        <div className="doc-topbar">
          <button type="button" className="doc-backlink" onClick={() => onNavigate('/')}>
            ← Return to Orbit
          </button>
          <div className="doc-topbar__actions">
            <button type="button" className="arch-btn" onClick={() => onNavigate('/colophon')}>
              Colophon
            </button>
            <button
              type="button"
              className="arch-btn arch-btn--primary"
              onClick={() => onOpenStart()}
            >
              Initiate Build →
            </button>
          </div>
        </div>

        <header className="doc-header">
          <div className="doc-kicker">[ 03 // STUDIO &amp; LAB // EST. 2022 ]</div>
          <h1 className="doc-title">
            Direct <em>Engineering</em>
          </h1>
          <p className="doc-lead">
            Independent creative technology practice shipping WebGL2/WebGPU flagships, product
            launch systems, and interactive 3D architecture with zero agency handoffs.
          </p>
        </header>

        <section className="doc-section">
          <div className="doc-section__key">CAPABILITIES</div>
          <div className="studio-caps-grid">
            <article className="studio-cap-col">
              <span className="studio-cap-col__idx">01 /</span>
              <h2>WebGL2 &amp; GLSL Systems</h2>
              <p>
                Bespoke 3D stages, dual-FBO optical refraction, signed-distance geometry, and
                deterministic 60 FPS animation loops authored directly in raw GLSL and Three.js.
              </p>
            </article>
            <article className="studio-cap-col">
              <span className="studio-cap-col__idx">02 /</span>
              <h2>Product Launch Flagships</h2>
              <p>
                Tactile hardware reveals, interactive telemetry explorers, and editorial commerce
                built for founders who refuse cookie-cutter marketing templates.
              </p>
            </article>
            <article className="studio-cap-col">
              <span className="studio-cap-col__idx">03 /</span>
              <h2>Spec &amp; Rapid Adaptation</h2>
              <p>
                Pre-engineered architectural prototypes deployable in five days—combining proven
                shader cores with custom brand typography, assets, and production deployment.
              </p>
            </article>
          </div>
        </section>

        <section className="doc-section">
          <div className="doc-section__key">R&amp;D LAB &amp; INTERNAL MODULES</div>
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
                <span className="studio-lab-row__arrow">Inspect ↗</span>
              </button>
            ))}
          </div>
        </section>

        <footer className="doc-footer">
          <span>Engagements from $5,000 // Q1–Q2 Production Schedule Open</span>
          <div className="doc-footer__links">
            <button type="button" onClick={() => onNavigate('/colophon')}>
              Colophon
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
    </main>
  );
}
