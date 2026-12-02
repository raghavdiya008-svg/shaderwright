interface LegalPageProps {
  kind: 'privacy' | 'terms';
  onNavigate: (path: string) => void;
}

export function LegalPage({ kind, onNavigate }: LegalPageProps) {
  const isPrivacy = kind === 'privacy';

  return (
    <main
      className="doc-page"
      aria-label={isPrivacy ? 'Shaderwright Privacy Policy' : 'Shaderwright Terms of Service'}
    >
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
          <div className="doc-kicker">
            [ LEGAL // {isPrivacy ? 'PRIVACY' : 'TERMS'} // LAST MODIFIED: Q1 2026 ]
          </div>
          <h1 className="doc-title">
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
        </header>

        {isPrivacy ? (
          <div className="doc-stack">
            <section className="doc-section">
              <div className="doc-section__key">[ 01 // DATA COLLECTION &amp; INTAKE ]</div>
              <p className="doc-prose">
                When you submit a brief through the Project Intake Drawer (`/start`), we collect
                only the information you explicitly enter: your name, work email address, project
                scope, estimated budget range, timeline, and reference URLs. This data is used
                strictly to scope and respond to your inquiry—never sold, rented, or shared with
                third-party data brokers.
              </p>
            </section>

            <section className="doc-section">
              <div className="doc-section__key">[ 02 // ZERO TRACKING COOKIES &amp; RETENTION ]</div>
              <p className="doc-prose">
                Shaderwright operates with zero advertising pixels, cross-site fingerprinting, or
                third-party tracking cookies. Inquiry records are retained only for the duration of
                active scoping or project collaboration and may be purged upon written request.
              </p>
            </section>

            <section className="doc-section">
              <div className="doc-section__key">[ 03 // JURISDICTION &amp; LEGAL CONTACT ]</div>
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
            <section className="doc-section">
              <div className="doc-section__key">[ 01 // INTELLECTUAL PROPERTY &amp; CODE OWNERSHIP ]</div>
              <p className="doc-prose">
                Upon final milestone settlement, clients receive full ownership of bespoke
                application code, custom project shaders, and brand assets produced specifically
                for their engagement. Underlying open-source packages remain governed by their
                respective MIT, Apache-2.0, or SIL OFL licenses. Shaderwright retains ownership of
                pre-existing proprietary core utilities and internal R&amp;D modules licensed
                perpetually for the delivered project.
              </p>
            </section>

            <section className="doc-section">
              <div className="doc-section__key">[ 02 // ENGAGEMENTS, SCHEDULE &amp; SPEC BUILDS ]</div>
              <p className="doc-prose">
                Custom studio engagements begin at $5,000 USD under fixed-scope statements of work
                with explicit 60 FPS performance targets. Ready-to-ship Spec concepts are adapted
                under single-client commercial licenses unless otherwise specified in writing.
              </p>
            </section>

            <section className="doc-section">
              <div className="doc-section__key">[ 03 // JURISDICTION &amp; LEGAL CONTACT ]</div>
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

        <footer className="doc-footer">
          <span>© 2026 Shaderwright · All Rights Reserved</span>
          <div className="doc-footer__links">
            <button type="button" onClick={() => onNavigate('/colophon')}>
              [ Colophon ]
            </button>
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
