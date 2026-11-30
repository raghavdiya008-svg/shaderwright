/**
 * SHADERWRIGHT — 48-HOUR CONCEPT SKETCH & CLIENT-OFFER BRIEF DRAWER
 * Mounted into #overlays-root with:
 *   - Live prefill from Stage 04 Lab (studio name + chosen direction),
 *     Stage 02 Dossier (optional reference study), and Stage 05 Unload Scope
 *     (toggled deliverables + client-proposed budget offer & currency).
 *   - Real endpoint POST support (STUDIO_BRAND.formEndpoint for Formspree,
 *     Netlify Forms, or Resend) with loading, success, and network error states,
 *     plus clean mailto + clipboard fallback when endpoint is not yet configured.
 *   - Anti-spam honeypot field, 20-second submission cooldown rate-limit,
 *     plain privacy notice, keyboard focus trap, Esc close, and focus restore.
 */

import {
  CONCEPT_DIRECTIONS,
  DEFAULT_BRAND,
  STUDIO_BRAND,
} from './data.js';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const LAUNCH_WINDOWS = [
  { id: 'asap', label: 'Within 2 weeks' },
  { id: 'this-month', label: 'This month' },
  { id: 'next-quarter', label: 'Next quarter' },
];

const RATE_LIMIT_KEY = 'shaderwright_brief_last_sent_at';
const RATE_LIMIT_COOLDOWN_MS = 20000;

/**
 * Escapes arbitrary strings safely before inserting into HTML templates.
 *
 * @param {string} value
 * @returns {string}
 */
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Validates standard email formatting cleanly without browser popups.
 *
 * @param {string} email
 * @returns {boolean}
 */
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

/**
 * Generates a Shaderwright brief reference code (e.g. SW-48H-7F3A).
 *
 * @returns {string}
 */
function createReferenceCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let token = '';
  for (let i = 0; i < 4; i++) {
    token += chars[Math.floor(Math.random() * chars.length)];
  }
  return `SW-48H-${token}`;
}

/**
 * Copies plain text safely to clipboard with fallback.
 *
 * @param {string} text
 * @returns {Promise<boolean>}
 */
async function copyTextSafely(text) {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) {}

  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    area.style.pointerEvents = 'none';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return Boolean(ok);
  } catch (_) {
    return false;
  }
}

/**
 * Traps Tab / Shift+Tab focus cleanly inside the open drawer dialog.
 *
 * @param {HTMLElement} container
 * @param {KeyboardEvent} event
 */
function trapKeyboardFocus(container, event) {
  if (event.key !== 'Tab' || !container) return;
  const focusables = Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null && !el.classList.contains('kickoff-honeypot')
  );
  if (focusables.length === 0) return;

  const first = focusables[0];
  const last = focusables[focusables.length - 1];

  if (event.shiftKey) {
    if (document.activeElement === first || !container.contains(document.activeElement)) {
      event.preventDefault();
      last.focus();
    }
  } else if (document.activeElement === last || !container.contains(document.activeElement)) {
    event.preventDefault();
    first.focus();
  }
}

/**
 * ============================================================================
 * KICKOFF DRAWER CONTROLLER
 * ============================================================================
 */
