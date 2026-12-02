interface ColophonPageProps {
  onNavigate: (path: string) => void;
}

export function ColophonPage({ onNavigate }: ColophonPageProps) {
  return (
    <main className="doc-page" aria-label="Shaderwright Studio Colophon and Technical Specs">
      <div className="doc-shell">
        <div className="doc-topbar">
          <button type="button" className="doc-backlink" onClick={() => onNavigate('/studio')}>
            [ ← Return to Studio ]
          </button>
          <button type="button" className="arch-btn" onClick={() => onNavigate('/')}>
            [ Orbit View ]
          </button>
        </div>

        <header className="doc-header">
          <div className="doc-kicker">[ COLOPHON // SYSTEM SPECIFICATION ]</div>
          <h1 className="doc-title">
            Technical <em>Colophon</em>
          </h1>
          <p className="doc-lead">
            Architectural breakdown of the rendering pipeline, frame-budget engineering, type
            licensing, and edge delivery powering Shaderwright.
          </p>
        </header>

        <div className="doc-stack">
          <section className="doc-section">
            <div className="doc-section__key">[ 01 // ARCHITECTURE ]</div>
            <dl className="spec-kv-list">
              <div>
                <dt>FRAMEWORK</dt>
                <dd>
                  Modern headless runtime built on Vite + React 18 TypeScript SPA architecture (with
                  Astro / Next.js SSR stacks deployed for client builds).
                </dd>
              </div>
              <div>
                <dt>GRAPHICS PIPELINE</dt>
                <dd>
                  WebGL2 context, Raw GLSL vertex/fragment shaders, Three.js custom cylindrical
                  geometry buffers, and dual-pass screen-space RGB refraction.
                </dd>
              </div>
              <div>
                <dt>MOTION &amp; PHYSICS</dt>
                <dd>
                  GSAP orchestration, Lenis smooth scrolling on editorial deliverables, and custom
                  Runge-Kutta exponential springs for zero-overshoot camera inertia and magnetic
                  cursor lerping.
                </dd>
              </div>
            </dl>
          </section>

          <section className="doc-section">
            <div className="doc-section__key">[ 02 // PERFORMANCE BENCHMARKS ]</div>
            <dl className="spec-kv-list">
              <div>
                <dt>FRAME BUDGET</dt>
                <dd>
                  Stable 60 FPS target (16.6ms budget) across desktop workstations and standard
                  mobile hardware.
                </dd>
              </div>
              <div>
                <dt>GPU PIPELINE</dt>
                <dd>
                  Shared ring geometries with dynamic draw-call batching, FBO ping-pong offscreen
                  render targets (`sceneRT` → `postRT`), DPR capping (`≤ 1.5`), and automatic
                  reduced-motion compliance.
                </dd>
              </div>
            </dl>
          </section>

          <section className="doc-section">
            <div className="doc-section__key">[ 03 // TYPOGRAPHY &amp; ASSETS ]</div>
            <dl className="spec-kv-list">
              <div>
                <dt>TYPEFACES</dt>
                <dd>
                  Geist Variable (Vercel — SIL Open Font License 1.1), Instrument Serif (Rodrigo
                  Fuenzalida — SIL Open Font License 1.1), and JetBrains Mono / Geist Mono system
                  stack for tabular ledger indices.
                </dd>
              </div>
              <div>
                <dt>MEDIA ASSETS</dt>
                <dd>
                  Procedural 2D canvas and real-time WebGL plate synthesis—zero unoptimized
                  megabyte video loops or stock library bloat.
                </dd>
              </div>
            </dl>
          </section>

          <section className="doc-section">
            <div className="doc-section__key">[ 04 // INFRASTRUCTURE ]</div>
            <dl className="spec-kv-list">
              <div>
                <dt>EDGE DELIVERY</dt>
                <dd>
                  Static immutable assets distributed globally via Vercel / Cloudflare Edge
                  Workers with Brotli compression and zero-cookie, privacy-first telemetry.
                </dd>
              </div>
            </dl>
          </section>
        </div>

        <footer className="doc-footer">
          <span>© 2026 Shaderwright · Build Spec v2.6</span>
          <div className="doc-footer__links">
            <button type="button" onClick={() => onNavigate('/privacy')}>
              [ Privacy ]
            </button>
            <button type="button" onClick={() => onNavigate('/terms')}>
              [ Terms ]
            </button>
          </div>
        </footer>
      </div>
    </main>
  );
}
