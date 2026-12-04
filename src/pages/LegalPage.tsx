import { buildStageUrl, type StageViewMode } from '../app/router';

interface LegalPageProps {
  kind: 'privacy' | 'terms';
  returnMode: StageViewMode;
  onNavigate: (path: string) => void;
}

export function LegalPage({ kind, returnMode, onNavigate }: LegalPageProps) {
  const isPrivacy = kind === 'privacy';

  return (
    <div className="doc-page">
      <main
        id="main-content"
        tabIndex={-1}
        className="doc-shell"
        aria-label={isPrivacy ? 'Shaderwright Privacy Policy' : 'Shaderwright Terms of Service'}
      >
        <div className="doc-topbar">
          <button type="button" className="doc-backlink" onClick={() => onNavigate('/studio')}>
            ← Return to About (Studio &amp; Lab)
          </button>
          <button
            type="button"
            className="arch-btn"
            onClick={() => onNavigate(buildStageUrl(returnMode))}
          >
            {returnMode === 'index' ? 'Index View' : 'Orbit View'}
          </button>
        </div>

        <section className="doc-header" aria-labelledby="legal-page-title">
          <div className="doc-kicker">
            [ LEGAL // {isPrivacy ? 'PRIVACY' : 'TERMS'} ]
          </div>
          <h1 id="legal-page-title" className="doc-title">
            {isPrivacy ? (
              <>
                Privacy <em>Policy</em>
              </>
            ) : (
              <>
                Terms of <em>Service</em>
              </>
            )}
          </h1>
          <p className="doc-lead">
            {isPrivacy
              ? 'Plain-English summary of how Shaderwright handles inquiry submissions, telemetry, and client confidentiality.'
              : 'Plain-English licensing, intellectual property, and production terms governing Shaderwright engagements.'}
          </p>
        </section>

        {isPrivacy ? (
          <div className="doc-stack">
            <section className="doc-section" aria-labelledby="legal-p1">
              <h2 id="legal-p1" className="doc-section__key">
                [ 01 // DATA COLLECTION &amp; INTAKE ]
              </h2>
              <p className="doc-prose">
                When you submit a brief through the Project Intake Drawer (`/start`), we collect
                only the information you explicitly enter: your name, work email address, project
                scope, estimated budget range, timeline, and reference URLs. This data is used
                strictly to scope and respond to your inquiry—never sold, rented, or shared with
                third-party data brokers.
              </p>
            </section>

            <section className="doc-section" aria-labelledby="legal-p2">
              <h2 id="legal-p2" className="doc-section__key">
                [ 02 // ZERO TRACKING COOKIES &amp; RETENTION ]
              </h2>
              <p className="doc-prose">
                Shaderwright operates with zero advertising pixels, cross-site fingerprinting, or
                third-party tracking cookies. Inquiry records are retained only for the duration of
                active scoping or project collaboration and may be purged upon written request.
              </p>
            </section>

            <section className="doc-section" aria-labelledby="legal-p3">
              <h2 id="legal-p3" className="doc-section__key">
                [ 03 // JURISDICTION &amp; LEGAL CONTACT ]
              </h2>
              <p className="doc-prose">
                Shaderwright operates internationally with remote engineering hubs. Questions,
                deletion requests, or compliance inquiries may be directed directly to{' '}
                <a href="mailto:legal@shaderwright.studio" className="studio-meta__link">
                  legal@shaderwright.studio
                </a>
                .
              </p>
            </section>
          </div>
        ) : (
          <div className="doc-stack">
            <section className="doc-section" aria-labelledby="legal-t1">
              <h2 id="legal-t1" className="doc-section__key">
                [ 01 // INTELLECTUAL PROPERTY &amp; CODE OWNERSHIP ]
              </h2>
              <p className="doc-prose">
                Upon final milestone settlement, clients receive full ownership of bespoke
                application code, custom project shaders, and brand assets produced specifically
                for their engagement. Underlying open-source packages remain governed by their
                respective MIT, Apache-2.0, or SIL OFL licenses. Shaderwright retains ownership of
                pre-existing proprietary core utilities and internal R&amp;D modules licensed
                perpetually for the delivered project.
              </p>
            </section>

            <section className="doc-section" aria-labelledby="legal-t2">
              <h2 id="legal-t2" className="doc-section__key">
                [ 02 // ENGAGEMENTS, SCHEDULE &amp; SPEC BUILDS ]
              </h2>
              <p className="doc-prose">
                Custom studio engagements begin at $5,000 USD under fixed-scope statements of work
                with explicit 60 FPS performance targets. Ready-to-ship Spec concepts are adapted
                under single-client commercial licenses unless otherwise specified in writing.
              </p>
            </section>

            <section className="doc-section" aria-labelledby="legal-t3">
              <h2 id="legal-t3" className="doc-section__key">
                [ 03 // JURISDICTION &amp; LEGAL CONTACT ]
              </h2>
              <p className="doc-prose">
                All showcase concepts and architectural demos are provided &ldquo;as is&rdquo; for
                portfolio evaluation. Contract disputes and formal notices are governed by mutually
                executed Master Services Agreements. Direct legal correspondence:{' '}
                <a href="mailto:legal@shaderwright.studio" className="studio-meta__link">
                  legal@shaderwright.studio
                </a>
                .
              </p>
            </section>
          </div>
        )}
      </main>

      <footer className="doc-footer doc-shell">
        <span>© {new Date().getFullYear()} Shaderwright · All Rights Reserved</span>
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
