import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  BUDGET_TIERS,
  SCOPES,
  STUDIO_CONTACT,
  validateInquiryField,
  validateInquiryPayload,
  type InquiryErrors,
  type InquiryField,
  type ScopeOption,
} from '../../inquiry/validation';
import { useModalDialog } from '../ui';

interface StartDrawerProps {
  prefillNote: string;
  prefillScopes?: ScopeOption[];
  onClose: () => void;
}

type SubmitLifecycle = 'idle' | 'submitting' | 'success' | 'error';

interface DraftData {
  scopes: string[];
  budget: string;
  name: string;
  email: string;
  timeline: string;
  brief: string;
}

const DRAFT_STORAGE_KEY = 'sw_project_brief_draft';
const SUBMIT_TIMEOUT_MS = 10_000;

function readSessionDraft(prefillNote: string, prefillScopes?: ScopeOption[]): DraftData {
  const seededScopes =
    prefillScopes && prefillScopes.length > 0 ? [...prefillScopes] : [];
  const defaults: DraftData = {
    scopes: seededScopes,
    budget: '',
    name: '',
    email: '',
    timeline: '',
    brief: prefillNote || '',
  };

  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<DraftData>;
    const validScopes = Array.isArray(parsed.scopes)
      ? parsed.scopes.filter((s): s is string => (SCOPES as readonly string[]).includes(s))
      : defaults.scopes;
    const validBudget =
      typeof parsed.budget === 'string' && BUDGET_TIERS.some((t) => t.value === parsed.budget)
        ? parsed.budget
        : defaults.budget;

    return {
      scopes: seededScopes.length > 0 ? seededScopes : validScopes,
      budget: validBudget,
      name: typeof parsed.name === 'string' ? parsed.name : '',
      email: typeof parsed.email === 'string' ? parsed.email : '',
      timeline: typeof parsed.timeline === 'string' ? parsed.timeline : '',
      brief: prefillNote ? prefillNote : typeof parsed.brief === 'string' ? parsed.brief : '',
    };
  } catch {
    return defaults;
  }
}

