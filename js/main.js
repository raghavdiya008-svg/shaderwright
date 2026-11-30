/**
 * SHADERWRIGHT — MASTER OPTICAL VIEWPORT ORCHESTRATOR (v2.1)
 * Synchronizes:
 *   - Stage 00 Optical Calibration Boot (0% -> 100%, Wire -> Flat -> Final reveal)
 *   - Stage 01 Hero Interactive Optical Viewport:
 *       * Live Render Pipeline Switcher (Wire | Flat | Lit | Final)
 *       * Collapsible GLSL Uniform Inspector (IOR & Dispersion sliders + live code readout)
 *       * Full GLSL Fragment Shader Source Modal (`</>`) with copy-to-clipboard
 *       * Real-time 3D-projected SVG vertex callout leader lines (Tris / Draws / FPS)
 *       * Real WebGL GPU renderer telemetry readout
 *   - Stage 02 Work Spatial 16:10 Tunnel & Architectural Dock
 *   - Stage 03 Vision Stark Gallery Bone Monograph (overlapping optical flash transition)
 *   - Stage 04 Live Concept Lab (?brand= shareable, sanitized, live 3D wireframe on Card 03)
 *   - Stage 05 Architectural Commission Sheet (USD / INR / EUR offer tweening + breakdown)
 *   - Trust Modal (About / Process / FAQ), Concept Inspector, Dossier & Kickoff Drawer
 *   - Tab-visibility rAF pause, overlay WebGL quarter-rate pause, & no-WebGL static fallback.
 */

import {
  STUDIO_BRAND,
  getActiveAvailabilityLabel,
  DEFAULT_BRAND,
  CONCEPT_DIRECTIONS,
  SATELLITE_PROJECTS,
  CINEMA_VISION,
  BUDGET_CURRENCIES,
  SERVICES_TIERS,
  STUDIO_PROCESS,
  STUDIO_FAQ,
} from './data.js';
import { CinemaScroll, CINEMA_ACTS } from './scroll.js';
import { CinemaAudio } from './audio.js';
import { CinemaWorld3D, DEFAULT_SHADER_UNIFORMS } from './world3d.js';
import { StudioPreviewer } from './previewer.js';
import { KickoffDrawer } from './drawer.js';