export class KickoffDrawer {
  /**
   * @param {object} options
   * @param {HTMLElement} options.overlaysRootEl
   * @param {Function} [options.getBrandState]
   * @param {Function} [options.getScopeState]
   * @param {Function} [options.onSyncSelectedConcept]
   * @param {Function} [options.onOpen]
   * @param {Function} [options.onClose]
   * @param {Function} [options.onSubmitBrief]
   * @param {Function} [options.onClickSound]
   */
  constructor({
    overlaysRootEl,
    getBrandState,
    getScopeState,
    onSyncSelectedConcept,
    onOpen,
    onClose,
    onSubmitBrief,
    onClickSound,
  }) {
    this.rootEl = overlaysRootEl;
    this.getBrandState =
      typeof getBrandState === 'function'
        ? getBrandState
        : () => ({
            displayBrand: DEFAULT_BRAND,
            selectedIndex: 1,
            concept: CONCEPT_DIRECTIONS[1],
          });
    this.getScopeState =
      typeof getScopeState === 'function'
        ? getScopeState
        : () => ({
            selectedTiers: [],
            offerAmount: 2500,
            currencyCode: 'USD',
            formattedOffer: '$2,500 USD',
            totalDays: 17,
            formattedDays: '~17 days',
            breakdownText: '2 + 10 + 5 days',
          });
    this.onSyncSelectedConcept =
      typeof onSyncSelectedConcept === 'function' ? onSyncSelectedConcept : () => {};
    this.onOpen = typeof onOpen === 'function' ? onOpen : () => {};
    this.onClose = typeof onClose === 'function' ? onClose : () => {};
    this.onSubmitBrief = typeof onSubmitBrief === 'function' ? onSubmitBrief : () => {};
    this.onClickSound = typeof onClickSound === 'function' ? onClickSound : () => {};

    // Runtime state
    this.isDrawerOpen = false;
    this.isSubmitting = false;
    this.viewMode = 'form'; // 'form' | 'success'
    this.selectedConceptIndex = 1;
    this.selectedLaunchWindow = LAUNCH_WINDOWS[0].id;
    this.referenceProject = null;
    this.lastSubmittedBrief = null;
    this.previousActiveEl = null;

    // Preserved user draft entries between opens
    this.draft = {
      studioName: '',
      clientName: '',
      clientEmail: '',
      offerText: '',
      currentUrl: '',
      notes: '',
      honeypot: '',
    };

    // DOM Shells
    this.scrimEl = null;
    this.drawerEl = null;

    this._handleKeyDown = this._onKeyDown.bind(this);
    this._mountShell();
    this._bindGlobalEvents();
  }

  isOpen() {
    return this.isDrawerOpen;
  }

  _mountShell() {
    if (!this.rootEl) return;

    this.scrimEl = document.createElement('div');
    this.scrimEl.className = 'overlay-scrim';
    this.scrimEl.style.zIndex = '89';
    this.scrimEl.setAttribute('aria-hidden', 'true');
    this.scrimEl.addEventListener('click', () => this.close());

    this.drawerEl = document.createElement('aside');
    this.drawerEl.className = 'kickoff-drawer';
    this.drawerEl.setAttribute('role', 'dialog');
    this.drawerEl.setAttribute('aria-modal', 'true');
    this.drawerEl.setAttribute('aria-label', 'Start with the free 48-hour concept sketch');
    this.drawerEl.setAttribute('data-native-scroll', '');
    this.drawerEl.hidden = true;

    this.rootEl.append(this.scrimEl, this.drawerEl);
  }

  /**
   * Opens the Kickoff Brief Drawer pre-populated with live studio context.
   *
   * @param {object} [payload]
   */
  open(payload = {}) {
    try {
      if (!this.isDrawerOpen && document.activeElement instanceof HTMLElement) {
        this.previousActiveEl = document.activeElement;
      }

      const brandState = this.getBrandState();
      const scope = this.getScopeState();
      const incomingBrand = payload?.displayBrand || brandState.displayBrand || DEFAULT_BRAND;

      if (typeof payload?.selectedIndex === 'number') {
        this.selectedConceptIndex = Math.max(
          0,
          Math.min(CONCEPT_DIRECTIONS.length - 1, payload.selectedIndex)
        );
      } else {
        this.selectedConceptIndex =
          typeof brandState.selectedIndex === 'number' ? brandState.selectedIndex : 1;
      }

      this.draft.studioName = incomingBrand;
      this.draft.offerText = scope.formattedOffer || '$2,500 USD';
      this.referenceProject = payload?.referenceProject || null;
      this.viewMode = 'form';
      this.isSubmitting = false;

      this._render();

      this.isDrawerOpen = true;
      this.drawerEl.hidden = false;
      this.scrimEl.classList.add('is-open');

      requestAnimationFrame(() => {
        this.drawerEl.classList.add('is-open');
        const focusTarget = this.draft.clientName
          ? this.drawerEl.querySelector('#kickoff-email')
          : this.drawerEl.querySelector('#kickoff-client-name');
        focusTarget?.focus({ preventScroll: true });
      });

      this.onClickSound(1.06);
      this.onOpen('kickoff');
    } catch (err) {
      console.error('KickoffDrawer.open error:', err);
    }
  }

