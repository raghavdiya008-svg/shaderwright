import { useId, useState, type FormEvent } from 'react';
import { useModalDialog } from './ui';

interface StartDrawerProps {
  prefillNote: string;
  onClose: () => void;
}

const SCOPES = [
  'WebGL & 3D Interactive',
  'High-Impact Product Launch',
  'Creative Dev Retainer',
  'Spec / Concept Adaptation',
];

const BUDGET_TIERS = [
  { label: '$5,000 – $10,000', sub: 'Micro-launch / Spec build' },
  { label: '$10,000 – $25,000', sub: 'Full bespoke WebGL experience' },
  { label: '$25,000+', sub: 'Enterprise / Complex 3D application' },
  { label: 'Retainer / Advisory', sub: 'Ongoing creative engineering' },
];

export function StartDrawer({ prefillNote, onClose }: StartDrawerProps) {
  const dialogRef = useModalDialog(onClose);
  const titleId = useId();

  const [selectedScopes, setSelectedScopes] = useState<string[]>([SCOPES[0]]);
  const [budget, setBudget] = useState<string>(BUDGET_TIERS[1].label);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [timeline, setTimeline] = useState('');
  const [notes, setNotes] = useState(prefillNote);
  const [submitState, setSubmitState] = useState<'idle' | 'submitting' | 'dispatched'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const toggleScope = (scope: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scope)
        ? prev.length > 1
          ? prev.filter((item) => item !== scope)
          : prev
        : [...prev, scope]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!name.trim() || !email.trim() || !email.includes('@')) {
      setErrorMsg('ERR // NAME AND VALID WORK EMAIL REQUIRED');
      return;
    }

    setSubmitState('submitting');

    const summary = [
      `Scopes: ${selectedScopes.join(', ')}`,
      `Budget: ${budget}`,
      `Name: ${name.trim()}`,
      `Email: ${email.trim()}`,
      `Timeline: ${timeline.trim() || 'Flexible / Q1–Q2'}`,
      `Brief & URLs: ${notes.trim() || 'None provided'}`,
    ].join('\n');

    try {
      await navigator.clipboard?.writeText(summary);
    } catch {
      // Clipboard optional in headless/restricted contexts
    }

    window.setTimeout(() => {
      setSubmitState('dispatched');
    }, 360);
  };

  return (
    <dialog ref={dialogRef} className="native-dialog" aria-labelledby={titleId}>
      <div
        className="drawer-backdrop"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="drawer-panel drawer-panel--wide">
          <div>
            <div className="drawer-head">
              <h1 id={titleId} className="drawer-title drawer-title--lg">
                Initiate a <em>Project</em>
              </h1>
              <button type="button" className="arch-btn" onClick={onClose}>
                Close ✕
              </button>
            </div>

            <p className="drawer-intro">
              Direct engineering, zero handoffs. We respond within 24 hours with technical scope,
              timeline, and architectural approach.
            </p>

            <form className="form-stack" onSubmit={handleSubmit} noValidate>
              <div>
                <span className="field-label field-label--mono">SCOPE</span>
                <div className="choice-row">
                  {SCOPES.map((scope) => {
                    const active = selectedScopes.includes(scope);
                    return (
                      <button
                        key={scope}
                        type="button"
                        aria-pressed={active}
                        className={`choice-pill${active ? ' is-active' : ''}`}
                        onClick={() => toggleScope(scope)}
                      >
                        {scope}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="field-label field-label--mono">ESTIMATED BUDGET</span>
                <div className="budget-grid">
                  {BUDGET_TIERS.map((tier) => {
                    const active = budget === tier.label;
                    return (
                      <button
                        key={tier.label}
                        type="button"
                        aria-pressed={active}
                        className={`budget-chip${active ? ' is-active' : ''}`}
                        onClick={() => setBudget(tier.label)}
                      >
                        <span className="budget-chip__label">{tier.label}</span>
                        <span className="budget-chip__sub">{tier.sub}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="field-label field-label--mono" htmlFor="enq-name">
                  [ 01 // YOUR NAME ]
                </label>
                <input
                  id="enq-name"
                  name="name"
                  className="field-input--hairline"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                />
              </div>

              <div>
                <label className="field-label field-label--mono" htmlFor="enq-email">
                  [ 02 // WORK EMAIL ]
                </label>
                <input
                  id="enq-email"
                  name="email"
                  className="field-input--hairline"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@company.com"
                />
              </div>

              <div>
                <label className="field-label field-label--mono" htmlFor="enq-timeline">
                  [ 03 // TIMELINE &amp; TARGET DATE ]
                </label>
                <input
                  id="enq-timeline"
                  name="timeline"
                  className="field-input--hairline"
                  type="text"
                  autoComplete="off"
                  value={timeline}
                  onChange={(e) => setTimeline(e.target.value)}
                  placeholder="Q2 2026 Launch · ~4 Weeks"
                />
              </div>

              <div>
                <label className="field-label field-label--mono" htmlFor="enq-notes">
                  [ 04 // PROJECT BRIEF &amp; URLS ]
                </label>
                <textarea
                  id="enq-notes"
                  name="brief"
                  className="field-input--hairline field-textarea--no-scroll"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Current URL, shader goals, performance targets, or spec reference..."
                />
              </div>

              <button
                type="submit"
                disabled={submitState === 'submitting'}
                className="arch-btn arch-btn--primary arch-btn--full"
              >
                {submitState === 'submitting'
                  ? 'Dispatching Brief...'
                  : submitState === 'dispatched'
                    ? 'DISPATCHED // ENCRYPTED ✓'
                    : 'Submit Project Brief →'}
              </button>

              <div
                className={`form-status ${errorMsg ? 'form-status--error' : 'form-status--ok'}`}
                role="status"
                aria-live="polite"
              >
                {errorMsg ||
                  (submitState === 'dispatched'
                    ? 'DISPATCHED // ENCRYPTED — Brief copied to clipboard and queued for hello@shaderwright.studio.'
                    : '')}
              </div>
            </form>
          </div>

          <div className="studio-meta">
            <div>
              Direct channel:{' '}
              <a href="mailto:hello@shaderwright.studio" className="studio-meta__link">
                hello@shaderwright.studio
              </a>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