const clamp = (val, min, max) => Math.min(max, Math.max(min, val));
const smoothstep = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / Math.max(0.00001, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/* ============================================================================
   1. PURE UTILITIES (SANITIZATION, SEEDED HASH, FORMATTING, ANALYTICS)
   ============================================================================ */

/**
 * Escapes arbitrary strings safely before inserting into HTML templates.
 *
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Sanitizes visitor-entered studio names cleanly (trims, collapses control chars,
 * safely handles Unicode/emoji, caps at 40 grapheme-safe characters).
 *
 * @param {string} raw
 * @returns {string}
 */
function sanitizeStudioName(raw) {
  const normalized = String(raw || '').replace(/[\r\n\t]+/g, ' ').trim();
  const capped = Array.from(normalized).slice(0, 40).join('');
  return capped || DEFAULT_BRAND;
}

/**
 * Deterministic 32-bit FNV-1a hash from studio name so Lab accents remain
 * reproducible and shareable across reloads.
 *
 * @param {string} text
 * @returns {number}
 */
function hashStudioSeed(text) {
  let h = 2166136261;
  const s = String(text || DEFAULT_BRAND).toLowerCase();
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Extracts a clean monogram character supporting Latin and non-Latin scripts.
 *
 * @param {string} name
 * @returns {string}
 */
function extractMonogram(name) {
  const chars = Array.from(sanitizeStudioName(name));
  const found = chars.find((ch) => /[\p{L}\p{N}]/u.test(ch));
  return (found || STUDIO_BRAND.shortMark[0] || 'S').toUpperCase();
}

/**
 * Formats currency amounts cleanly according to locale rules (e.g. INR lakhs grouping).
 *
 * @param {number} amount
 * @param {object} currencyCfg
 * @returns {string}
 */
function formatCurrencyAmount(amount, currencyCfg) {
  const safeVal = Math.max(0, Math.round(Number(amount) || 0));
  const locale = currencyCfg.code === 'INR' ? 'en-IN' : 'en-US';
  return `${currencyCfg.symbol}${safeVal.toLocaleString(locale)}`;
}

/**
 * Computes exact normalized scroll progress where a Stage 02 Work Tunnel frame
 * sits centered in front of the WebGL camera (mirrors js/world3d.js).
 *
 * @param {number} projectIndex
 * @returns {number}
 */
function getWorkProjectScrollProgress(projectIndex) {
  const total = Math.max(1, SATELLITE_PROJECTS.length);
  if (total === 1) return 0.35;
  const t = clamp(projectIndex / (total - 1), 0, 1);
  return 0.205 + t * (0.505 - 0.205);
}

/**
 * Privacy-friendly analytics hook (supports Plausible or Umami if present).
 *
 * @param {string} eventName
 * @param {object} [props]
 */
function trackEvent(eventName, props = {}) {
  try {
    if (typeof window.plausible === 'function') {
      window.plausible(eventName, { props });
    }
    if (window.umami && typeof window.umami.track === 'function') {
      window.umami.track(eventName, props);
    }
  } catch (_) {}
}

/**
 * Copies plain text safely to clipboard with textarea fallback.
 *
 * @param {string} text
 * @returns {Promise<boolean>}
 */
async function copyToClipboard(text) {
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
 * Traps Tab / Shift+Tab focus cleanly inside an open modal dialog.
 *
 * @param {HTMLElement} container
 * @param {KeyboardEvent} event
 */
function trapFocus(container, event) {
  if (event.key !== 'Tab' || !container) return;
  const focusables = Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null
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

/* ============================================================================
   2. SHARP ARCHITECTURAL STATUS TOAST
   ============================================================================ */

function createOpticalToast() {
  let toastEl = null;
  let titleEl = null;
  let subEl = null;
  let timerId = null;

  function ensureMounted() {
    if (toastEl) return;

    toastEl = document.createElement('div');
    toastEl.id = 'kiln-toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');

    Object.assign(toastEl.style, {
      position: 'fixed',
      bottom: '84px',
      left: '50%',
      zIndex: '96',
      display: 'inline-flex',
      alignItems: 'center',
      gap: '10px',
      padding: '9px 16px 9px 12px',
      borderRadius: '2px',
      backgroundColor: 'rgba(13, 13, 15, 0.96)',
      border: '1px solid rgba(244, 241, 234, 0.24)',
      color: '#F4F1EA',
      fontFamily: "var(--font-mono, 'IBM Plex Mono', monospace)",
      fontSize: '12px',
      boxShadow: '0 18px 48px rgba(0, 0, 0, 0.6)',
      pointerEvents: 'none',
      opacity: '0',
      transform: 'translate3d(-50%, 10px, 0)',
      transition: 'opacity 0.2s ease, transform 0.26s cubic-bezier(0.19, 1, 0.22, 1)',
    });

    const dot = document.createElement('span');
    Object.assign(dot.style, {
      width: '6px',
      height: '6px',
      borderRadius: '1px',
      backgroundColor: '#FF441A',
      flexShrink: '0',
    });

    titleEl = document.createElement('strong');
    titleEl.style.fontWeight = '600';

    const sep = document.createElement('span');
    sep.textContent = '·';
    sep.style.opacity = '0.45';

    subEl = document.createElement('span');
    subEl.style.color = '#B9B4AC';

    toastEl.append(dot, titleEl, sep, subEl);
    document.body.appendChild(toastEl);
  }

  return function showToast(title, subtitle = '') {
    ensureMounted();
    if (!toastEl || !titleEl || !subEl) return;

    titleEl.textContent = title;
    subEl.textContent = subtitle;
    toastEl.style.opacity = '1';
    toastEl.style.transform = 'translate3d(-50%, 0, 0)';

    if (timerId) clearTimeout(timerId);
    timerId = setTimeout(() => {
      if (!toastEl) return;
      toastEl.style.opacity = '0';
      toastEl.style.transform = 'translate3d(-50%, 10px, 0)';
    }, 2800);
  };
}

/* ============================================================================
   3. FULL GLSL FRAGMENT SHADER SOURCE MODAL (`</>` INSPECTOR TRIGGER)
   Lets technical directors and clients read & copy the actual running GLSL
   fragment shader code powering the optical crystal.
   ============================================================================ */

class GlslSourceModal {
  /**
   * @param {object} options
   * @param {HTMLElement} options.overlaysRootEl
   * @param {Function} options.getSource
   * @param {Function} options.getTelemetry
   * @param {Function} [options.onOpen]
   * @param {Function} [options.onClose]
   * @param {Function} [options.onClickSound]
   */
  constructor({ overlaysRootEl, getSource, getTelemetry, onOpen, onClose, onClickSound }) {
    this.rootEl = overlaysRootEl;
    this.getSource = typeof getSource === 'function' ? getSource : () => '';
    this.getTelemetry = typeof getTelemetry === 'function' ? getTelemetry : () => ({});
    this.onOpen = typeof onOpen === 'function' ? onOpen : () => {};
    this.onClose = typeof onClose === 'function' ? onClose : () => {};
    this.onClickSound = typeof onClickSound === 'function' ? onClickSound : () => {};

    this.isModalOpen = false;
    this.previousActiveEl = null;
    this.scrimEl = null;
    this.modalEl = null;
    this._handleKeyDown = this._onKeyDown.bind(this);

    this._mountShell();
    window.addEventListener('keydown', this._handleKeyDown, true);
  }

  isOpen() {
    return this.isModalOpen;
  }

  _mountShell() {
    if (!this.rootEl) return;

    this.scrimEl = document.createElement('div');
    this.scrimEl.className = 'overlay-scrim';
    this.scrimEl.style.zIndex = '84';
    this.scrimEl.setAttribute('aria-hidden', 'true');
    this.scrimEl.addEventListener('click', () => this.close());

    this.modalEl = document.createElement('section');
    this.modalEl.className = 'glsl-modal trust-modal';
    this.modalEl.setAttribute('role', 'dialog');
    this.modalEl.setAttribute('aria-modal', 'true');
    this.modalEl.setAttribute('aria-label', 'Active Optical Crystal GLSL Fragment Shader');
    this.modalEl.setAttribute('data-native-scroll', '');
    this.modalEl.hidden = true;

    this.rootEl.append(this.scrimEl, this.modalEl);
  }

  open() {
    if (!this.modalEl) return;

    if (!this.isModalOpen && document.activeElement instanceof HTMLElement) {
      this.previousActiveEl = document.activeElement;
    }

    const source = this.getSource() || '// Shader source unavailable in static fallback mode.';
    const telemetry = this.getTelemetry() || {};
    const modeName = String(telemetry.renderMode || 'final').toUpperCase();
    const iorStr = Number(telemetry.ior ?? 1.45).toFixed(2);
    const dispStr = Number(telemetry.dispersion ?? 0.2).toFixed(2);
    const gpuStr = telemetry.gpu || 'WebGL 2.0';

    const numberedLines = source
      .split('\n')
      .map(
        (line, idx) =>
          `<div class="glsl-line"><span class="glsl-line__num">${String(idx + 1).padStart(
            3,
            ' '
          )}</span><span class="glsl-line__code">${escapeHtml(line) || ' '}</span></div>`
      )
      .join('');

    this.modalEl.innerHTML = `
      <header class="trust-header">
        <div class="glsl-modal__meta tnum">
          <span class="glsl-modal__badge">GLSL FRAG</span>
          <span class="glsl-modal__file">OPTICAL_CRYSTAL_SHADER.frag</span>
        </div>

        <div class="dossier-controls">
          <button type="button" class="glsl-copy-btn" data-glsl-copy>
            Copy GLSL
          </button>
          <button
            type="button"
            class="dossier-icon-btn"
            data-glsl-close
            aria-label="Close GLSL source viewer"
            title="Close (Esc)"
          >
            ✕
          </button>
        </div>
      </header>

      <div class="glsl-modal__bar tnum">
        <span>PASS: <strong>${escapeHtml(modeName)}</strong></span>
        <span>uIOR: <strong>${escapeHtml(iorStr)}</strong></span>
        <span>uDispersion: <strong>${escapeHtml(dispStr)}</strong></span>
        <span>GPU: <strong>${escapeHtml(gpuStr)}</strong></span>
      </div>

      <div class="trust-scroll glsl-scroll" data-native-scroll>
        <pre class="glsl-source-block tnum"><code>${numberedLines}</code></pre>
      </div>
    `;

    this.modalEl
      .querySelector('[data-glsl-close]')
      ?.addEventListener('click', () => this.close());

    const copyBtn = this.modalEl.querySelector('[data-glsl-copy]');
    copyBtn?.addEventListener('click', async () => {
      const ok = await copyToClipboard(source);
      this.onClickSound(1.1);
      if (copyBtn) {
        copyBtn.textContent = ok ? 'Copied ✓' : 'Unavailable';
        setTimeout(() => {
          if (copyBtn) copyBtn.textContent = 'Copy GLSL';
        }, 2000);
      }
    });

    this.isModalOpen = true;
    this.modalEl.hidden = false;
    this.scrimEl.classList.add('is-open');

    requestAnimationFrame(() => {
      this.modalEl.classList.add('is-open');
      this.modalEl.querySelector('[data-glsl-close]')?.focus({ preventScroll: true });
    });

    this.onClickSound(1.06);
    this.onOpen('glsl');
  }

  close() {
    if (!this.isModalOpen || !this.modalEl) return;
    this.isModalOpen = false;
    this.modalEl.classList.remove('is-open');
    this.scrimEl?.classList.remove('is-open');
    this.onClickSound(0.88);
    this.onClose('glsl');

    if (this.previousActiveEl && typeof this.previousActiveEl.focus === 'function') {
      try {
        this.previousActiveEl.focus({ preventScroll: true });
      } catch (_) {}
    }
    this.previousActiveEl = null;

    setTimeout(() => {
      if (!this.isModalOpen && this.modalEl) {
        this.modalEl.hidden = true;
      }
    }, 300);
  }

  _onKeyDown(e) {
    if (!this.isModalOpen) return;
    if (e.key === 'Tab') {
      trapFocus(this.modalEl, e);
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

/* ============================================================================
   4. STUDIO TRUST MODAL (ABOUT / PROCESS / FAQ)
   ============================================================================ */

class StudioTrustModal {
  /**
   * @param {object} options
   * @param {HTMLElement} options.overlaysRootEl
   * @param {Function} [options.onOpen]
   * @param {Function} [options.onClose]
   * @param {Function} [options.onRequestSketch]
   * @param {Function} [options.onClickSound]
   */
  constructor({ overlaysRootEl, onOpen, onClose, onRequestSketch, onClickSound }) {
    this.rootEl = overlaysRootEl;
    this.onOpen = typeof onOpen === 'function' ? onOpen : () => {};
    this.onClose = typeof onClose === 'function' ? onClose : () => {};
    this.onRequestSketch = typeof onRequestSketch === 'function' ? onRequestSketch : () => {};
    this.onClickSound = typeof onClickSound === 'function' ? onClickSound : () => {};

    this.isModalOpen = false;
    this.activeTab = 'about';
    this.previousActiveEl = null;

    this.scrimEl = null;
    this.modalEl = null;
    this._handleKeyDown = this._onKeyDown.bind(this);

    this._mountShell();
    window.addEventListener('keydown', this._handleKeyDown, true);
  }

  isOpen() {
    return this.isModalOpen;
  }

  _mountShell() {
    if (!this.rootEl) return;

    this.scrimEl = document.createElement('div');
    this.scrimEl.className = 'overlay-scrim';
    this.scrimEl.style.zIndex = '84';
    this.scrimEl.setAttribute('aria-hidden', 'true');
    this.scrimEl.addEventListener('click', () => this.close());

    this.modalEl = document.createElement('section');
    this.modalEl.className = 'trust-modal';
    this.modalEl.setAttribute('role', 'dialog');
    this.modalEl.setAttribute('aria-modal', 'true');
    this.modalEl.setAttribute('aria-label', 'About Shaderwright, Process, and FAQ');
    this.modalEl.setAttribute('data-native-scroll', '');
    this.modalEl.hidden = true;

    this.rootEl.append(this.scrimEl, this.modalEl);
  }

  open(tab = 'about') {
    if (!this.modalEl) return;

    if (!this.isModalOpen && document.activeElement instanceof HTMLElement) {
      this.previousActiveEl = document.activeElement;
    }

    this.activeTab = ['about', 'process', 'faq'].includes(tab) ? tab : 'about';
    this._render();

    this.isModalOpen = true;
    this.modalEl.hidden = false;
    this.scrimEl.classList.add('is-open');

    requestAnimationFrame(() => {
      this.modalEl.classList.add('is-open');
      this.modalEl.querySelector('[data-trust-close]')?.focus({ preventScroll: true });
    });

    this.onClickSound(1.02);
    this.onOpen('trust');
  }

  close() {
    if (!this.isModalOpen || !this.modalEl) return;
    this.isModalOpen = false;
    this.modalEl.classList.remove('is-open');
    this.scrimEl?.classList.remove('is-open');
    this.onClickSound(0.88);
    this.onClose('trust');

    if (this.previousActiveEl && typeof this.previousActiveEl.focus === 'function') {
      try {
        this.previousActiveEl.focus({ preventScroll: true });
      } catch (_) {}
    }
    this.previousActiveEl = null;

    setTimeout(() => {
      if (!this.isModalOpen && this.modalEl) {
        this.modalEl.hidden = true;
      }
    }, 300);
  }

  _render() {
    const tabs = [
      { id: 'about', label: 'About' },
      { id: 'process', label: 'Process' },
      { id: 'faq', label: 'FAQ' },
    ];

    const tabsHtml = tabs
      .map((t) => {
        const active = t.id === this.activeTab;
        return `<button
          type="button"
          class="trust-tab${active ? ' is-active' : ''}"
          data-trust-tab="${t.id}"
          aria-pressed="${active}"
        >
          ${t.label}
        </button>`;
      })
      .join('');

    let bodyHtml = '';

    if (this.activeTab === 'about') {
      const avail = getActiveAvailabilityLabel() || 'Accepting project inquiries';
      bodyHtml = `
        <div class="trust-pane">
          <div class="trust-eyebrow">ABOUT SHADERWRIGHT</div>
          <h2 class="trust-heading">Who is behind the viewport.</h2>
          <p class="trust-lead">${escapeHtml(STUDIO_BRAND.founderBio)}</p>

          <div class="trust-meta-grid">
            <div class="trust-meta-card">
              <div class="trust-meta-label">Founder</div>
              <div class="trust-meta-val">${escapeHtml(STUDIO_BRAND.founderName)}</div>
            </div>
            <div class="trust-meta-card">
              <div class="trust-meta-label">Location &amp; Hours</div>
              <div class="trust-meta-val">${escapeHtml(STUDIO_BRAND.location)}</div>
            </div>
            <div class="trust-meta-card">
              <div class="trust-meta-label">Availability</div>
              <div class="trust-meta-val">${escapeHtml(avail)}</div>
            </div>
            <div class="trust-meta-card">
              <div class="trust-meta-label">Direct Email</div>
              <div class="trust-meta-val">
                <a href="mailto:${escapeHtml(STUDIO_BRAND.email)}">${escapeHtml(STUDIO_BRAND.email)}</a>
              </div>
            </div>
          </div>

          <p class="trust-note">
            Every build is engineered directly in semantic HTML, CSS, JavaScript, and Three.js/GLSL—never
            outsourced and never assembled from recycled themes.
          </p>
        </div>
      `;
    } else if (this.activeTab === 'process') {
      const stepsHtml = STUDIO_PROCESS.map(
        (step) => `<article class="trust-step-card">
          <span class="trust-step-num">${escapeHtml(step.step)}</span>
          <div>
            <h3 class="trust-step-title">${escapeHtml(step.title)}</h3>
            <p class="trust-step-detail">${escapeHtml(step.detail)}</p>
          </div>
        </article>`
      ).join('');

      bodyHtml = `
        <div class="trust-pane">
          <div class="trust-eyebrow">HOW WE WORK</div>
          <h2 class="trust-heading">Brief to launch in four plain steps.</h2>
          <div class="trust-steps-list">${stepsHtml}</div>
        </div>
      `;
    } else {
      const faqHtml = STUDIO_FAQ.map(
        (item) => `<article class="trust-faq-item">
          <h3 class="trust-faq-q">${escapeHtml(item.q)}</h3>
          <p class="trust-faq-a">${escapeHtml(item.a)}</p>
        </article>`
      ).join('');

      bodyHtml = `
        <div class="trust-pane">
          <div class="trust-eyebrow">FREQUENTLY ASKED QUESTIONS</div>
          <h2 class="trust-heading">Hosting, ownership, revisions, and offers.</h2>
          <div class="trust-faq-list">${faqHtml}</div>
        </div>
      `;
    }

    this.modalEl.innerHTML = `
      <header class="trust-header">
        <div class="trust-tabs" role="tablist" aria-label="Studio information sections">
          ${tabsHtml}
        </div>
        <button
          type="button"
          class="dossier-icon-btn"
          data-trust-close
          aria-label="Close studio info modal"
          title="Close (Esc)"
        >
          ✕
        </button>
      </header>

      <div class="trust-scroll" data-native-scroll>
        ${bodyHtml}
      </div>

      <footer class="trust-footer">
        <span class="trust-stamp">SW · Shaderwright ${escapeHtml(STUDIO_BRAND.foundedYear)}</span>
        <button type="button" class="dossier-cta" data-trust-sketch>
          <span>Start with the free sketch</span>
        </button>
      </footer>
    `;

    this.modalEl.querySelectorAll('[data-trust-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.dataset.trustTab;
        if (!nextTab || nextTab === this.activeTab) return;
        this.activeTab = nextTab;
        this.onClickSound(1.0);
        this._render();
      });
    });

    this.modalEl
      .querySelector('[data-trust-close]')
      ?.addEventListener('click', () => this.close());

    this.modalEl
      .querySelector('[data-trust-sketch]')
      ?.addEventListener('click', () => {
        this.close();
        this.onRequestSketch();
      });
  }

  _onKeyDown(e) {
    if (!this.isModalOpen) return;
    if (e.key === 'Tab') {
      trapFocus(this.modalEl, e);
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

/* ============================================================================
   5. STAGE 04 LAB CARD 03 — LIVE 3D WIREFRAME OCTAHEDRON CANVAS RENDERER
   Runs inside the unified rAF loop only when Stage 04 Lab is visible so zero
   CPU cycles are wasted on other stages or hidden tabs.
   ============================================================================ */

function createLab3DCanvasRenderer(canvasEl, prefersReducedMotion) {
  if (!canvasEl) {
    return {
      update() {},
      setAccent() {},
      setHover() {},
      pulse() {},
    };
  }

  const ctx = canvasEl.getContext('2d');
  if (!ctx) {
    return {
      update() {},
      setAccent() {},
      setHover() {},
      pulse() {},
    };
  }

  let angleY = 0.45;
  let angleX = 0.36;
  let spinBoost = 0;
  let hovering = false;
  let accentHex = '#FF441A';

  const baseVertices = [
    [0, -1.28, 0],
    [0.92, 0, 0],
    [0, 0, 0.92],
    [-0.92, 0, 0],
    [0, 0, -0.92],
    [0, 1.28, 0],
  ];

  const edges = [
    [0, 1], [0, 2], [0, 3], [0, 4],
    [1, 2], [2, 3], [3, 4], [4, 1],
    [5, 1], [5, 2], [5, 3], [5, 4],
  ];

  function projectPoint(x, y, z, cx, cy, scale) {
    const cosY = Math.cos(angleY);
    const sinY = Math.sin(angleY);
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;

    const cosX = Math.cos(angleX);
    const sinX = Math.sin(angleX);
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;

    const fov = 4.6;
    const depth = fov / (fov + z2);
    return {
      x: cx + x1 * scale * depth,
      y: cy + y2 * scale * depth,
      z: z2,
      depth,
    };
  }

  function update(dt) {
    const parent = canvasEl.parentElement;
    if (!parent) return;

    const rect = parent.getBoundingClientRect();
    const cssW = Math.max(140, Math.round(rect.width));
    const cssH = Math.max(96, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);

    if (canvasEl.width !== targetW || canvasEl.height !== targetH) {
      canvasEl.width = targetW;
      canvasEl.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const speed = prefersReducedMotion ? 0.08 : (hovering ? 1.35 : 0.62) + spinBoost * 3.8;
    angleY += dt * speed;
    angleX = 0.36 + Math.sin(angleY * 0.55) * 0.14;
    spinBoost *= Math.pow(0.05, dt);

    const cx = cssW * 0.75;
    const cy = cssH * 0.52;
    const scale = Math.min(cssW, cssH) * 0.255;

    // Projected octahedron prism
    const projected = baseVertices.map(([vx, vy, vz]) =>
      projectPoint(vx, vy, vz, cx, cy, scale)
    );

    // Subtle translucent obsidian core silhouette
    ctx.beginPath();
    ctx.moveTo(projected[0].x, projected[0].y);
    ctx.lineTo(projected[1].x, projected[1].y);
    ctx.lineTo(projected[5].x, projected[5].y);
    ctx.lineTo(projected[3].x, projected[3].y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(20, 20, 26, 0.58)';
    ctx.fill();

    // Inner optical vertical spine
    ctx.beginPath();
    ctx.moveTo(projected[0].x, projected[0].y);
    ctx.lineTo(projected[5].x, projected[5].y);
    ctx.strokeStyle = 'rgba(37, 85, 255, 0.55)';
    ctx.lineWidth = 1.0;
    ctx.stroke();

    // Crisp faceted wireframe edges
    ctx.beginPath();
    for (let i = 0; i < edges.length; i++) {
      const a = projected[edges[i][0]];
      const b = projected[edges[i][1]];
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.strokeStyle = 'rgba(244, 241, 234, 0.62)';
    ctx.lineWidth = 1.05;
    ctx.stroke();

    // Tilted accent orbital ring + live tracking node
    const orbitSteps = 44;
    const orbitR = 1.48;
    const tilt = 0.42;
    ctx.beginPath();
    for (let i = 0; i <= orbitSteps; i++) {
      const theta = (i / orbitSteps) * Math.PI * 2;
      const ox = Math.cos(theta) * orbitR;
      const oz = Math.sin(theta) * orbitR;
      const oy = Math.sin(theta) * orbitR * Math.sin(tilt);
      const pt = projectPoint(ox, oy, oz * Math.cos(tilt), cx, cy, scale);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Glowing orbital satellite bead
    const satTheta = angleY * 1.4;
    const satPt = projectPoint(
      Math.cos(satTheta) * orbitR,
      Math.sin(satTheta) * orbitR * Math.sin(tilt),
      Math.sin(satTheta) * orbitR * Math.cos(tilt),
      cx,
      cy,
      scale
    );
    ctx.beginPath();
    ctx.arc(satPt.x, satPt.y, 2.8 * satPt.depth, 0, Math.PI * 2);
    ctx.fillStyle = '#F4F1EA';
    ctx.fill();
  }

  return {
    update,
    setAccent(hex) {
      if (hex) accentHex = hex;
    },
    setHover(isHovering) {
      hovering = Boolean(isHovering);
    },
    pulse() {
      spinBoost = 1.0;
    },
  };
}

/* ============================================================================
   6. SHADERWRIGHT MASTER BOOTSTRAP
   ============================================================================ */

function initShaderwright() {
  try {
    const showToast = createOpticalToast();
    const prefersReducedMotion = Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );

    // ------------------------------------------------------------------------
    // 1. CORE DOM REFERENCES
    // ------------------------------------------------------------------------
    const canvasEl = document.getElementById('cinema-webgl');
    const overlaysRootEl = document.getElementById('overlays-root');

    // Stage 00 Boot Loader
    const introOverlayEl = document.getElementById('intro-overlay');
    const introTempEl = document.getElementById('intro-temp');
    const introFillEl = document.getElementById('intro-fill');
    const introStatusEl = document.getElementById('intro-status');
    const introSkipBtn = document.getElementById('intro-skip-btn');

    // Persistent HUD Chrome
    const cinemaHudEl = document.getElementById('cinema-hud');
    const navButtons = Array.from(document.querySelectorAll('.cinema-nav__btn[data-act]'));
    const railDots = Array.from(document.querySelectorAll('.cinema-rail__dot[data-act]'));
    const railFillEl = document.getElementById('rail-fill');
    const hudActLabelEl = document.getElementById('hud-act-label');
    const hudTempReadoutEl = document.getElementById('hud-temp-readout');
    const scrollCueEl = document.getElementById('scroll-cue');
    const audioToggleBtn = document.getElementById('audio-toggle-btn');
    const audioToggleLabelEl = document.getElementById('audio-toggle-label');

    // 3D-Projected Vertex Callout SVG Layer
    const calloutLayerEl = document.getElementById('callout-layer');
    const calloutSvgEl = document.getElementById('callout-svg');
    const calloutNodes = [0, 1, 2].map((i) => ({
      line: document.getElementById(`callout-line-${i}`),
      dot: document.getElementById(`callout-dot-${i}`),
      label: document.getElementById(`callout-label-${i}`),
    }));
    const calloutValTrisEl = document.getElementById('callout-val-tris');
    const calloutValDrawsEl = document.getElementById('callout-val-draws');
    const calloutValFpsEl = document.getElementById('callout-val-fps');

    // Stage 01 Hero Pipeline Switcher & Collapsible GLSL Inspector
    const pipelineBtns = Array.from(document.querySelectorAll('.pipeline-btn[data-render-mode]'));
    const shaderInspectorEl = document.getElementById('shader-inspector');
    const shaderCollapseBtn = document.getElementById('shader-collapse-btn');
    const shaderSourceBtn = document.getElementById('shader-source-btn');
    const codeIorEl = document.getElementById('code-ior');
    const codeDispEl = document.getElementById('code-disp');
    const sliderIorEl = document.getElementById('slider-ior');
    const valIorEl = document.getElementById('val-ior');
    const sliderDispEl = document.getElementById('slider-dispersion');
    const valDispEl = document.getElementById('val-dispersion');
    const shaderResetBtn = document.getElementById('shader-reset-btn');
    const gpuReadoutEl = document.getElementById('gpu-readout');

    // Hero inline availability cue (auto-hides if expired/disabled in data.js)
    const heroAvailBadgeEl = document.getElementById('hero-availability-badge');
    const heroAvailTextEl = document.getElementById('hero-availability-text');
    const activeAvailability = getActiveAvailabilityLabel();
    if (heroAvailBadgeEl) {
      if (activeAvailability) {
        heroAvailBadgeEl.hidden = false;
        if (heroAvailTextEl) heroAvailTextEl.textContent = activeAvailability;
      } else {
        heroAvailBadgeEl.hidden = true;
      }
    }

    // 5 Stage Sections
    const actSections = {
      hero: document.getElementById('act-hero'),
      work: document.getElementById('act-work'),
      vision: document.getElementById('act-vision'),
      lab: document.getElementById('act-lab'),
      scope: document.getElementById('act-scope'),
    };

    // Stage 02 Work Dock & Reticle
    const workDockEyebrowEl = document.getElementById('work-dock-eyebrow');
    const workDockTitleEl = document.getElementById('work-dock-title');
    const workDockSubEl = document.getElementById('work-dock-sub');
    const workPagerEl = document.getElementById('work-pager');
    const workDockOpenBtn = document.getElementById('work-dock-open-btn');
    const workReticleEl = document.getElementById('work-reticle');
    const workReticleLabelEl = document.getElementById('work-reticle-label');

    // Stage 03 Vision
    const visionEyebrowEl = document.getElementById('vision-eyebrow');
    const visionHeadlineEl = document.getElementById('vision-headline');
    const visionSubcopyEl = document.getElementById('vision-subcopy');
    const visionFactsEl = document.getElementById('vision-facts');

    // Stage 04 Live Concept Lab
    const labBrandForm = document.getElementById('lab-brand-form');
    const labBrandInput = document.getElementById('lab-brand-input');
    const labBrandClear = document.getElementById('lab-brand-clear');
    const labPresetsEl = document.getElementById('lab-presets');
    const labShareBtn = document.getElementById('lab-share-btn');
    const labCards = Array.from(document.querySelectorAll('.lab-card[data-lab-card]'));
    const labProofFactEl = document.getElementById('lab-proof-fact');
    const labClaimBtn = document.getElementById('lab-claim-btn');
    const lab3dCanvasEl = document.getElementById('lab-3d-canvas');

    // Stage 05 Architectural Commission Sheet
    const scopeModulesEl = document.getElementById('scope-modules');
    const scopeCurrencyBarEl = document.getElementById('scope-currency-bar');
    const scopeOfferFormattedEl = document.getElementById('scope-offer-formatted');
    const scopeOfferCodeEl = document.getElementById('scope-offer-code');
    const scopeOfferSymbolEl = document.getElementById('scope-offer-symbol');
    const scopeOfferInputEl = document.getElementById('scope-offer-input');
    const scopeOfferRangeEl = document.getElementById('scope-offer-range');
    const scopeTotalDaysEl = document.getElementById('scope-total-days');
    const scopeDaysBreakdownEl = document.getElementById('scope-days-breakdown');
    const scopeCtxBrandEl = document.getElementById('scope-ctx-brand');
    const scopeCtxDirectionEl = document.getElementById('scope-ctx-direction');
    const scopeLaunchBtn = document.getElementById('scope-launch-btn');
    const scopeContactEmailEl = document.getElementById('scope-contact-email');

    if (scopeContactEmailEl && STUDIO_BRAND.email) {
      scopeContactEmailEl.textContent = STUDIO_BRAND.email;
      scopeContactEmailEl.href = `mailto:${STUDIO_BRAND.email}`;
    }

    // ------------------------------------------------------------------------
    // 2. SHARED REACTIVE STATE
    // ------------------------------------------------------------------------
    let isIntroComplete = prefersReducedMotion;
    let isStaticFallback = false;
    let focusedProject = SATELLITE_PROJECTS[0] || null;
    let hoveredProject = null;
    let isLabVisible = false;

    let initialUrlBrand = '';
    try {
      const params = new URLSearchParams(window.location.search);
      const qBrand = params.get('brand');
      if (qBrand && qBrand.trim()) {
        initialUrlBrand = Array.from(qBrand.trim()).slice(0, 40).join('');
      }
    } catch (_) {}

    const brandState = {
      rawBrand: initialUrlBrand,
      displayBrand: sanitizeStudioName(initialUrlBrand),
      selectedIndex: 1, // Default: 02 Editorial Grid
    };

    const selectedScopeIds = new Set(
      SERVICES_TIERS.filter((t) => t.defaultSelected || t.locked).map((t) => t.id)
    );

    const offerState = {
      currencyIndex: 0,
      amount: BUDGET_CURRENCIES[0].defaultOffer,
      displayedAmount: BUDGET_CURRENCIES[0].defaultOffer,
    };

    const getCurrencyConfig = () =>
      BUDGET_CURRENCIES[offerState.currencyIndex] || BUDGET_CURRENCIES[0];

    const getBrandState = () => ({
      ...brandState,
      concept: CONCEPT_DIRECTIONS[brandState.selectedIndex] || CONCEPT_DIRECTIONS[1],
    });

    const getScopeState = () => {
      const cfg = getCurrencyConfig();
      const selectedTiers = SERVICES_TIERS.filter((t) => selectedScopeIds.has(t.id));
      const totalDays = selectedTiers.reduce((sum, t) => sum + (Number(t.days) || 0), 0);
      const breakdownList = selectedTiers.map((t) => Number(t.days) || 0).filter((d) => d > 0);
      const breakdownText =
        breakdownList.length > 1
          ? `${breakdownList.join(' + ')} days`
          : `${totalDays <= 2 ? '48 hours' : `${totalDays} days`}`;

      return {
        selectedTiers,
        offerAmount: offerState.amount,
        currencyCode: cfg.code,
        formattedOffer: `${formatCurrencyAmount(offerState.amount, cfg)} ${cfg.code}`,
        totalDays,
        formattedDays: totalDays <= 2 ? '48 hours' : `~${totalDays} days`,
        breakdownText,
      };
    };

    // Module references
    let scroll = null;
    let world3d = null;
    let audio = null;
    let previewer = null;
    let drawer = null;
    let trustModal = null;
    let glslModal = null;

    const lab3dRenderer = createLab3DCanvasRenderer(lab3dCanvasEl, prefersReducedMotion);

    const isAnyOverlayOpen = () =>
      Boolean(
        previewer?.isOpen() ||
        drawer?.isOpen() ||
        trustModal?.isOpen() ||
        glslModal?.isOpen()
      );

    const syncOverlayLockState = () => {
      const overlayOpen = isAnyOverlayOpen();
      world3d?.setOverlayPaused(overlayOpen);

      if (!scroll || isStaticFallback) return;
      if (!isIntroComplete || overlayOpen) {
        scroll.lock();
      } else {
        scroll.unlock();
      }
    };

    // ------------------------------------------------------------------------
    // 3. PROCEDURAL WEB AUDIO ENGINE (STRICTLY OFF BY DEFAULT)
    // ------------------------------------------------------------------------
    audio = new CinemaAudio({
      masterVolume: 0.34,
      onStateChange: ({ isEnabled }) => {
        audioToggleBtn?.classList.toggle('is-on', isEnabled);
        audioToggleBtn?.setAttribute('aria-pressed', String(isEnabled));
        if (audioToggleLabelEl) {
          audioToggleLabelEl.textContent = isEnabled ? 'Sound On' : 'Sound Off';
        }
      },
    });

    audioToggleBtn?.addEventListener('click', async () => {
      const enabled = await audio.toggle();
      trackEvent('audio_toggle', { enabled });
      showToast(
        enabled ? 'Audio On' : 'Audio Muted',
        enabled ? 'Ambient soundscape & tactile clicks active' : 'Studio sound off'
      );
    });

    // ------------------------------------------------------------------------
    // 4. TIMELINE SCROLL ENGINE + LIVE URL HASH SYNC
    // ------------------------------------------------------------------------
    const STAGE_LABELS = {
      hero: '01 Viewport',
      work: '02 Work',
      vision: '03 Vision',
      lab: '04 Lab',
      scope: '05 Pricing',
    };

    scroll = new CinemaScroll({
      totalRunway: 7200,
      damping: 7.8,
      velocityScale: 24,
      startLocked: !isIntroComplete,
      onActChange: (act) => {
        navButtons.forEach((btn) => {
          const isCurrent = btn.dataset.act === act.id;
          btn.classList.toggle('is-active', isCurrent);
          if (isCurrent) btn.setAttribute('aria-current', 'step');
          else btn.removeAttribute('aria-current');
        });
        railDots.forEach((dot) => {
          dot.classList.toggle('is-active', dot.dataset.act === act.id);
        });
        if (hudActLabelEl) {
          hudActLabelEl.textContent = STAGE_LABELS[act.id] || `${act.code} ${act.label}`;
        }

        // Sync URL hash cleanly on stage transitions without clobbering #work/<slug>
        if (
          isIntroComplete &&
          !window.location.hash.startsWith('#work/') &&
          typeof history !== 'undefined' &&
          history.replaceState
        ) {
          try {
            const nextHash = `#${act.hash}`;
            if (window.location.hash !== nextHash) {
              history.replaceState(null, '', nextHash);
            }
          } catch (_) {}
        }

        if (isIntroComplete) {
          audio.playActTransition(act.index);
        }
      },
    });

    // ------------------------------------------------------------------------
    // 5. STAGE 01 HERO — PIPELINE SWITCHER, UNIFORM INSPECTOR & 3D CALLOUTS
    // ------------------------------------------------------------------------
    const syncShaderInspectorUI = (modeKey, ior, dispersion) => {
      const iorStr = Number(ior).toFixed(2);
      const dispStr = Number(dispersion).toFixed(2);

      pipelineBtns.forEach((btn) => {
        const isCurrent = btn.dataset.renderMode === modeKey;
        btn.classList.toggle('is-active', isCurrent);
        btn.setAttribute('aria-pressed', String(isCurrent));
      });

      if (sliderIorEl) sliderIorEl.value = iorStr;
      if (valIorEl) valIorEl.textContent = iorStr;
      if (codeIorEl) codeIorEl.textContent = iorStr;

      if (sliderDispEl) sliderDispEl.value = dispStr;
      if (valDispEl) valDispEl.textContent = dispStr;
      if (codeDispEl) codeDispEl.textContent = dispStr;
    };

    pipelineBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.renderMode;
        if (!mode) return;
        audio.playClick(1.06);
        world3d?.setRenderMode(mode);
        pipelineBtns.forEach((b) => {
          const active = b.dataset.renderMode === mode;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        trackEvent('pipeline_mode', { mode });
      });
    });

    sliderIorEl?.addEventListener('input', (e) => {
      const nextIor = Number(e.target.value);
      if (Number.isNaN(nextIor)) return;
      const formatted = nextIor.toFixed(2);
      if (valIorEl) valIorEl.textContent = formatted;
      if (codeIorEl) codeIorEl.textContent = formatted;
      world3d?.setUniforms({ ior: nextIor });
    });

    sliderDispEl?.addEventListener('input', (e) => {
      const nextDisp = Number(e.target.value);
      if (Number.isNaN(nextDisp)) return;
      const formatted = nextDisp.toFixed(2);
      if (valDispEl) valDispEl.textContent = formatted;
      if (codeDispEl) codeDispEl.textContent = formatted;
      world3d?.setUniforms({ dispersion: nextDisp });
    });

    shaderResetBtn?.addEventListener('click', () => {
      audio.playClick(0.94);
      world3d?.resetShaderControls();
      syncShaderInspectorUI(
        DEFAULT_SHADER_UNIFORMS.mode,
        DEFAULT_SHADER_UNIFORMS.ior,
        DEFAULT_SHADER_UNIFORMS.dispersion
      );
      showToast('Uniforms Reset', 'Final pass · IOR 1.45 · Dispersion 0.20');
    });

    shaderCollapseBtn?.addEventListener('click', () => {
      if (!shaderInspectorEl) return;
      const collapsed = shaderInspectorEl.classList.toggle('is-collapsed');
      shaderCollapseBtn.setAttribute('aria-expanded', String(!collapsed));
      const chev = shaderCollapseBtn.querySelector('.shader-inspector__chev');
      if (chev) chev.textContent = collapsed ? '+' : '−';
      audio.playClick(collapsed ? 0.92 : 1.05);
    });

    /**
     * Renders razor-sharp 45°-elbow SVG leader lines pinned to the outer crystal
     * silhouette and pulled cleanly into unobstructed obsidian negative space.
     *
     * @param {{ visible: boolean, opacity?: number, points: Array<{x:number,y:number}>, vw: number, vh: number }} data
     */
    const update3DCallouts = ({ visible, opacity = 1, points = [], vw = 1440, vh = 900 }) => {
      if (!calloutLayerEl || !calloutSvgEl) return;

      // Hide gracefully if viewport is too narrow to keep clean separation from HUD chrome
      if (!visible || points.length < 3 || vw < 940) {
        calloutLayerEl.classList.remove('is-visible');
        return;
      }

      calloutLayerEl.classList.add('is-visible');
      calloutLayerEl.style.opacity = opacity.toFixed(3);
      calloutSvgEl.setAttribute('viewBox', `0 0 ${vw} ${vh}`);

      const leftBound = Math.max(300, vw * 0.30);
      const rightBound = vw - 278;

      // [0] Top-Left (Tris) | [1] Right Equator (Draws) | [2] Bottom-Left (FPS)
      const specs = [
        { side: 'left', dx: -26, dy: -28, shelf: -92 },
        { side: 'right', dx: 24, dy: -22, shelf: 76 },
        { side: 'left', dx: -26, dy: 24, shelf: -86 },
      ];

      points.forEach((pt, idx) => {
        const node = calloutNodes[idx];
        const cfg = specs[idx];
        if (!node || !cfg) return;

        const px = clamp(pt.x, 120, vw - 120);
        const py = clamp(pt.y, 92, vh - 102);

        const elbowY = clamp(py + cfg.dy, 102, vh - 106);
        let elbowX;
        let endX;

        if (cfg.side === 'left') {
          elbowX = Math.max(leftBound + 72, px + cfg.dx);
          endX = Math.max(leftBound, elbowX + cfg.shelf);
        } else {
          elbowX = Math.min(rightBound - 62, px + cfg.dx);
          endX = Math.min(rightBound, elbowX + cfg.shelf);
        }

        if (node.dot) {
          node.dot.setAttribute('cx', px.toFixed(1));
          node.dot.setAttribute('cy', py.toFixed(1));
        }

        if (node.line) {
          node.line.setAttribute(
            'points',
            `${px.toFixed(1)},${py.toFixed(1)} ${elbowX.toFixed(1)},${elbowY.toFixed(
              1
            )} ${endX.toFixed(1)},${elbowY.toFixed(1)}`
          );
        }

        if (node.label) {
          const labelX = cfg.side === 'left' ? endX : elbowX + 6;
          const labelY = elbowY - 22;
          node.label.style.transform = `translate3d(${labelX.toFixed(1)}px, ${labelY.toFixed(
            1
          )}px, 0)`;
        }
      });
    };

    const updateTelemetryUI = (telemetry) => {
      if (!telemetry) return;
      if (calloutValTrisEl && typeof telemetry.tris === 'number') {
        calloutValTrisEl.textContent = telemetry.tris.toLocaleString('en-US');
      }
      if (calloutValDrawsEl && typeof telemetry.drawCalls === 'number') {
        calloutValDrawsEl.textContent = String(telemetry.drawCalls);
      }
      if (typeof telemetry.fps === 'number') {
        if (calloutValFpsEl) {
          calloutValFpsEl.textContent = telemetry.fps.toFixed(1);
        }
        if (hudTempReadoutEl) {
          hudTempReadoutEl.textContent = `${Math.round(clamp(telemetry.fps, 1, 144))} FPS`;
        }
      }
      if (gpuReadoutEl && telemetry.gpu) {
        gpuReadoutEl.textContent = telemetry.gpu;
        gpuReadoutEl.title = `Active WebGL Renderer: ${telemetry.gpu}`;
      }
    };

    // ------------------------------------------------------------------------
    // 6. STAGE 02 WORK DOCK & PAGINATION
    // ------------------------------------------------------------------------
    const updateWorkDock = (project, index) => {
      if (!project) return;
      focusedProject = project;

      if (workDockEyebrowEl) {
        workDockEyebrowEl.textContent = `${project.code} · ${(
          project.statusBadge || 'Concept · 2026'
        ).toUpperCase()} · ${project.category.toUpperCase()}`;
      }
      if (workDockTitleEl) {
        workDockTitleEl.textContent = project.title;
      }
      if (workDockSubEl) {
        workDockSubEl.textContent = project.summary;
      }

      workPagerEl?.querySelectorAll('.work-pager__dot').forEach((btn, idx) => {
        const isCurrent = idx === index;
        btn.classList.toggle('is-active', isCurrent);
        btn.setAttribute('aria-pressed', String(isCurrent));
      });
    };

    if (workPagerEl) {
      workPagerEl.innerHTML = SATELLITE_PROJECTS.map(
        (proj, idx) => `<button
          type="button"
          class="work-pager__dot${idx === 0 ? ' is-active' : ''}"
          data-work-idx="${idx}"
          aria-label="Jump to ${escapeHtml(proj.title)}"
          aria-pressed="${idx === 0}"
          title="${escapeHtml(proj.title)}"
        >0${idx + 1}</button>`
      ).join('');

      workPagerEl.addEventListener('click', (e) => {
        const dot = e.target.closest('[data-work-idx]');
        if (!dot) return;
        const idx = Number(dot.dataset.workIdx);
        if (Number.isNaN(idx)) return;
        audio.playClick(1.04);
        scroll.scrollToProgress(getWorkProjectScrollProgress(idx));
      });
    }

    if (focusedProject) {
      updateWorkDock(focusedProject, 0);
    }

    // ------------------------------------------------------------------------
    // 7. STAGE 03 VISION POPULATION (PLAIN VOICE, 3 VERIFIABLE FACTS)
    // ------------------------------------------------------------------------
    if (visionEyebrowEl) visionEyebrowEl.textContent = CINEMA_VISION.eyebrow;
    if (visionHeadlineEl) visionHeadlineEl.textContent = CINEMA_VISION.headline;
    if (visionSubcopyEl) visionSubcopyEl.textContent = CINEMA_VISION.subcopy;
    if (visionFactsEl) {
      visionFactsEl.innerHTML = CINEMA_VISION.facts
        .map(
          (fact) => `<article class="vision-pillar">
            <div class="vision-pillar__head">
              <span class="vision-pillar__code">${escapeHtml(fact.code)}</span>
              <h3 class="vision-pillar__title">${escapeHtml(fact.title)}</h3>
            </div>
            <p class="vision-pillar__detail">${escapeHtml(fact.detail)}</p>
          </article>`
        )
        .join('');
    }

    // ------------------------------------------------------------------------
    // 8. STAGE 04 — DETERMINISTIC, SANITIZED, SHAREABLE LIVE CONCEPT LAB
    // ------------------------------------------------------------------------
    const LAB_SEED_ACCENTS = ['#FF441A', '#D9320E', '#2555FF', '#E85325'];

    const applyStudioName = (rawInput, syncUrlParam = false) => {
      const cleanRaw = Array.from(String(rawInput || '').replace(/[\r\n\t]+/g, ' '))
        .slice(0, 40)
        .join('');
      const displayFull = sanitizeStudioName(cleanRaw);
      const monogram = extractMonogram(displayFull);
      const seed = hashStudioSeed(displayFull);
      const seededAccent = LAB_SEED_ACCENTS[seed % LAB_SEED_ACCENTS.length];

      brandState.rawBrand = cleanRaw;
      brandState.displayBrand = displayFull;

      document.querySelectorAll('[data-brand-full]').forEach((el) => {
        el.textContent = displayFull;
      });
      document.querySelectorAll('[data-brand-monogram]').forEach((el) => {
        el.textContent = monogram;
      });

      document.querySelectorAll('[data-lab-accent-fill]').forEach((el) => {
        el.setAttribute('fill', seededAccent);
      });
      document.querySelectorAll('[data-lab-accent-stroke]').forEach((el) => {
        el.setAttribute('stroke', seededAccent);
      });
      lab3dRenderer.setAccent(seededAccent);

      if (scopeCtxBrandEl) scopeCtxBrandEl.textContent = displayFull;
      if (labBrandClear) labBrandClear.hidden = cleanRaw.trim().length === 0;

      labPresetsEl?.querySelectorAll('.lab-preset-chip').forEach((chip) => {
        const match = (chip.dataset.preset || '').toLowerCase() === displayFull.toLowerCase();
        chip.classList.toggle('is-active', match);
      });

      if (syncUrlParam && typeof history !== 'undefined' && history.replaceState) {
        try {
          const url = new URL(window.location.href);
          if (cleanRaw.trim() && cleanRaw.trim() !== DEFAULT_BRAND) {
            url.searchParams.set('brand', cleanRaw.trim());
          } else {
            url.searchParams.delete('brand');
          }
          history.replaceState(null, '', url.toString());
        } catch (_) {}
      }
    };

    const selectConceptDirection = (index, pulse = false) => {
      const safeIdx = clamp(Number(index) || 0, 0, CONCEPT_DIRECTIONS.length - 1);
      brandState.selectedIndex = safeIdx;
      const concept = CONCEPT_DIRECTIONS[safeIdx];

      labCards.forEach((card, idx) => {
        const active = idx === safeIdx;
        card.classList.toggle('is-selected', active);
        card.setAttribute('aria-pressed', String(active));
      });

      if (labProofFactEl && concept) {
        labProofFactEl.textContent = concept.factLabel;
      }
      if (scopeCtxDirectionEl && concept) {
        scopeCtxDirectionEl.textContent = `${concept.code} · ${concept.name}`;
      }

      if (pulse) {
        world3d?.triggerPulse();
        lab3dRenderer.pulse();
      }
    };

    const igniteLabCards = () => {
      labCards.forEach((card, idx) => {
        card.classList.remove('is-pulsing');
        setTimeout(() => {
          card.classList.add('is-pulsing');
          setTimeout(() => card.classList.remove('is-pulsing'), 480);
        }, idx * 65);
      });
      world3d?.triggerPulse();
      lab3dRenderer.pulse();
    };

    labBrandInput?.addEventListener('input', (e) => {
      applyStudioName(e.target.value, false);
    });

    labBrandClear?.addEventListener('click', () => {
      if (labBrandInput) {
        labBrandInput.value = '';
        labBrandInput.focus();
      }
      applyStudioName('', true);
      audio.playClick(0.92);
      igniteLabCards();
    });

    labBrandForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      labBrandInput?.blur();
      applyStudioName(labBrandInput?.value || '', true);
      audio.playClick(1.14);
      igniteLabCards();
      trackEvent('lab_submit', { brandLength: brandState.displayBrand.length });
      showToast(brandState.displayBrand, 'Updated across all 3 website directions');
    });

    labPresetsEl?.addEventListener('click', (e) => {
      const chip = e.target.closest('.lab-preset-chip');
      if (!chip) return;
      const preset = chip.dataset.preset || '';
      const isDefault = preset === DEFAULT_BRAND;
      if (labBrandInput) labBrandInput.value = isDefault ? '' : preset;
      applyStudioName(isDefault ? '' : preset, true);
      audio.playClick(1.06);
      igniteLabCards();
      trackEvent('lab_submit', { preset });
    });

    labShareBtn?.addEventListener('click', async () => {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('brand', brandState.displayBrand);
        url.hash = '#lab';
        const ok = await copyToClipboard(url.toString());
        audio.playClick(1.1);
        showToast(
          ok ? 'Preview Link Copied' : 'Copy Unavailable',
          ok ? `Shareable concept URL for ${brandState.displayBrand}` : url.toString()
        );
      } catch (_) {}
    });

    labCards.forEach((card) => {
      const idx = Number(card.dataset.labCard);

      card.addEventListener('mouseenter', () => {
        audio.playHover(0.96 + idx * 0.08);
        if (idx === 2) lab3dRenderer.setHover(true);
      });

      card.addEventListener('mouseleave', () => {
        if (idx === 2) lab3dRenderer.setHover(false);
      });

      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-inspect-concept]')) return;
        selectConceptDirection(idx, true);
        audio.playClick(1.02 + idx * 0.05);
      });

      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectConceptDirection(idx, true);
          audio.playClick(1.04);
        }
      });

      card.querySelector('[data-inspect-concept]')?.addEventListener('click', (e) => {
        e.stopPropagation();
        selectConceptDirection(idx, false);
        trackEvent('cta_click', { location: 'lab_inspect', direction: idx });
        previewer?.openInspector(getBrandState());
      });
    });

    if (labBrandInput && initialUrlBrand) {
      labBrandInput.value = initialUrlBrand;
    }
    applyStudioName(initialUrlBrand, false);
    selectConceptDirection(1, false);

    // ------------------------------------------------------------------------
    // 9. STAGE 05 — ARCHITECTURAL COMMISSION SHEET (USD / INR / EUR)
    // ------------------------------------------------------------------------
    const syncOfferControls = () => {
      const cfg = getCurrencyConfig();
      if (scopeOfferCodeEl) scopeOfferCodeEl.textContent = cfg.code;
      if (scopeOfferSymbolEl) scopeOfferSymbolEl.textContent = cfg.symbol;

      if (scopeOfferInputEl) {
        scopeOfferInputEl.min = String(cfg.min);
        scopeOfferInputEl.max = String(cfg.max);
        scopeOfferInputEl.step = String(cfg.step);
        scopeOfferInputEl.value = String(offerState.amount);
      }
      if (scopeOfferRangeEl) {
        scopeOfferRangeEl.min = String(cfg.min);
        scopeOfferRangeEl.max = String(cfg.max);
        scopeOfferRangeEl.step = String(cfg.step);
        scopeOfferRangeEl.value = String(clamp(offerState.amount, cfg.min, cfg.max));
      }

      scopeCurrencyBarEl?.querySelectorAll('[data-currency]').forEach((btn) => {
        const isCurrent = btn.dataset.currency === cfg.code;
        btn.classList.toggle('is-active', isCurrent);
        btn.setAttribute('aria-pressed', String(isCurrent));
      });
    };

    const updateTurnaroundUI = () => {
      const scope = getScopeState();
      if (scopeTotalDaysEl) {
        scopeTotalDaysEl.textContent = scope.formattedDays;
        scopeTotalDaysEl.title = `Turnaround breakdown: ${scope.breakdownText}`;
      }
      if (scopeDaysBreakdownEl) {
        scopeDaysBreakdownEl.textContent = `Breakdown: ${scope.breakdownText}`;
      }
    };

    const renderScopeConsole = () => {
      if (!scopeModulesEl) return;

      scopeModulesEl.innerHTML = SERVICES_TIERS.map((tier) => {
        const isSelected = selectedScopeIds.has(tier.id);
        const lockedClass = tier.locked ? ' is-locked' : '';
        return `<button
          type="button"
          class="scope-tier${isSelected ? ' is-selected' : ''}${lockedClass}"
          data-scope-tier="${escapeHtml(tier.id)}"
          aria-pressed="${isSelected}"
          ${tier.locked ? 'aria-disabled="true"' : ''}
        >
          <span class="scope-tier__check" aria-hidden="true">✓</span>
          <div>
            <div class="scope-tier__title">
              <span>${escapeHtml(tier.name)}</span>
              <span class="scope-tier__tag">${escapeHtml(tier.tag)}</span>
            </div>
            <p class="scope-tier__desc">${escapeHtml(tier.summary)}</p>
          </div>
          <div class="scope-tier__right">
            <div class="scope-tier__days tnum">${escapeHtml(tier.timeline)}</div>
          </div>
        </button>`;
      }).join('');

      updateTurnaroundUI();
    };

    scopeModulesEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-scope-tier]');
      if (!btn) return;
      const tierId = btn.dataset.scopeTier;
      const tier = SERVICES_TIERS.find((t) => t.id === tierId);
      if (!tier || tier.locked) return;

      if (selectedScopeIds.has(tierId)) {
        selectedScopeIds.delete(tierId);
        audio.playClick(0.9);
      } else {
        selectedScopeIds.add(tierId);
        audio.playClick(1.1);
      }

      trackEvent('scope_toggle', { module: tierId, selected: selectedScopeIds.has(tierId) });
      world3d?.triggerPulse();
      renderScopeConsole();
    });

    scopeCurrencyBarEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-currency]');
      if (!btn) return;
      const nextIdx = BUDGET_CURRENCIES.findIndex((c) => c.code === btn.dataset.currency);
      if (nextIdx === -1 || nextIdx === offerState.currencyIndex) return;

      offerState.currencyIndex = nextIdx;
      offerState.amount = BUDGET_CURRENCIES[nextIdx].defaultOffer;
      audio.playClick(1.04);
      syncOfferControls();
    });

    scopeOfferRangeEl?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (!Number.isNaN(val)) {
        offerState.amount = val;
        if (scopeOfferInputEl) scopeOfferInputEl.value = String(val);
      }
    });

    scopeOfferInputEl?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (!Number.isNaN(val) && val >= 0) {
        offerState.amount = Math.round(val);
        const cfg = getCurrencyConfig();
        if (scopeOfferRangeEl) {
          scopeOfferRangeEl.value = String(clamp(offerState.amount, cfg.min, cfg.max));
        }
      }
    });

    syncOfferControls();
    renderScopeConsole();

    // ------------------------------------------------------------------------
    // 10. OVERLAYS: GLSL SOURCE, TRUST MODAL, INSPECTOR, DOSSIER & KICKOFF
    // ------------------------------------------------------------------------
    const closeAllModalsExcept = (keepKey) => {
      if (keepKey !== 'previewer' && previewer?.isOpen()) previewer.closeAll();
      if (keepKey !== 'drawer' && drawer?.isOpen()) drawer.close();
      if (keepKey !== 'trust' && trustModal?.isOpen()) trustModal.close();
      if (keepKey !== 'glsl' && glslModal?.isOpen()) glslModal.close();
    };

    drawer = new KickoffDrawer({
      overlaysRootEl,
      getBrandState,
      getScopeState,
      onSyncSelectedConcept: (idx) => selectConceptDirection(idx, true),
      onOpen: () => {
        closeAllModalsExcept('drawer');
        syncOverlayLockState();
      },
      onClose: () => syncOverlayLockState(),
      onSubmitBrief: (brief) => {
        world3d?.triggerPulse();
        trackEvent('brief_submit', { direction: brief.directionName });
        showToast(
          `Brief ${brief.refCode} Ready`,
          `48h sketch queued for ${brief.studioName}`
        );
      },
      onClickSound: (pitch) => audio.playClick(pitch),
    });

    previewer = new StudioPreviewer({
      overlaysRootEl,
      getBrandState,
      onSyncSelectedConcept: (idx) => selectConceptDirection(idx, true),
      onFocusProject: (project, idx) => {
        updateWorkDock(project, idx);
        scroll.scrollToProgress(getWorkProjectScrollProgress(idx));
      },
      onClaimDirection: (payload) => {
        trackEvent('cta_click', { location: payload?.source || 'overlay' });
        drawer.open(payload);
      },
      onOpen: () => {
        closeAllModalsExcept('previewer');
        syncOverlayLockState();
      },
      onClose: () => syncOverlayLockState(),
      onClickSound: (pitch) => audio.playClick(pitch),
    });

    trustModal = new StudioTrustModal({
      overlaysRootEl,
      onOpen: () => {
        closeAllModalsExcept('trust');
        syncOverlayLockState();
      },
      onClose: () => syncOverlayLockState(),
      onRequestSketch: () => drawer.open({ source: 'trust_modal', ...getBrandState() }),
      onClickSound: (pitch) => audio.playClick(pitch),
    });

    glslModal = new GlslSourceModal({
      overlaysRootEl,
      getSource: () => world3d?.getFragmentShaderSource() || '',
      getTelemetry: () => world3d?.getTelemetry() || {},
      onOpen: () => {
        closeAllModalsExcept('glsl');
        syncOverlayLockState();
      },
      onClose: () => syncOverlayLockState(),
      onClickSound: (pitch) => audio.playClick(pitch),
    });

    shaderSourceBtn?.addEventListener('click', () => {
      trackEvent('inspect_glsl');
      glslModal.open();
    });

    // ------------------------------------------------------------------------
    // 11. REAL-TIME THREE.JS OPTICAL 3D ENGINE + STATIC FALLBACK
    // ------------------------------------------------------------------------
    const finishIntroUI = () => {
      isIntroComplete = true;
      introOverlayEl?.classList.add('is-hidden');
      cinemaHudEl?.classList.add('is-visible');
      audio.playIntroBurst();
      syncOverlayLockState();

      const hash = window.location.hash || '';
      if (hash.startsWith('#work/')) {
        const slug = hash.slice('#work/'.length);
        if (slug) {
          scroll.scrollToAct('work', true, false);
          previewer.openDossierBySlug(slug, false);
        }
      } else if (initialUrlBrand && !hash) {
        scroll.scrollToAct('lab', true, false);
      }
    };

    world3d = new CinemaWorld3D({
      canvasEl,
      projects: SATELLITE_PROJECTS,
      skipIntro: prefersReducedMotion,
      onIntroProgress: (pct, _tempC, stageText) => {
        if (introTempEl) {
          introTempEl.textContent = `${clamp(Math.round(pct || 0), 0, 100)}%`;
        }
        if (introFillEl) introFillEl.style.width = `${pct}%`;
        if (introStatusEl && stageText) {
          introStatusEl.textContent = stageText;
        }
      },
      onIntroComplete: () => {
        finishIntroUI();
      },
      onHoverProject: (project) => {
        hoveredProject = project;
        if (project) {
          audio.playHover(1.06);
          if (workReticleLabelEl) {
            workReticleLabelEl.textContent = `${project.code} · INSPECT`;
          }
          workReticleEl?.classList.add('is-visible');
        } else {
          workReticleEl?.classList.remove('is-visible');
        }
      },
      onSelectProject: (project) => {
        if (!project) return;
        workReticleEl?.classList.remove('is-visible');
        previewer.openDossier(project, { syncHash: true });
      },
      onFocusProjectChange: (project, idx) => {
        if (project && idx >= 0) {
          updateWorkDock(project, idx);
        }
      },
      onThemeChange: (isLight) => {
        document.body.classList.toggle('is-light-theme', isLight);
        audio.playPortalSweep(isLight);
      },
      onTelemetry: (telemetry) => {
        updateTelemetryUI(telemetry);
      },
      onCalloutsUpdate: (calloutData) => {
        update3DCallouts(calloutData);
      },
    });

    if (!world3d.isAvailable) {
      isStaticFallback = true;
      isLabVisible = true;
      document.body.classList.add('no-webgl');
      Object.values(actSections).forEach((el) => {
        if (!el) return;
        el.classList.add('is-visible', 'is-interactive');
        el.style.opacity = '1';
        el.style.transform = 'none';
      });
      if (hudTempReadoutEl) hudTempReadoutEl.textContent = 'Static';
      finishIntroUI();
    }

    introSkipBtn?.addEventListener('click', () => {
      audio.playClick(1.08);
      world3d.skipIntro();
      finishIntroUI();
    });

    window.addEventListener('pointermove', (e) => {
      if (!hoveredProject || !workReticleEl) return;
      const x = clamp(e.clientX + 18, 16, window.innerWidth - 180);
      const y = clamp(e.clientY - 16, 16, window.innerHeight - 48);
      workReticleEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    });

    // ------------------------------------------------------------------------
    // 12. NAVIGATION, TRUST LINKS & CTA WIRING
    // ------------------------------------------------------------------------
    const jumpToAct = (actId) => {
      closeAllModalsExcept(null);
      audio.playClick(1.0);

      if (isStaticFallback && actSections[actId]) {
        actSections[actId].scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      scroll.scrollToAct(actId);
    };

    navButtons.forEach((btn) => {
      btn.addEventListener('mouseenter', () => audio.playHover(1.0));
      btn.addEventListener('click', () => jumpToAct(btn.dataset.act));
    });

    railDots.forEach((dot) => {
      dot.addEventListener('click', () => jumpToAct(dot.dataset.act));
    });

    document.getElementById('hud-brand-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      jumpToAct('hero');
    });

    document.getElementById('hud-cta-btn')?.addEventListener('click', () => {
      trackEvent('cta_click', { location: 'nav' });
      drawer.open({ source: 'hud', ...getBrandState() });
    });

    document.getElementById('hero-try-lab-btn')?.addEventListener('click', () => {
      trackEvent('cta_click', { location: 'hero_primary_lab' });
      jumpToAct('lab');
    });

    document.getElementById('hero-enter-work-btn')?.addEventListener('click', () => {
      trackEvent('cta_click', { location: 'hero_secondary_work' });
      jumpToAct('work');
    });

    workDockOpenBtn?.addEventListener('click', () => {
      if (focusedProject) {
        previewer.openDossier(focusedProject, { syncHash: true });
      }
    });

    labClaimBtn?.addEventListener('click', () => {
      trackEvent('cta_click', { location: 'lab_claim' });
      drawer.open({ source: 'lab', ...getBrandState() });
    });

    scopeLaunchBtn?.addEventListener('click', () => {
      trackEvent('cta_click', { location: 'scope_launch' });
      drawer.open({ source: 'scope', ...getBrandState() });
    });

    document.querySelectorAll('[data-open-trust]').forEach((btn) => {
      btn.addEventListener('click', () => {
        trustModal.open(btn.dataset.openTrust || 'about');
      });
    });

    // ------------------------------------------------------------------------
    // 13. OVERLAPPING 5-STAGE DOM CHOREOGRAPHY (ZERO DEAD SCROLL FRAMES)
    // ------------------------------------------------------------------------
    const applyActLayer = (el, opacity, translateY = 0) => {
      if (!el || isStaticFallback) return;
      const op = clamp(opacity, 0, 1);
      const visible = op > 0.012;
      const interactive = op > 0.45 && isIntroComplete;

      el.classList.toggle('is-visible', visible);
      el.classList.toggle('is-interactive', interactive);
      if (visible) {
        el.style.opacity = op.toFixed(3);
        const yOffset = prefersReducedMotion ? 0 : translateY;
        el.style.transform = `translate3d(0, ${yOffset.toFixed(1)}px, 0)`;
      } else {
        el.style.opacity = '0';
      }
    };

    const updateStageChoreography = (scrollState) => {
      if (isStaticFallback) return;
      const p = scrollState.progress;

      if (railFillEl) railFillEl.style.height = `${(p * 100).toFixed(2)}%`;
      if (scrollCueEl) scrollCueEl.classList.toggle('is-hidden', p > 0.045);

      // 01 Hero (Optical Viewport): 0.00 -> 0.175
      const heroOp = isIntroComplete ? 1 - smoothstep(0.11, 0.175, p) : 0;
      applyActLayer(actSections.hero, heroOp, -smoothstep(0.06, 0.175, p) * 20);

      // 02 Selected Work: 0.17 -> 0.558
      const workIn = smoothstep(0.17, 0.21, p);
      const workOut = 1 - smoothstep(0.515, 0.558, p);
      applyActLayer(actSections.work, workIn * workOut, (1 - workIn) * 14);

      // 03 Vision (Stark Gallery Bone): 0.556 -> 0.724
      const visionIn = smoothstep(0.556, 0.590, p);
      const visionOut = 1 - smoothstep(0.695, 0.724, p);
      applyActLayer(
        actSections.vision,
        visionIn * visionOut,
        (1 - visionIn) * 16 - (1 - visionOut) * 12
      );

      // 04 Live Concept Lab: 0.712 -> 0.892 (arrives inside 0.718 flash -> zero empty frames)
      const labIn = smoothstep(0.712, 0.742, p);
      const labOut = 1 - smoothstep(0.865, 0.892, p);
      const labOp = labIn * labOut;
      isLabVisible = labOp > 0.015;
      applyActLayer(
        actSections.lab,
        labOp,
        (1 - labIn) * 16 - (1 - labOut) * 12
      );

      // 05 Pricing & Commission Sheet: 0.882 -> 1.00
      const scopeIn = smoothstep(0.882, 0.918, p);
      applyActLayer(actSections.scope, scopeIn, (1 - scopeIn) * 16);
    };

    // ------------------------------------------------------------------------
    // 14. UNIFIED 60FPS LOOP WITH TAB-VISIBILITY PAUSE & OFFER TWEENING
    // ------------------------------------------------------------------------
    let rafId = null;
    let lastTime = performance.now();

    const tick = (now) => {
      if (document.hidden) {
        rafId = null;
        return;
      }

      const dt = clamp((now - lastTime) / 1000, 0.001, 0.05);
      lastTime = now;

      const offerDiff = offerState.amount - offerState.displayedAmount;
      if (Math.abs(offerDiff) > 0.5) {
        offerState.displayedAmount += offerDiff * (1 - Math.exp(-14 * dt));
        if (scopeOfferFormattedEl) {
          scopeOfferFormattedEl.textContent = formatCurrencyAmount(
            offerState.displayedAmount,
            getCurrencyConfig()
          );
        }
      } else if (offerState.displayedAmount !== offerState.amount) {
        offerState.displayedAmount = offerState.amount;
        if (scopeOfferFormattedEl) {
          scopeOfferFormattedEl.textContent = formatCurrencyAmount(
            offerState.amount,
            getCurrencyConfig()
          );
        }
      }

      if (!isStaticFallback) {
        const scrollState = scroll.update(dt);
        const frame = world3d.update(dt, scrollState);
        audio.updateScroll(
          scrollState.progress,
          scrollState.velocity,
          frame.lightMix,
          frame.temperature
        );
        updateStageChoreography(scrollState);
      }

      if (isLabVisible && !isAnyOverlayOpen()) {
        lab3dRenderer.update(dt);
      }

      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId !== null) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else {
        startLoop();
      }
    });

    startLoop();

    // ------------------------------------------------------------------------
    // 15. STUDIO RUNTIME HANDLE
    // ------------------------------------------------------------------------
    window.__SHADERWRIGHT__ = {
      brand: STUDIO_BRAND,
      stages: CINEMA_ACTS,
      scroll,
      world3d,
      audio,
      previewer,
      drawer,
      trustModal,
      glslModal,
      getBrandState,
      getScopeState,
      jumpToAct,
      showToast,
    };
  } catch (err) {
    console.error('Shaderwright bootstrap error:', err);
  }
}

document.addEventListener('DOMContentLoaded', initShaderwright);