  close() {
    if (!this.isDrawerOpen || !this.drawerEl) return;

    this.isDrawerOpen = false;
    this.drawerEl.classList.remove('is-open');
    this.scrimEl?.classList.remove('is-open');
    this.onClickSound(0.86);
    this.onClose('kickoff');

    if (this.previousActiveEl && typeof this.previousActiveEl.focus === 'function') {
      try {
        this.previousActiveEl.focus({ preventScroll: true });
      } catch (_) {}
    }
    this.previousActiveEl = null;

    setTimeout(() => {
      if (!this.isDrawerOpen && this.drawerEl) {
        this.drawerEl.hidden = true;
      }
    }, 340);
  }

  _render() {
    if (!this.drawerEl) return;

    if (this.viewMode === 'success' && this.lastSubmittedBrief) {
      this._renderSuccessView(this.lastSubmittedBrief);
      return;
    }

    this._renderFormView();
  }

  _renderFormView() {
    const concept = CONCEPT_DIRECTIONS[this.selectedConceptIndex] || CONCEPT_DIRECTIONS[1];
    const scope = this.getScopeState();

    const tierNames =
      Array.isArray(scope.selectedTiers) && scope.selectedTiers.length > 0
        ? scope.selectedTiers.map((t) => t.name).join(' + ')
        : '48-Hour Concept Sketch';

    const refRowHtml = this.referenceProject
      ? `<div class="kickoff-context__row">
          <span>Reference Study</span>
          <strong>${escapeHtml(this.referenceProject.code)} · ${escapeHtml(this.referenceProject.title)}</strong>
        </div>`
      : '';

    const directionPillsHtml = CONCEPT_DIRECTIONS.map((dir, idx) => {
      const active = idx === this.selectedConceptIndex;
      return `<button
        type="button"
        class="kickoff-pill${active ? ' is-active' : ''}"
        data-kickoff-direction="${idx}"
        aria-pressed="${active}"
      >
        ${escapeHtml(dir.code)} · ${escapeHtml(dir.shortLabel)}
      </button>`;
    }).join('');

    const windowPillsHtml = LAUNCH_WINDOWS.map((win) => {
      const active = win.id === this.selectedLaunchWindow;
      return `<button
        type="button"
        class="kickoff-pill${active ? ' is-active' : ''}"
        data-kickoff-window="${escapeHtml(win.id)}"
        aria-pressed="${active}"
      >
        ${escapeHtml(win.label)}
      </button>`;
    }).join('');

    this.drawerEl.innerHTML = `
      <header class="kickoff-header">
        <div class="kickoff-badge">
          <span class="kickoff-badge__dot" aria-hidden="true"></span>
          <span>Free 48-Hour Concept Sketch</span>
        </div>

        <button
          type="button"
          class="dossier-icon-btn"
          data-kickoff-close
          aria-label="Close kickoff brief drawer"
          title="Close (Esc)"
        >
          ✕
        </button>
      </header>

      <div class="kickoff-scroll" data-native-scroll>
        <h2 class="kickoff-title">Start with the free sketch.</h2>
        <p class="kickoff-sub">
          Share your name, work link, and proposed budget. Within 48 hours we send a live
          homepage concept built for your studio—no upfront fee and no obligation to continue.
        </p>

        <div class="kickoff-context" aria-label="Auto-populated brief summary">
          <div class="kickoff-context__row">
            <span>Chosen Direction</span>
            <strong id="kickoff-ctx-direction">${escapeHtml(concept.code)} · ${escapeHtml(concept.name)}</strong>
          </div>
          <div class="kickoff-context__row">
            <span>Turnaround</span>
            <strong>${escapeHtml(scope.formattedDays)} (${escapeHtml(scope.breakdownText || '48h sketch')})</strong>
          </div>
          <div class="kickoff-context__row">
            <span>Deliverables</span>
            <strong title="${escapeHtml(tierNames)}">${escapeHtml(
              tierNames.length > 38 ? `${tierNames.slice(0, 36)}…` : tierNames
            )}</strong>
          </div>
          ${refRowHtml}
        </div>

        <form id="kickoff-brief-form" class="kickoff-form" novalidate>
          <!-- Anti-spam honeypot field hidden from human visitors -->
          <input
            type="text"
            name="company_website_hp"
            id="kickoff-honeypot"
            class="kickoff-honeypot"
            tabindex="-1"
            autocomplete="off"
            aria-hidden="true"
            value=""
          />

          <div class="kickoff-field">
            <label class="kickoff-label" for="kickoff-studio-name">Studio or Brand Name *</label>
            <input
              id="kickoff-studio-name"
              name="studioName"
              type="text"
              class="kickoff-input"
              maxlength="40"
              required
              placeholder="e.g. Maya Rao Films"
              value="${escapeHtml(this.draft.studioName)}"
            />
          </div>

          <div class="kickoff-field">
            <label class="kickoff-label" for="kickoff-client-name">Your Name *</label>
            <input
              id="kickoff-client-name"
              name="clientName"
              type="text"
              class="kickoff-input"
              maxlength="48"
              required
              autocomplete="name"
              placeholder="e.g. Maya Rao"
              value="${escapeHtml(this.draft.clientName)}"
            />
          </div>

          <div class="kickoff-field">
            <label class="kickoff-label" for="kickoff-email">Email *</label>
            <input
              id="kickoff-email"
              name="clientEmail"
              type="email"
              class="kickoff-input"
              maxlength="80"
              required
              autocomplete="email"
              placeholder="you@domain.com"
              value="${escapeHtml(this.draft.clientEmail)}"
            />
          </div>

          <div class="kickoff-field">
            <label class="kickoff-label" for="kickoff-offer">Your Proposed Budget Offer *</label>
            <input
              id="kickoff-offer"
              name="proposedOffer"
              type="text"
              class="kickoff-input"
              maxlength="40"
              required
              placeholder="e.g. $2,500 USD or ₹1,80,000 INR"
              value="${escapeHtml(this.draft.offerText)}"
            />
          </div>

          <div class="kickoff-field">
            <span class="kickoff-label">Direction</span>
            <div class="kickoff-pills" role="group" aria-label="Choose website direction">
              ${directionPillsHtml}
            </div>
          </div>

          <div class="kickoff-field">
            <span class="kickoff-label">Target Launch</span>
            <div class="kickoff-pills" role="group" aria-label="Choose target launch window">
              ${windowPillsHtml}
            </div>
          </div>

          <div class="kickoff-field">
            <label class="kickoff-label" for="kickoff-url">Current Site or Reel Link (Optional)</label>
            <input
              id="kickoff-url"
              name="currentUrl"
              type="url"
              class="kickoff-input"
              maxlength="160"
              placeholder="https://vimeo.com/yourreel"
              value="${escapeHtml(this.draft.currentUrl)}"
            />
          </div>

          <div class="kickoff-field">
            <label class="kickoff-label" for="kickoff-notes">Project Notes (Optional)</label>
            <textarea
              id="kickoff-notes"
              name="notes"
              class="kickoff-textarea"
              maxlength="600"
              placeholder="What are you launching, who visits the site, and what matters most?"
            >${escapeHtml(this.draft.notes)}</textarea>
          </div>

          <div id="kickoff-error" class="kickoff-error" role="alert" aria-live="polite"></div>

          <button type="submit" id="kickoff-submit-btn" class="kickoff-submit-btn">
            <span>Send brief for free 48h sketch</span>
          </button>

          <p class="kickoff-privacy">
            Privacy: We only use your email to reply with your 48-hour homepage sketch.
            Never shared, never added to a mailing list.
          </p>
        </form>
      </div>
    `;

    this._bindFormEvents();
  }