export function StartDrawer({ prefillNote, prefillScopes, onClose }: StartDrawerProps) {
  const dialogRef = useModalDialog(
    onClose,
    '.hud-cta-btn, .hud-menu-btn, .doc-cta-wrap button'
  );
  const titleId = useId();
  const uid = useId();

  const initialDraft = useRef<DraftData>(readSessionDraft(prefillNote, prefillScopes)).current;

  const [selectedScopes, setSelectedScopes] = useState<string[]>(initialDraft.scopes);
  const [budget, setBudget] = useState<string>(initialDraft.budget);
  const [name, setName] = useState<string>(initialDraft.name);
  const [email, setEmail] = useState<string>(initialDraft.email);
  const [timeline, setTimeline] = useState<string>(initialDraft.timeline);
  const [brief, setBrief] = useState<string>(initialDraft.brief);
  const [honeypot, setHoneypot] = useState<string>('');

  const [errors, setErrors] = useState<InquiryErrors>({});
  const [touched, setTouched] = useState<Partial<Record<InquiryField, boolean>>>({});
  const [submitAttempted, setSubmitAttempted] = useState<boolean>(false);
  const [submitState, setSubmitState] = useState<SubmitLifecycle>('idle');
  const [submitErrorMsg, setSubmitErrorMsg] = useState<string>('');
  const [submittedEmail, setSubmittedEmail] = useState<string>('');
  const [copiedEmail, setCopiedEmail] = useState<boolean>(false);

  const inFlightRef = useRef<boolean>(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const copyTimerRef = useRef<number>(0);

  const scopeFieldsetRef = useRef<HTMLFieldSetElement | null>(null);
  const budgetFieldsetRef = useRef<HTMLFieldSetElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const timelineInputRef = useRef<HTMLInputElement | null>(null);
  const briefTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const confirmHeadingRef = useRef<HTMLHeadingElement | null>(null);

  // Sync draft to sessionStorage (never localStorage, never honeypot)
  useEffect(() => {
    if (submitState === 'success') return;
    try {
      const payload: DraftData = {
        scopes: selectedScopes,
        budget,
        name,
        email,
        timeline,
        brief,
      };
      window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Storage unavailable (private/restricted context)
    }
  }, [selectedScopes, budget, name, email, timeline, brief, submitState]);

  // Abort pending fetch and timers on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Move focus cleanly to confirmation heading when submission succeeds
  useEffect(() => {
    if (submitState === 'success') {
      confirmHeadingRef.current?.focus({ preventScroll: true });
    }
  }, [submitState]);

  const currentSnapshot = (overrides?: Partial<DraftData>): DraftData => ({
    scopes: selectedScopes,
    budget,
    name,
    email,
    timeline,
    brief,
    ...overrides,
  });

  const validateAndSyncField = (field: InquiryField, snapshot: DraftData) => {
    const err = validateInquiryField(field, snapshot);
    setErrors((prev) => {
      if (prev[field] === err) return prev;
      const next = { ...prev };
      if (err) {
        next[field] = err;
      } else {
        delete next[field];
      }
      return next;
    });
    return err;
  };

  const handleFieldBlur = (field: InquiryField) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    validateAndSyncField(field, currentSnapshot());
  };

  const toggleScope = (scope: string) => {
    const nextScopes = selectedScopes.includes(scope)
      ? selectedScopes.filter((item) => item !== scope)
      : [...selectedScopes, scope];
    setSelectedScopes(nextScopes);
    setTouched((prev) => ({ ...prev, scopes: true }));
    if (errors.scopes || touched.scopes || submitAttempted) {
      validateAndSyncField('scopes', currentSnapshot({ scopes: nextScopes }));
    }
  };

  const handleScopeArrowKey = (e: ReactKeyboardEvent<HTMLInputElement>, index: number) => {
    const isNext = e.key === 'ArrowRight' || e.key === 'ArrowDown';
    const isPrev = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
    if (!isNext && !isPrev) return;

    e.preventDefault();
    const nextIndex = isNext
      ? (index + 1) % SCOPES.length
      : (index - 1 + SCOPES.length) % SCOPES.length;
    const nextInput = document.getElementById(`${uid}-scope-${nextIndex}`) as HTMLInputElement | null;
    nextInput?.focus();
  };

  const handleBudgetChange = (nextBudget: string) => {
    setBudget(nextBudget);
    setTouched((prev) => ({ ...prev, budget: true }));
    if (errors.budget || touched.budget || submitAttempted) {
      validateAndSyncField('budget', currentSnapshot({ budget: nextBudget }));
    }
  };

  const focusFirstInvalid = (validationErrors: InquiryErrors) => {
    if (validationErrors.scopes) {
      const firstScope = scopeFieldsetRef.current?.querySelector<HTMLInputElement>('input');
      firstScope?.focus();
      return;
    }
    if (validationErrors.budget) {
      const checkedBudget =
        budgetFieldsetRef.current?.querySelector<HTMLInputElement>('input:checked') ??
        budgetFieldsetRef.current?.querySelector<HTMLInputElement>('input');
      checkedBudget?.focus();
      return;
    }
    if (validationErrors.name) {
      nameInputRef.current?.focus();
      return;
    }
    if (validationErrors.email) {
      emailInputRef.current?.focus();
      return;
    }
    if (validationErrors.timeline) {
      timelineInputRef.current?.focus();
      return;
    }
    if (validationErrors.brief) {
      briefTextareaRef.current?.focus();
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (inFlightRef.current || submitState === 'submitting') return;

    setSubmitAttempted(true);
    setTouched({
      scopes: true,
      budget: true,
      name: true,
      email: true,
      timeline: true,
      brief: true,
    });
    setSubmitErrorMsg('');

    const snapshot = currentSnapshot();
    const validationErrors = validateInquiryPayload(snapshot);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      focusFirstInvalid(validationErrors);
      return;
    }

    inFlightRef.current = true;
    setSubmitState('submitting');

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), SUBMIT_TIMEOUT_MS);

    const endpoint =
      (import.meta.env.VITE_INQUIRY_ENDPOINT as string | undefined)?.trim() || '/api/inquiry';

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scopes: snapshot.scopes,
          budget: snapshot.budget,
          name: snapshot.name.trim(),
          email: snapshot.email.trim(),
          timeline: snapshot.timeline.trim(),
          brief: snapshot.brief.trim(),
          _gotcha: honeypot,
        }),
        signal: controller.signal,
      });

      const body = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        fields?: InquiryErrors;
      } | null;

      if (!response.ok || body?.ok === false) {
        if (body?.fields && typeof body.fields === 'object') {
          setErrors(body.fields);
          focusFirstInvalid(body.fields);
        }
        setSubmitErrorMsg(
          body?.error ||
            'Could not deliver your brief right now. Retry below or email us directly.'
        );
        setSubmitState('error');
        return;
      }

      const cleanEmail = snapshot.email.trim();
      setSubmittedEmail(cleanEmail);
      try {
        window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore storage restrictions
      }
      setSubmitState('success');
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      setSubmitErrorMsg(
        isTimeout
          ? 'Request timed out after 10 seconds. Please retry or email us directly.'
          : 'Network error while sending your brief. Please check your connection and retry.'
      );
      setSubmitState('error');
    } finally {
      window.clearTimeout(timeoutId);
      inFlightRef.current = false;
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const handleSendAnother = () => {
    setSelectedScopes([]);
    setBudget('');
    setName('');
    setEmail('');
    setTimeline('');
    setBrief('');
    setHoneypot('');
    setErrors({});
    setTouched({});
    setSubmitAttempted(false);
    setSubmitErrorMsg('');
    setSubmittedEmail('');
    setSubmitState('idle');
    try {
      window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage restrictions
    }
    requestAnimationFrame(() => {
      const firstScope = scopeFieldsetRef.current?.querySelector<HTMLInputElement>('input');
      firstScope?.focus();
    });
  };

  const handleCopyEmail = async () => {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(STUDIO_CONTACT.email);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      const triggerEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const container = dialogRef.current ?? document.body;
      const helper = document.createElement('textarea');
      helper.value = STUDIO_CONTACT.email;
      helper.setAttribute('readonly', '');
      helper.className = 'visually-hidden';
      container.appendChild(helper);
      helper.focus({ preventScroll: true });
      helper.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      } finally {
        container.removeChild(helper);
        triggerEl?.focus({ preventScroll: true });
      }
    }
    if (copied) {
      setCopiedEmail(true);
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedEmail(false), 2200);
    }
  };

  const scopeError = (touched.scopes || submitAttempted) ? errors.scopes : undefined;
  const budgetError = (touched.budget || submitAttempted) ? errors.budget : undefined;
  const nameError = (touched.name || submitAttempted) ? errors.name : undefined;
  const emailError = (touched.email || submitAttempted) ? errors.email : undefined;
  const timelineError = (touched.timeline || submitAttempted) ? errors.timeline : undefined;
  const briefError = (touched.brief || submitAttempted) ? errors.brief : undefined;

  const mailtoSubject = encodeURIComponent(
    `Project Inquiry — ${selectedScopes.length > 0 ? selectedScopes.join(', ') : 'Shaderwright Build'}`
  );
  const mailtoHref = `mailto:${STUDIO_CONTACT.email}?subject=${mailtoSubject}`;

  return (
    <dialog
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
        <div className="drawer-panel drawer-panel--wide">
          <div>
            <div className="drawer-head">
              <h2 id={titleId} className="drawer-title drawer-title--lg">
                Initiate a <em>Project</em>
              </h2>
              <button type="button" className="arch-btn" onClick={onClose}>
                Close <span className="visually-hidden">project inquiry dialog</span>
                <span aria-hidden="true"> ✕</span>
              </button>
            </div>

            {submitState === 'success' ? (
              <section className="confirm-panel" aria-live="polite">
                <div className="confirm-panel__badge">[ STATUS // BRIEF DISPATCHED ]</div>
                <h3 ref={confirmHeadingRef} tabIndex={-1} className="confirm-panel__title">
                  Brief received.
                </h3>
                <p className="confirm-panel__body">
                  We&apos;ll reply within 24 hours with technical scope, timeline, and engineering
                  approach.
                </p>
                <p className="confirm-panel__meta">
                  Confirmation will be sent to{' '}
                  <strong className="confirm-panel__email">{submittedEmail}</strong>
                </p>
                <div className="confirm-panel__actions">
                  <button type="button" className="arch-btn" onClick={handleSendAnother}>
                    Send another
                  </button>
                  <button
                    type="button"
                    className="arch-btn arch-btn--primary"
                    onClick={onClose}
                  >
                    Close
                  </button>
                </div>
              </section>
            ) : (
              <>
                <p className="drawer-intro">
                  Direct engineering, zero handoffs. We respond within 24 hours with technical
                  scope, timeline, and architectural approach.
                </p>

                <form className="form-stack" onSubmit={handleSubmit} noValidate>
                  {/* Honeypot trap — hidden from visual, keyboard & assistive tech */}
                  <div className="visually-hidden" aria-hidden="true">
                    <label htmlFor={`${uid}-website`}>Website</label>
                    <input
                      id={`${uid}-website`}
                      name="_gotcha"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                    />
                  </div>

                  <fieldset
                    ref={scopeFieldsetRef}
                    className="field-group field-fieldset"
                    aria-describedby={scopeError ? `${uid}-scope-err` : undefined}
                    aria-invalid={Boolean(scopeError)}
                    onBlur={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                        handleFieldBlur('scopes');
                      }
                    }}
                  >
                    <legend className="field-label field-label--mono">SCOPE (SELECT ONE OR MORE)</legend>
                    <div className="choice-row">
                      {SCOPES.map((scope, idx) => {
                        const inputId = `${uid}-scope-${idx}`;
                        const active = selectedScopes.includes(scope);
                        return (
                          <div key={scope} className="choice-option">
                            <input
                              id={inputId}
                              type="checkbox"
                              name="scopes"
                              value={scope}
                              checked={active}
                              aria-invalid={Boolean(scopeError)}
                              aria-describedby={scopeError ? `${uid}-scope-err` : undefined}
                              className="visually-hidden choice-input"
                              onChange={() => toggleScope(scope)}
                              onKeyDown={(e) => handleScopeArrowKey(e, idx)}
                            />
                            <label htmlFor={inputId} className="choice-pill">
                              {scope}
                            </label>
                          </div>
                        );
                      })}
                    </div>
                    {scopeError && (
                      <p id={`${uid}-scope-err`} className="field-error" role="alert">
                        {scopeError}
                      </p>
                    )}
                  </fieldset>

                  <fieldset
                    ref={budgetFieldsetRef}
                    className="field-group field-fieldset"
                    aria-describedby={budgetError ? `${uid}-budget-err` : undefined}
                    aria-invalid={Boolean(budgetError)}
                    onBlur={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                        handleFieldBlur('budget');
                      }
                    }}
                  >
                    <legend className="field-label field-label--mono">ESTIMATED BUDGET</legend>
                    <div className="budget-grid">
                      {BUDGET_TIERS.map((tier, idx) => {
                        const inputId = `${uid}-budget-${idx}`;
                        const active = budget === tier.value;
                        return (
                          <div key={tier.value} className="budget-option">
                            <input
                              id={inputId}
                              type="radio"
                              name="budget"
                              value={tier.value}
                              checked={active}
                              required
                              aria-required="true"
                              aria-invalid={Boolean(budgetError)}
                              aria-describedby={budgetError ? `${uid}-budget-err` : undefined}
                              className="visually-hidden budget-input"
                              onChange={() => handleBudgetChange(tier.value)}
                            />
                            <label htmlFor={inputId} className="budget-chip">
                              <span className="budget-chip__label">{tier.value}</span>
                              <span className="budget-chip__sub">{tier.sub}</span>
                            </label>
                          </div>
                        );
                      })}
                    </div>
                    {budgetError && (
                      <p id={`${uid}-budget-err`} className="field-error" role="alert">
                        {budgetError}
                      </p>
                    )}
                  </fieldset>

                  <div className="field-group">
                    <label className="field-label field-label--mono" htmlFor={`${uid}-name`}>
                      [ 01 // YOUR NAME ]
                    </label>
                    <input
                      ref={nameInputRef}
                      id={`${uid}-name`}
                      name="name"
                      className={`field-input--hairline${nameError ? ' is-invalid' : ''}`}
                      type="text"
                      autoComplete="name"
                      required
                      aria-required="true"
                      aria-invalid={Boolean(nameError)}
                      aria-describedby={nameError ? `${uid}-name-err` : undefined}
                      value={name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setName(val);
                        if (errors.name || touched.name || submitAttempted) {
                          validateAndSyncField('name', currentSnapshot({ name: val }));
                        }
                      }}
                      onBlur={() => handleFieldBlur('name')}
                      placeholder="Your name"
                    />
                    {nameError && (
                      <p id={`${uid}-name-err`} className="field-error" role="alert">
                        {nameError}
                      </p>
                    )}
                  </div>

                  <div className="field-group">
                    <label className="field-label field-label--mono" htmlFor={`${uid}-email`}>
                      [ 02 // WORK EMAIL ]
                    </label>
                    <input
                      ref={emailInputRef}
                      id={`${uid}-email`}
                      name="email"
                      className={`field-input--hairline${emailError ? ' is-invalid' : ''}`}
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      required
                      aria-required="true"
                      aria-invalid={Boolean(emailError)}
                      aria-describedby={emailError ? `${uid}-email-err` : undefined}
                      value={email}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEmail(val);
                        if (errors.email || touched.email || submitAttempted) {
                          validateAndSyncField('email', currentSnapshot({ email: val }));
                        }
                      }}
                      onBlur={() => handleFieldBlur('email')}
                      placeholder="you@company.com"
                    />
                    {emailError && (
                      <p id={`${uid}-email-err`} className="field-error" role="alert">
                        {emailError}
                      </p>
                    )}
                  </div>

                  <div className="field-group">
                    <label className="field-label field-label--mono" htmlFor={`${uid}-timeline`}>
                      [ 03 // TIMELINE &amp; TARGET DATE ]
                    </label>
                    <input
                      ref={timelineInputRef}
                      id={`${uid}-timeline`}
                      name="timeline"
                      className={`field-input--hairline${timelineError ? ' is-invalid' : ''}`}
                      type="text"
                      autoComplete="off"
                      aria-invalid={Boolean(timelineError)}
                      aria-describedby={timelineError ? `${uid}-timeline-err` : undefined}
                      value={timeline}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTimeline(val);
                        if (errors.timeline || touched.timeline || submitAttempted) {
                          validateAndSyncField('timeline', currentSnapshot({ timeline: val }));
                        }
                      }}
                      onBlur={() => handleFieldBlur('timeline')}
                      placeholder="e.g. Launch in 6 weeks"
                    />
                    {timelineError && (
                      <p id={`${uid}-timeline-err`} className="field-error" role="alert">
                        {timelineError}
                      </p>
                    )}
                  </div>

                  <div className="field-group">
                    <label className="field-label field-label--mono" htmlFor={`${uid}-brief`}>
                      [ 04 // PROJECT BRIEF &amp; URLS ]
                    </label>
                    <textarea
                      ref={briefTextareaRef}
                      id={`${uid}-brief`}
                      name="brief"
                      className={`field-input--hairline field-textarea--no-scroll${briefError ? ' is-invalid' : ''}`}
                      required
                      aria-required="true"
                      aria-invalid={Boolean(briefError)}
                      aria-describedby={briefError ? `${uid}-brief-err` : undefined}
                      value={brief}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBrief(val);
                        if (errors.brief || touched.brief || submitAttempted) {
                          validateAndSyncField('brief', currentSnapshot({ brief: val }));
                        }
                      }}
                      onBlur={() => handleFieldBlur('brief')}
                      placeholder="Current URL, shader goals, performance targets, or spec reference"
                    />
                    {briefError && (
                      <p id={`${uid}-brief-err`} className="field-error" role="alert">
                        {briefError}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitState === 'submitting'}
                    aria-busy={submitState === 'submitting'}
                    className="arch-btn arch-btn--primary arch-btn--full"
                  >
                    {submitState === 'submitting' ? 'Sending…' : 'Submit Project Brief →'}
                  </button>

                  {submitState === 'error' && (
                    <div className="form-status form-status--error" role="alert">
                      <p>{submitErrorMsg}</p>
                      <p className="form-status__fallback">
                        Direct fallback:{' '}
                        <a href={mailtoHref} className="studio-meta__link">
                          {STUDIO_CONTACT.email}
                        </a>
                      </p>
                    </div>
                  )}
                </form>
              </>
            )}
          </div>

          <footer className="studio-meta">
            <div className="studio-meta__contact-row">
              <span>Direct email:</span>
              <a href={mailtoHref} className="studio-meta__link">
                {STUDIO_CONTACT.email}
              </a>
              <button
                type="button"
                className="arch-btn arch-btn--compact"
                onClick={handleCopyEmail}
              >
                {copiedEmail ? 'Copied ✓' : 'Copy email'}
              </button>
            </div>
            <div className="studio-meta__social-row">
              <span>Channels:</span>
              <a
                href={STUDIO_CONTACT.discordUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="studio-meta__legal-link"
              >
                → {STUDIO_CONTACT.discordLabel}
              </a>
              <a
                href={STUDIO_CONTACT.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="studio-meta__legal-link"
              >
                → {STUDIO_CONTACT.instagramLabel}
              </a>
            </div>
          </footer>
        </div>
      </div>
    </dialog>
  );
}