  _bindFormEvents() {
    this.drawerEl
      .querySelector('[data-kickoff-close]')
      ?.addEventListener('click', () => this.close());

    const syncField = (selector, key) => {
      const el = this.drawerEl.querySelector(selector);
      el?.addEventListener('input', (e) => {
        this.draft[key] = e.target.value;
      });
    };

    syncField('#kickoff-studio-name', 'studioName');
    syncField('#kickoff-client-name', 'clientName');
    syncField('#kickoff-email', 'clientEmail');
    syncField('#kickoff-offer', 'offerText');
    syncField('#kickoff-url', 'currentUrl');
    syncField('#kickoff-notes', 'notes');
    syncField('#kickoff-honeypot', 'honeypot');

    this.drawerEl.querySelectorAll('[data-kickoff-direction]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.kickoffDirection);
        if (Number.isNaN(idx)) return;
        this.selectedConceptIndex = idx;
        this.onClickSound(1.04);
        this.onSyncSelectedConcept(idx);

        const concept = CONCEPT_DIRECTIONS[idx];
        const ctxEl = this.drawerEl.querySelector('#kickoff-ctx-direction');
        if (ctxEl && concept) {
          ctxEl.textContent = `${concept.code} · ${concept.name}`;
        }

        this.drawerEl.querySelectorAll('[data-kickoff-direction]').forEach((p) => {
          const isMatch = Number(p.dataset.kickoffDirection) === idx;
          p.classList.toggle('is-active', isMatch);
          p.setAttribute('aria-pressed', String(isMatch));
        });
      });
    });

    this.drawerEl.querySelectorAll('[data-kickoff-window]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const winId = btn.dataset.kickoffWindow;
        if (!winId) return;
        this.selectedLaunchWindow = winId;
        this.onClickSound(0.98);

        this.drawerEl.querySelectorAll('[data-kickoff-window]').forEach((p) => {
          const isMatch = p.dataset.kickoffWindow === winId;
          p.classList.toggle('is-active', isMatch);
          p.setAttribute('aria-pressed', String(isMatch));
        });
      });
    });

    const formEl = this.drawerEl.querySelector('#kickoff-brief-form');
    const errorEl = this.drawerEl.querySelector('#kickoff-error');
    const submitBtn = this.drawerEl.querySelector('#kickoff-submit-btn');

    formEl?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (this.isSubmitting) return;

      // 1. Silent bot honeypot check
      if ((this.draft.honeypot || '').trim().length > 0) {
        this.close();
        return;
      }

      // 2. Client-side rate limit (20s cooldown)
      try {
        const lastSent = Number(sessionStorage.getItem(RATE_LIMIT_KEY) || 0);
        const remaining = RATE_LIMIT_COOLDOWN_MS - (Date.now() - lastSent);
        if (lastSent > 0 && remaining > 0) {
          if (errorEl) {
            errorEl.textContent = `Please wait ${Math.ceil(remaining / 1000)}s before sending another brief.`;
          }
          return;
        }
      } catch (_) {}

      const studioName = (this.draft.studioName || '').trim();
      const clientName = (this.draft.clientName || '').trim();
      const clientEmail = (this.draft.clientEmail || '').trim();
      const proposedOffer = (this.draft.offerText || '').trim();
      const currentUrl = (this.draft.currentUrl || '').trim();
      const notes = (this.draft.notes || '').trim();

      if (!studioName) {
        if (errorEl) errorEl.textContent = 'Enter your studio or brand name.';
        this.drawerEl.querySelector('#kickoff-studio-name')?.focus();
        return;
      }

      if (!clientName) {
        if (errorEl) errorEl.textContent = 'Enter your name.';
        this.drawerEl.querySelector('#kickoff-client-name')?.focus();
        return;
      }

      if (!isValidEmail(clientEmail)) {
        if (errorEl) errorEl.textContent = 'Enter a valid email address.';
        this.drawerEl.querySelector('#kickoff-email')?.focus();
        return;
      }

      if (!proposedOffer) {
        if (errorEl) errorEl.textContent = 'Enter a proposed budget offer (or "Flexible").';
        this.drawerEl.querySelector('#kickoff-offer')?.focus();
        return;
      }

      if (errorEl) errorEl.textContent = '';

      const concept = CONCEPT_DIRECTIONS[this.selectedConceptIndex] || CONCEPT_DIRECTIONS[1];
      const scope = this.getScopeState();
      const launchWin =
        LAUNCH_WINDOWS.find((w) => w.id === this.selectedLaunchWindow) || LAUNCH_WINDOWS[0];

      const briefRecord = {
        refCode: createReferenceCode(),
        timestamp: new Date().toISOString(),
        studioName,
        clientName,
        clientEmail,
        proposedOffer,
        currentUrl: currentUrl || 'Not provided',
        notes: notes || '48-hour homepage concept sketch requested.',
        directionCode: concept.code,
        directionName: concept.name,
        launchWindow: launchWin.label,
        estimatedTurnaround: scope.formattedDays,
        turnaroundBreakdown: scope.breakdownText || '48h sketch',
        selectedModules: (scope.selectedTiers || []).map((t) => t.name),
        referenceProject: this.referenceProject ? this.referenceProject.title : null,
        deliveredViaEndpoint: false,
      };

      // 3. Real endpoint POST (Formspree / Resend / Netlify Forms) if configured in data.js
      const endpoint = (STUDIO_BRAND.formEndpoint || '').trim();
      if (endpoint) {
        this.isSubmitting = true;
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Sending brief…';
        }

        try {
          const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify(briefRecord),
          });

          if (!response.ok) {
            throw new Error(`Endpoint returned HTTP ${response.status}`);
          }
          briefRecord.deliveredViaEndpoint = true;
        } catch (err) {
          console.error('Shaderwright brief POST error:', err);
          this.isSubmitting = false;
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Send brief for free 48h sketch';
          }
          if (errorEl) {
            errorEl.textContent = `Could not reach the form server. Email ${STUDIO_BRAND.email} directly or try again.`;
          }
          return;
        }
      }

      try {
        sessionStorage.setItem(RATE_LIMIT_KEY, String(Date.now()));
      } catch (_) {}

      this.isSubmitting = false;
      this.lastSubmittedBrief = briefRecord;
      this.viewMode = 'success';
      this.onClickSound(1.2);
      this._render();
      this.onSubmitBrief(briefRecord);
    });
  }

  _formatBriefPlainText(brief) {
    const lines = [
      `SHADERWRIGHT // 48-HOUR CONCEPT BRIEF (${brief.refCode})`,
      `--------------------------------------------------`,
      `Studio / Brand: ${brief.studioName}`,
      `Contact: ${brief.clientName} <${brief.clientEmail}>`,
      `Proposed Budget Offer: ${brief.proposedOffer}`,
      `Direction: ${brief.directionCode} · ${brief.directionName}`,
      `Estimated Turnaround: ${brief.estimatedTurnaround} (${brief.turnaroundBreakdown})`,
      `Deliverables: ${brief.selectedModules.length ? brief.selectedModules.join(', ') : '48h Concept Sketch'}`,
      `Target Launch: ${brief.launchWindow}`,
      brief.referenceProject ? `Reference Study: ${brief.referenceProject}` : null,
      `Current Site / Reel: ${brief.currentUrl}`,
      ``,
      `Notes:`,
      brief.notes,
    ];
    return lines.filter((line) => line !== null).join('\n');
  }

  _renderSuccessView(brief) {
    const plainBrief = this._formatBriefPlainText(brief);
    const contactEmail = STUDIO_BRAND.email || 'demo@gmail.com';
    const mailSubject = encodeURIComponent(
      `[Shaderwright ${brief.refCode}] 48h Concept for ${brief.studioName}`
    );
    const mailBody = encodeURIComponent(plainBrief);
    const mailtoHref = `mailto:${contactEmail}?subject=${mailSubject}&body=${mailBody}`;

    const statusBadge = brief.deliveredViaEndpoint
      ? 'Brief Delivered · Reply within 24h'
      : 'Brief Compiled · Send via Email';

    const statusCopy = brief.deliveredViaEndpoint
      ? `Your brief for <strong>${escapeHtml(brief.studioName)}</strong> has been received. Expect a personal reply at <strong>${escapeHtml(brief.clientEmail)}</strong> within 24 hours.`
      : `Your structured brief for <strong>${escapeHtml(brief.studioName)}</strong> is ready. Send it directly to <strong>${escapeHtml(contactEmail)}</strong> below or copy the plain-text summary.`;

    this.drawerEl.innerHTML = `
      <header class="kickoff-header">
        <div class="kickoff-badge">
          <span class="kickoff-badge__dot" aria-hidden="true"></span>
          <span>Ref · ${escapeHtml(brief.refCode)}</span>
        </div>

        <button
          type="button"
          class="dossier-icon-btn"
          data-kickoff-close
          aria-label="Close kickoff drawer"
          title="Close (Esc)"
        >
          ✕
        </button>
      </header>

      <div class="kickoff-scroll" data-native-scroll>
        <div class="kickoff-success">
          <span class="kickoff-success__stamp">
            <span aria-hidden="true">✓</span>
            <span>${escapeHtml(statusBadge)}</span>
          </span>

          <h2 class="kickoff-title">Brief ready, ${escapeHtml(brief.clientName)}.</h2>
          <p class="kickoff-sub">${statusCopy}</p>

          <div class="kickoff-success__card">
            <div><strong>Reference:</strong> ${escapeHtml(brief.refCode)}</div>
            <div><strong>Direction:</strong> ${escapeHtml(brief.directionCode)} · ${escapeHtml(brief.directionName)}</div>
            <div><strong>Proposed Offer:</strong> ${escapeHtml(brief.proposedOffer)}</div>
            <div><strong>Turnaround:</strong> ${escapeHtml(brief.estimatedTurnaround)}</div>
            <div><strong>Launch Target:</strong> ${escapeHtml(brief.launchWindow)}</div>
            ${
              brief.referenceProject
                ? `<div><strong>Reference Study:</strong> ${escapeHtml(brief.referenceProject)}</div>`
                : ''
            }
            <div><strong>Reply Email:</strong> ${escapeHtml(brief.clientEmail)}</div>
          </div>

          <a href="${mailtoHref}" class="kickoff-submit-btn" style="text-decoration:none;">
            <span>Open in Email App (${escapeHtml(contactEmail)})</span>
          </a>

          <div class="kickoff-success__actions">
            <button type="button" class="kickoff-secondary-btn" id="kickoff-copy-btn">
              Copy Brief Text
            </button>
            <button type="button" class="kickoff-secondary-btn" id="kickoff-edit-btn">
              Edit Brief
            </button>
            <button type="button" class="kickoff-secondary-btn" data-kickoff-close>
              Back to Site
            </button>
          </div>
        </div>
      </div>
    `;

    this.drawerEl.querySelectorAll('[data-kickoff-close]').forEach((btn) => {
      btn.addEventListener('click', () => this.close());
    });

    const copyBtn = this.drawerEl.querySelector('#kickoff-copy-btn');
    copyBtn?.addEventListener('click', async () => {
      const ok = await copyTextSafely(plainBrief);
      this.onClickSound(1.14);
      if (copyBtn) {
        copyBtn.textContent = ok ? 'Copied to Clipboard ✓' : 'Copy Unavailable';
        setTimeout(() => {
          if (copyBtn) copyBtn.textContent = 'Copy Brief Text';
        }, 2200);
      }
    });

    this.drawerEl.querySelector('#kickoff-edit-btn')?.addEventListener('click', () => {
      this.viewMode = 'form';
      this.onClickSound(0.95);
      this._render();
    });
  }

  _bindGlobalEvents() {
    window.addEventListener('keydown', this._handleKeyDown, true);
  }

  _onKeyDown(e) {
    if (!this.isDrawerOpen) return;

    if (e.key === 'Tab') {
      trapKeyboardFocus(this.drawerEl, e);
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      this.close();
    }
  }

  destroy() {
    window.removeEventListener('keydown', this._handleKeyDown, true);
  }
}