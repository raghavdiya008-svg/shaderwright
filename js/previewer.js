/**
 * SHADERWRIGHT — LIVE CONCEPT INSPECTOR & DEEP-LINKED PROJECT DOSSIER
 * Mounted into #overlays-root with zero stock photography or invented metrics:
 *   1. Fullscreen Live Concept Inspector — deterministic seeded homepage preview
 *      generated live from the visitor's studio name, 3 aesthetic direction tabs,
 *      Desktop/Mobile frame toggle, and direct Claim handoff.
 *   2. Structured Project Dossier — Brief / Role / Stack / Timeline / What we built
 *      / Result / Next project, custom 16:10 designed interface plates, keyboard
 *      focus trap & restore, Esc close, and #work/<slug> hash deep-linking where
 *      the browser Back button closes the drawer cleanly.
 */

import {
  CONCEPT_DIRECTIONS,
  SATELLITE_PROJECTS,
  DEFAULT_BRAND,
  STUDIO_BRAND,
} from './data.js';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Escapes user-supplied text safely before inserting into HTML templates.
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
 * Sanitizes any brand name cleanly (supports Unicode/non-Latin & emoji safely,
 * trims whitespace, caps at 40 characters).
 *
 * @param {string} raw
 * @returns {string}
 */
function sanitizeBrand(raw) {
  const clean = String(raw || '').replace(/[\r\n\t]+/g, ' ').trim();
  const chars = Array.from(clean).slice(0, 40).join('');
  return chars || DEFAULT_BRAND;
}

/**
 * Deterministic 32-bit FNV-1a hash from a studio name so generated Lab concepts
 * yield reproducible glaze accent variants and layout geometry for sharing.
 *
 * @param {string} input
 * @returns {number}
 */
function hashBrandSeed(input) {
  let h = 2166136261;
  const str = String(input || DEFAULT_BRAND).toLowerCase();
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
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
  const chars = Array.from(sanitizeBrand(name));
  const alnum = chars.find((ch) => /[\p{L}\p{N}]/u.test(ch));
  return (alnum || STUDIO_BRAND.shortMark[0] || 'S').toUpperCase();
}

/**
 * Produces a URL-safe slug from a typed studio name for the browser bar.
 *
 * @param {string} name
 * @returns {string}
 */
function slugifyBrand(name) {
  const cleaned = sanitizeBrand(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 22);
  return cleaned || 'yourstudio';
}

/**
 * Traps Tab / Shift+Tab focus cleanly inside an open modal dialog.
 *
 * @param {HTMLElement} container
 * @param {KeyboardEvent} event
 */
function trapKeyboardFocus(container, event) {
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

/**
 * Renders a bespoke 16:10 designed website screen plate as crisp inline SVG
 * for either the Project Dossier or Live Inspector (zero stock photography).
 *
 * @param {object} spec
 * @param {number} [seed=0]
 * @returns {string}
 */
function renderDesignedPlateSvg(spec, seed = 0) {
  const variant = spec.variant || 'cinema-reel';
  const accent = spec.accent || '#E8431F';
  const secondary = spec.secondary || '#1E3FBF';
  const title = escapeHtml(spec.title || 'CONCEPT STUDY');
  const kicker = escapeHtml(spec.kicker || 'CONCEPT · 2026');
  const badge = escapeHtml(spec.badge || '16:10 SPEC');
  const shift = ((seed % 11) - 5) * 4;

  if (variant === 'editorial-index' || variant === 'bauhaus-studio') {
    return `<svg viewBox="0 0 640 400" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${title} editorial grid layout">
      <rect width="640" height="400" fill="#EFE8DC"/>
      <g stroke="#17110E" stroke-opacity="0.12" stroke-width="1">
        <line x1="160" y1="0" x2="160" y2="400"/>
        <line x1="320" y1="0" x2="320" y2="400"/>
        <line x1="480" y1="0" x2="480" y2="400"/>
        <line x1="0" y1="80" x2="640" y2="80"/>
        <line x1="0" y1="240" x2="640" y2="240"/>
      </g>
      <rect x="0" y="0" width="640" height="46" fill="#F8F4EC"/>
      <line x1="0" y1="46" x2="640" y2="46" stroke="#17110E" stroke-opacity="0.16"/>
      <rect x="28" y="14" width="18" height="18" rx="3" fill="${accent}"/>
      <text x="56" y="28" fill="#17110E" font-family="Space Grotesk, sans-serif" font-size="13" font-weight="700">${title.slice(0, 22)}</text>
      <text x="612" y="27" text-anchor="end" fill="#5C4F44" font-family="IBM Plex Mono, monospace" font-size="10">${badge}</text>
      <rect x="28" y="72" width="268" height="148" rx="6" fill="#17110E"/>
      <polygon points="${180 + shift},72 296,72 252,220 ${136 + shift},220" fill="${accent}"/>
      <rect x="28" y="242" width="186" height="10" rx="2" fill="#17110E"/>
      <rect x="28" y="262" width="248" height="6" rx="2" fill="#5C4F44" fill-opacity="0.45"/>
      <rect x="28" y="276" width="210" height="6" rx="2" fill="#5C4F44" fill-opacity="0.35"/>
      <rect x="28" y="310" width="108" height="30" rx="15" fill="#17110E"/>
      <rect x="328" y="72" width="136" height="134" rx="6" fill="#F8F4EC" stroke="#17110E" stroke-opacity="0.18"/>
      <rect x="342" y="86" width="108" height="72" rx="4" fill="#DED5C5"/>
      <rect x="342" y="170" width="70" height="7" rx="2" fill="#17110E"/>
      <rect x="478" y="72" width="134" height="134" rx="6" fill="#F8F4EC" stroke="#17110E" stroke-opacity="0.18"/>
      <rect x="492" y="86" width="106" height="72" rx="4" fill="${secondary}"/>
      <rect x="492" y="170" width="66" height="7" rx="2" fill="#17110E"/>
      <rect x="328" y="222" width="284" height="144" rx="6" fill="#F8F4EC" stroke="#17110E" stroke-opacity="0.18"/>
      <text x="346" y="252" fill="${accent}" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600">${kicker.slice(0, 34)}</text>
      <rect x="346" y="272" width="224" height="10" rx="2" fill="#17110E"/>
      <rect x="346" y="294" width="244" height="6" rx="2" fill="#5C4F44" fill-opacity="0.42"/>
      <rect x="346" y="310" width="196" height="6" rx="2" fill="#5C4F44" fill-opacity="0.32"/>
      <rect x="346" y="334" width="90" height="12" rx="6" fill="${accent}"/>
    </svg>`;
  }

  if (variant === 'webgl-lab' || variant === 'motion-3d') {
    return `<svg viewBox="0 0 640 400" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${title} real-time 3D viewport">
      <rect width="640" height="400" fill="#120D0B"/>
      <defs>
        <radialGradient id="glazeGlow_${seed}" cx="65%" cy="46%" r="55%">
          <stop offset="0%" stop-color="${secondary}" stop-opacity="0.35"/>
          <stop offset="55%" stop-color="${accent}" stop-opacity="0.18"/>
          <stop offset="100%" stop-color="#120D0B" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="640" height="400" fill="url(#glazeGlow_${seed})"/>
      <g stroke="#EFE8DC" stroke-opacity="0.08" stroke-width="1">
        <line x1="0" y1="80" x2="640" y2="80"/>
        <line x1="0" y1="160" x2="640" y2="160"/>
        <line x1="0" y1="240" x2="640" y2="240"/>
        <line x1="0" y1="320" x2="640" y2="320"/>
        <line x1="160" y1="46" x2="160" y2="400"/>
        <line x1="320" y1="46" x2="320" y2="400"/>
        <line x1="480" y1="46" x2="480" y2="400"/>
      </g>
      <rect x="0" y="0" width="640" height="46" fill="#1B1411"/>
      <line x1="0" y1="46" x2="640" y2="46" stroke="#EFE8DC" stroke-opacity="0.14"/>
      <rect x="28" y="14" width="18" height="18" rx="3" fill="${secondary}"/>
      <text x="56" y="28" fill="#F3EDE2" font-family="Space Grotesk, sans-serif" font-size="13" font-weight="700">${title.slice(0, 22)}</text>
      <text x="612" y="27" text-anchor="end" fill="#D0C5B6" font-family="IBM Plex Mono, monospace" font-size="10">${badge}</text>
      <g transform="translate(${455 + shift * 0.6} 218)">
        <ellipse cx="0" cy="-74" rx="44" ry="14" stroke="#EFE8DC" stroke-opacity="0.45" stroke-width="1.3"/>
        <ellipse cx="0" cy="-38" rx="74" ry="22" stroke="${secondary}" stroke-width="1.8"/>
        <ellipse cx="0" cy="0" rx="86" ry="25" stroke="${accent}" stroke-width="2.2"/>
        <ellipse cx="0" cy="40" rx="72" ry="21" stroke="#EFE8DC" stroke-opacity="0.55" stroke-width="1.4"/>
        <ellipse cx="0" cy="78" rx="48" ry="15" stroke="#EFE8DC" stroke-opacity="0.35" stroke-width="1.2"/>
        <line x1="0" y1="-98" x2="0" y2="104" stroke="#EFE8DC" stroke-opacity="0.22" stroke-dasharray="4 4"/>
      </g>
      <text x="34" y="114" fill="${accent}" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="600">${kicker.slice(0, 32)}</text>
      <rect x="34" y="138" width="234" height="14" rx="3" fill="#F3EDE2"/>
      <rect x="34" y="162" width="184" height="14" rx="3" fill="#F3EDE2" fill-opacity="0.72"/>
      <rect x="34" y="196" width="248" height="7" rx="2" fill="#D0C5B6" fill-opacity="0.45"/>
      <rect x="34" y="212" width="208" height="7" rx="2" fill="#D0C5B6" fill-opacity="0.34"/>
      <rect x="34" y="246" width="124" height="34" rx="17" fill="${accent}"/>
      <rect x="34" y="316" width="230" height="44" rx="6" fill="#1B1411" stroke="#EFE8DC" stroke-opacity="0.15"/>
      <rect x="48" y="334" width="84" height="6" rx="3" fill="${secondary}"/>
      <rect x="144" y="334" width="104" height="6" rx="3" fill="#EFE8DC" fill-opacity="0.22"/>
    </svg>`;
  }

  if (variant === 'product-stage') {
    return `<svg viewBox="0 0 640 400" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${title} 3D object inspection stage">
      <rect width="640" height="400" fill="#120D0B"/>
      <rect x="0" y="0" width="640" height="46" fill="#1B1411"/>
      <line x1="0" y1="46" x2="640" y2="46" stroke="#EFE8DC" stroke-opacity="0.14"/>
      <rect x="28" y="14" width="18" height="18" rx="3" fill="${accent}"/>
      <text x="56" y="28" fill="#F3EDE2" font-family="Space Grotesk, sans-serif" font-size="13" font-weight="700">${title.slice(0, 22)}</text>
      <text x="612" y="27" text-anchor="end" fill="#D0C5B6" font-family="IBM Plex Mono, monospace" font-size="10">${badge}</text>
      <rect x="28" y="72" width="320" height="296" rx="10" fill="#1B1411" stroke="#EFE8DC" stroke-opacity="0.16"/>
      <ellipse cx="188" cy="316" rx="92" ry="18" stroke="#EFE8DC" stroke-opacity="0.22" stroke-width="1.4"/>
      <path d="M144 304 C112 246 118 176 158 134 L218 134 C258 176 264 246 232 304 Z" fill="#EFE8DC" stroke="${accent}" stroke-width="2.5"/>
      <ellipse cx="188" cy="134" rx="30" ry="8" fill="${accent}"/>
      <rect x="372" y="72" width="240" height="296" rx="10" fill="#1B1411" stroke="#EFE8DC" stroke-opacity="0.16"/>
      <text x="392" y="106" fill="${accent}" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600">${kicker.slice(0, 26)}</text>
      <rect x="392" y="124" width="168" height="12" rx="2" fill="#F3EDE2"/>
      <line x1="392" y1="164" x2="592" y2="164" stroke="#EFE8DC" stroke-opacity="0.14"/>
      <rect x="392" y="180" width="72" height="6" rx="2" fill="#A99D8E"/>
      <rect x="492" y="180" width="96" height="6" rx="2" fill="#F3EDE2"/>
      <line x1="392" y1="210" x2="592" y2="210" stroke="#EFE8DC" stroke-opacity="0.14"/>
      <rect x="392" y="226" width="84" height="6" rx="2" fill="#A99D8E"/>
      <rect x="492" y="226" width="86" height="6" rx="2" fill="#F3EDE2"/>
      <line x1="392" y1="256" x2="592" y2="256" stroke="#EFE8DC" stroke-opacity="0.14"/>
      <rect x="392" y="272" width="68" height="6" rx="2" fill="#A99D8E"/>
      <rect x="492" y="272" width="92" height="6" rx="2" fill="${accent}"/>
      <rect x="392" y="314" width="132" height="32" rx="16" fill="${accent}"/>
    </svg>`;
  }

  // Default: Cinema Reel Player & Credits Layout
  return `<svg viewBox="0 0 640 400" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${title} cinema reel layout">
    <rect width="640" height="400" fill="#120D0B"/>
    <defs>
      <linearGradient id="reelGrad_${seed}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#261712"/>
        <stop offset="60%" stop-color="#1A1210"/>
        <stop offset="100%" stop-color="#131B36"/>
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="640" height="46" fill="#1B1411"/>
    <line x1="0" y1="46" x2="640" y2="46" stroke="#EFE8DC" stroke-opacity="0.14"/>
    <rect x="28" y="14" width="18" height="18" rx="3" fill="${accent}"/>
    <text x="56" y="28" fill="#F3EDE2" font-family="Space Grotesk, sans-serif" font-size="13" font-weight="700">${title.slice(0, 22)}</text>
    <text x="612" y="27" text-anchor="end" fill="#D0C5B6" font-family="IBM Plex Mono, monospace" font-size="10">${badge}</text>
    <rect x="28" y="70" width="368" height="236" rx="8" fill="url(#reelGrad_${seed})" stroke="#EFE8DC" stroke-opacity="0.18"/>
    <rect x="46" y="88" width="332" height="174" rx="4" stroke="#EFE8DC" stroke-opacity="0.2"/>
    <circle cx="212" cy="175" r="28" fill="${accent}"/>
    <polygon points="205,164 224,175 205,186" fill="#FFFFFF"/>
    <rect x="46" y="280" width="332" height="4" rx="2" fill="#EFE8DC" fill-opacity="0.18"/>
    <rect x="46" y="280" width="${134 + shift * 2}" height="4" rx="2" fill="${accent}"/>
    <text x="28" y="338" fill="${accent}" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600">${kicker.slice(0, 42)}</text>
    <rect x="28" y="352" width="248" height="12" rx="2" fill="#F3EDE2"/>
    <rect x="418" y="70" width="194" height="296" rx="8" fill="#1B1411" stroke="#EFE8DC" stroke-opacity="0.14"/>
    <text x="436" y="102" fill="#D0C5B6" font-family="IBM Plex Mono, monospace" font-size="10">CREDITS INDEX</text>
    <line x1="436" y1="118" x2="594" y2="118" stroke="#EFE8DC" stroke-opacity="0.14"/>
    <rect x="436" y="134" width="118" height="8" rx="2" fill="#F3EDE2"/>
    <rect x="436" y="150" width="78" height="6" rx="2" fill="#A99D8E"/>
    <line x1="436" y1="176" x2="594" y2="176" stroke="#EFE8DC" stroke-opacity="0.14"/>
    <rect x="436" y="192" width="132" height="8" rx="2" fill="#F3EDE2"/>
    <rect x="436" y="208" width="88" height="6" rx="2" fill="#A99D8E"/>
    <line x1="436" y1="234" x2="594" y2="234" stroke="#EFE8DC" stroke-opacity="0.14"/>
    <rect x="436" y="250" width="110" height="8" rx="2" fill="#F3EDE2"/>
    <rect x="436" y="266" width="74" height="6" rx="2" fill="#A99D8E"/>
    <rect x="436" y="314" width="118" height="30" rx="15" fill="${accent}"/>
  </svg>`;
}

/**
 * ============================================================================
 * STUDIO PREVIEWER CONTROLLER
 * Coordinates the Fullscreen Live Concept Inspector & Project Dossier Drawer.
 * ============================================================================
 */
export class StudioPreviewer {
  /**
   * @param {object} options
   * @param {HTMLElement} options.overlaysRootEl
   * @param {Function} [options.getBrandState]
   * @param {Function} [options.onSyncSelectedConcept]
   * @param {Function} [options.onFocusProject]
   * @param {Function} [options.onClaimDirection]
   * @param {Function} [options.onOpen]
   * @param {Function} [options.onClose]
   * @param {Function} [options.onClickSound]
   */
  constructor({
    overlaysRootEl,
    getBrandState,
    onSyncSelectedConcept,
    onFocusProject,
    onClaimDirection,
    onOpen,
    onClose,
    onClickSound,
  }) {
    this.rootEl = overlaysRootEl;
    this.getBrandState =
      typeof getBrandState === 'function'
        ? getBrandState
        : () => ({ displayBrand: DEFAULT_BRAND, selectedIndex: 1, concept: CONCEPT_DIRECTIONS[1] });
    this.onSyncSelectedConcept =
      typeof onSyncSelectedConcept === 'function' ? onSyncSelectedConcept : () => {};
    this.onFocusProject = typeof onFocusProject === 'function' ? onFocusProject : () => {};
    this.onClaimDirection = typeof onClaimDirection === 'function' ? onClaimDirection : () => {};
    this.onOpen = typeof onOpen === 'function' ? onOpen : () => {};
    this.onClose = typeof onClose === 'function' ? onClose : () => {};
    this.onClickSound = typeof onClickSound === 'function' ? onClickSound : () => {};

    // Overlay Runtime State
    this.activeOverlay = null; // 'inspector' | 'dossier' | null
    this.inspectorIndex = 1;
    this.inspectorViewportMode = 'desktop'; // 'desktop' | 'mobile'
    this.currentProjectIndex = 0;
    this.previousActiveEl = null;
    this.pushedWorkHash = false;

    // Persistent DOM Shells
    this.scrimEl = null;
    this.inspectorEl = null;
    this.dossierEl = null;

    this._handleGlobalKeyDown = this._onGlobalKeyDown.bind(this);
    this._handleHashChange = this._onHashChange.bind(this);
    this.mountOverlayShells();
    this.bindGlobalEvents();
  }

  /**
   * Returns true if either the Inspector or Dossier is currently open.
   */
  isOpen() {
    return this.activeOverlay !== null;
  }

  mountOverlayShells() {
    if (!this.rootEl) return;

    this.scrimEl = document.createElement('div');
    this.scrimEl.className = 'overlay-scrim';
    this.scrimEl.setAttribute('aria-hidden', 'true');
    this.scrimEl.addEventListener('click', () => this.closeAll());

    this.inspectorEl = document.createElement('section');
    this.inspectorEl.className = 'inspector-modal';
    this.inspectorEl.setAttribute('role', 'dialog');
    this.inspectorEl.setAttribute('aria-modal', 'true');
    this.inspectorEl.setAttribute('aria-label', 'Live Website Concept Inspector');
    this.inspectorEl.setAttribute('data-native-scroll', '');
    this.inspectorEl.hidden = true;

    this.dossierEl = document.createElement('aside');
    this.dossierEl.className = 'dossier-panel';
    this.dossierEl.setAttribute('role', 'dialog');
    this.dossierEl.setAttribute('aria-modal', 'true');
    this.dossierEl.setAttribute('aria-label', 'Project Case Study Dossier');
    this.dossierEl.setAttribute('data-native-scroll', '');
    this.dossierEl.hidden = true;

    this.rootEl.append(this.scrimEl, this.inspectorEl, this.dossierEl);
  }

  /**
   * Opens the Fullscreen Live Concept Inspector populated deterministically
   * from the visitor's studio name.
   *
   * @param {{ selectedIndex?: number, displayBrand?: string }} [state]
   */
  openInspector(state = null) {
    try {
      if (this.activeOverlay === 'dossier') {
        this.closeDossier(false, true);
      }

      if (!this.activeOverlay && document.activeElement instanceof HTMLElement) {
        this.previousActiveEl = document.activeElement;
      }

      const brandState = state || this.getBrandState();
      this.inspectorIndex =
        typeof brandState.selectedIndex === 'number'
          ? Math.max(0, Math.min(CONCEPT_DIRECTIONS.length - 1, brandState.selectedIndex))
          : 1;

      const cleanBrand = sanitizeBrand(brandState.displayBrand);
      this.renderInspector(cleanBrand);

      this.activeOverlay = 'inspector';
      this.inspectorEl.hidden = false;
      this.scrimEl.classList.add('is-open');

      requestAnimationFrame(() => {
        this.inspectorEl.classList.add('is-open');
        this.inspectorEl.querySelector('[data-inspector-close]')?.focus({ preventScroll: true });
      });

      this.onClickSound(1.06);
      this.onOpen('inspector');
    } catch (err) {
      console.error('StudioPreviewer.openInspector error:', err);
    }
  }

  /**
   * Renders the browser chrome and bespoke multi-section live website concept.
   *
   * @param {string} brandName
   */
  renderInspector(brandName) {
    const concept = CONCEPT_DIRECTIONS[this.inspectorIndex] || CONCEPT_DIRECTIONS[1];
    const cleanBrand = sanitizeBrand(brandName);
    const seed = hashBrandSeed(cleanBrand);
    const safeBrand = escapeHtml(cleanBrand);
    const monogram = escapeHtml(extractMonogram(cleanBrand));
    const liveUrl = `https://${slugifyBrand(cleanBrand)}.${concept.domainSuffix}`;
    const isMobile = this.inspectorViewportMode === 'mobile';
    const spec = concept.inspector;

    // Seeded kiln accent variation derived deterministically from the visitor's name
    const kilnAccents = ['#E8431F', '#C43214', '#1E3FBF', '#D4572A'];
    const seededAccent = kilnAccents[seed % kilnAccents.length];
    const primaryAccent = concept.id === 'motion-3d' ? '#1E3FBF' : seededAccent;
    const secondaryAccent = concept.id === 'motion-3d' ? '#E8431F' : '#1E3FBF';

    const tabsHtml = CONCEPT_DIRECTIONS.map((dir, idx) => {
      const isActive = idx === this.inspectorIndex;
      return `<button
        type="button"
        class="inspector-tab${isActive ? ' is-active' : ''}"
        data-inspector-tab="${idx}"
        aria-pressed="${isActive}"
      >
        <span class="inspector-tab__code">${escapeHtml(dir.code)}</span>
        <span>${escapeHtml(dir.shortLabel)}</span>
      </button>`;
    }).join('');

    const navLinksHtml = concept.navItems
      .map((label, idx) => {
        const targets = ['#demo-work', '#demo-capabilities', '#demo-capabilities', '#demo-contact'];
        return `<a href="${targets[idx] || '#demo-work'}" class="demo-nav__link" data-demo-scroll="${targets[idx] || '#demo-work'}">${escapeHtml(label)}</a>`;
      })
      .join('');

    const heroPlateSvg = renderDesignedPlateSvg(
      {
        variant: concept.id,
        accent: primaryAccent,
        secondary: secondaryAccent,
        title: cleanBrand,
        kicker: spec.reelDuration,
        badge: 'CONCEPT · 2026',
      },
      seed
    );

    const worksHtml = spec.featuredWorks
      .map((work, idx) => {
        const workSvg = renderDesignedPlateSvg(
          {
            variant: idx === 1 ? 'editorial-index' : idx === 2 ? 'product-stage' : concept.id,
            accent: primaryAccent,
            secondary: secondaryAccent,
            title: `${cleanBrand} · ${work.code}`,
            kicker: work.role,
            badge: work.runtime,
          },
          seed + idx * 17
        );
        return `<article class="demo-work-card">
          <div class="demo-work-card__art" aria-hidden="true">${workSvg}</div>
          <div class="demo-work-card__body">
            <div class="demo-work-card__meta">
              <span>${escapeHtml(work.code)} · ${escapeHtml(work.year)}</span>
              <span>${escapeHtml(work.runtime)}</span>
            </div>
            <h3 class="demo-work-card__title">${escapeHtml(work.title)}</h3>
            <p class="demo-work-card__role">${escapeHtml(work.role)}</p>
          </div>
        </article>`;
      })
      .join('');

    const capsHtml = spec.capabilities
      .map(
        (cap) => `<div class="demo-cap-card">
          <span class="demo-cap-card__num">${escapeHtml(cap.num)}</span>
          <h3 class="demo-cap-card__title">${escapeHtml(cap.title)}</h3>
          <p class="demo-cap-card__detail">${escapeHtml(cap.detail)}</p>
        </div>`
      )
      .join('');

    this.inspectorEl.innerHTML = `
      <header class="inspector-chrome">
        <div class="inspector-chrome__left">
          <div class="inspector-url-bar" title="${escapeHtml(liveUrl)}">
            <span class="inspector-url-bar__dot" aria-hidden="true"></span>
            <span class="inspector-url-bar__text">${escapeHtml(liveUrl)}</span>
          </div>
        </div>

        <div class="inspector-tabs" role="tablist" aria-label="Switch website direction">
          ${tabsHtml}
        </div>

        <div class="inspector-chrome__right">
          <div class="viewport-toggle" role="group" aria-label="Preview viewport width">
            <button
              type="button"
              class="viewport-toggle__btn${!isMobile ? ' is-active' : ''}"
              data-viewport-mode="desktop"
              aria-pressed="${!isMobile}"
            >
              Desktop
            </button>
            <button
              type="button"
              class="viewport-toggle__btn${isMobile ? ' is-active' : ''}"
              data-viewport-mode="mobile"
              aria-pressed="${isMobile}"
            >
              Mobile
            </button>
          </div>

          <button type="button" class="inspector-claim-btn" data-inspector-claim>
            <span>Start with the free sketch</span>
          </button>

          <button type="button" class="inspector-close-btn" data-inspector-close aria-label="Close concept inspector">
            <span>Close</span>
            <kbd>Esc</kbd>
          </button>
        </div>
      </header>

      <div class="inspector-stage${isMobile ? ' is-mobile-stage' : ''}">
        <div class="inspector-viewport${isMobile ? ' is-mobile' : ''}" id="inspector-viewport-scroll" data-native-scroll>
          <div class="demo-site demo-site--${escapeHtml(concept.id)}">
            <div class="demo-container">
              <nav class="demo-nav" aria-label="Generated concept site navigation">
                <div class="demo-nav__brand">
                  <span class="demo-nav__mark">${monogram}</span>
                  <span>${safeBrand}</span>
                </div>
                <div class="demo-nav__links">
                  ${navLinksHtml}
                </div>
              </nav>

              <section class="demo-hero">
                <div>
                  <div class="demo-eyebrow">
                    <span class="demo-eyebrow__dot" aria-hidden="true"></span>
                    <span>${escapeHtml(spec.eyebrow)}</span>
                  </div>
                  <h1 class="demo-hero__title">${safeBrand}.</h1>
                  <p class="demo-hero__lead">${escapeHtml(spec.heroLead)}</p>
                  <div class="demo-hero__actions">
                    <button type="button" class="demo-btn demo-btn--primary" data-demo-scroll="#demo-work">
                      <span>${escapeHtml(concept.ctaLabel)}</span>
                    </button>
                    <button type="button" class="demo-btn demo-btn--ghost" data-inspector-claim>
                      <span>Start with the free 48h sketch</span>
                    </button>
                  </div>
                </div>

                <div class="demo-hero__visual">
                  ${heroPlateSvg}
                  <div class="demo-hero__meta-bar">
                    <span>${escapeHtml(concept.name)}</span>
                    <span>${escapeHtml(spec.reelDuration)}</span>
                  </div>
                </div>
              </section>

              <section class="demo-section" id="demo-work">
                <div class="demo-section__head">
                  <span class="demo-section__label">01 · Selected Work Structure for ${safeBrand}</span>
                  <span class="demo-section__sub">Typical build: ${escapeHtml(concept.turnaround)}</span>
                </div>
                <div class="demo-work-grid">
                  ${worksHtml}
                </div>
              </section>

              <section class="demo-section" id="demo-capabilities">
                <div class="demo-section__head">
                  <span class="demo-section__label">02 · Included Architecture</span>
                  <span class="demo-section__sub">${escapeHtml(concept.factLabel)}</span>
                </div>
                <div class="demo-caps-grid">
                  ${capsHtml}
                </div>
              </section>

              <footer class="demo-footer-band" id="demo-contact">
                <p class="demo-note">${escapeHtml(spec.note)}</p>
                <button type="button" class="demo-btn demo-btn--primary" data-inspector-claim>
                  <span>Request 48h sketch for ${safeBrand}</span>
                </button>
              </footer>
            </div>
          </div>
        </div>
      </div>
    `;

    this.bindInspectorInternalEvents(cleanBrand);
  }

  bindInspectorInternalEvents(brandName) {
    this.inspectorEl.querySelectorAll('[data-inspector-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextIdx = Number(btn.dataset.inspectorTab);
        if (Number.isNaN(nextIdx) || nextIdx === this.inspectorIndex) return;
        this.inspectorIndex = nextIdx;
        this.onClickSound(1.1);
        this.onSyncSelectedConcept(nextIdx);
        this.renderInspector(brandName);
      });
    });

    this.inspectorEl.querySelectorAll('[data-viewport-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.viewportMode === 'mobile' ? 'mobile' : 'desktop';
        if (mode === this.inspectorViewportMode) return;
        this.inspectorViewportMode = mode;
        this.onClickSound(0.95);

        const stage = this.inspectorEl.querySelector('.inspector-stage');
        const viewport = this.inspectorEl.querySelector('.inspector-viewport');
        stage?.classList.toggle('is-mobile-stage', mode === 'mobile');
        viewport?.classList.toggle('is-mobile', mode === 'mobile');

        this.inspectorEl.querySelectorAll('[data-viewport-mode]').forEach((b) => {
          const active = b.dataset.viewportMode === mode;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
      });
    });

    this.inspectorEl.querySelectorAll('[data-demo-scroll]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const selector = link.dataset.demoScroll;
        const target = selector ? this.inspectorEl.querySelector(selector) : null;
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    this.inspectorEl.querySelectorAll('[data-inspector-claim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const concept = CONCEPT_DIRECTIONS[this.inspectorIndex];
        this.closeInspector(false);
        this.onClaimDirection({
          source: 'inspector',
          displayBrand: brandName,
          selectedIndex: this.inspectorIndex,
          concept,
        });
      });
    });

    this.inspectorEl
      .querySelector('[data-inspector-close]')
      ?.addEventListener('click', () => this.closeInspector(true));
  }

  closeInspector(notify = true) {
    if (!this.inspectorEl || this.inspectorEl.hidden) return;
    this.inspectorEl.classList.remove('is-open');
    this.scrimEl?.classList.remove('is-open');

    if (this.activeOverlay === 'inspector') {
      this.activeOverlay = null;
    }

    if (notify) {
      this.onClickSound(0.86);
      this.onClose('inspector');
      this._restorePreviousFocus();
    }

    setTimeout(() => {
      if (this.activeOverlay !== 'inspector') {
        this.inspectorEl.hidden = true;
      }
    }, 320);
  }

  /**
   * Opens a project dossier by URL slug (e.g. "project-01" from #work/project-01).
   *
   * @param {string} slug
   * @param {boolean} [pushHash=false]
   */
  openDossierBySlug(slug, pushHash = false) {
    const cleanSlug = String(slug || '').trim().toLowerCase();
    const match = SATELLITE_PROJECTS.find(
      (p) => (p.slug || p.id).toLowerCase() === cleanSlug
    );
    if (match) {
      this.openDossier(match, { syncHash: pushHash });
    }
  }

  /**
   * Opens the structured Project Dossier Drawer with #work/<slug> deep linking.
   *
   * @param {object | string} projectOrId
   * @param {{ syncHash?: boolean }} [opts]
   */
  openDossier(projectOrId, { syncHash = true } = {}) {
    try {
      if (this.activeOverlay === 'inspector') {
        this.closeInspector(false);
      }

      if (!this.activeOverlay && document.activeElement instanceof HTMLElement) {
        this.previousActiveEl = document.activeElement;
      }

      const id = typeof projectOrId === 'string' ? projectOrId : projectOrId?.id;
      const idx = SATELLITE_PROJECTS.findIndex((p) => p.id === id || p.slug === id);
      if (idx === -1) return;

      this.currentProjectIndex = idx;
      const project = SATELLITE_PROJECTS[idx];

      // Deep-link #work/<slug> so browser Back button closes the drawer cleanly
      const targetHash = `#work/${project.slug || project.id}`;
      if (syncHash && window.location.hash !== targetHash && history && history.pushState) {
        try {
          if (this.activeOverlay === 'dossier' && this.pushedWorkHash) {
            history.replaceState({ dossier: true }, '', targetHash);
          } else {
            history.pushState({ dossier: true }, '', targetHash);
            this.pushedWorkHash = true;
          }
        } catch (_) {}
      }

      this.renderDossier(project);
      this.activeOverlay = 'dossier';
      this.dossierEl.hidden = false;
      this.scrimEl.classList.add('is-open');

      requestAnimationFrame(() => {
        this.dossierEl.classList.add('is-open');
        this.dossierEl.querySelector('[data-dossier-close]')?.focus({ preventScroll: true });
      });

      this.onClickSound(1.04);
      this.onFocusProject(project, idx);
      this.onOpen('dossier');
    } catch (err) {
      console.error('StudioPreviewer.openDossier error:', err);
    }
  }

  stepDossier(delta) {
    const total = SATELLITE_PROJECTS.length;
    if (!total) return;
    const nextIndex = (this.currentProjectIndex + delta + total) % total;
    this.openDossier(SATELLITE_PROJECTS[nextIndex], { syncHash: true });
  }

  /**
   * Renders the honest structured Project Dossier:
   * Brief / Role / Stack / Timeline / What we built / Result / Next project.
   *
   * @param {object} project
   */
  renderDossier(project) {
    const nextIdx = (this.currentProjectIndex + 1) % SATELLITE_PROJECTS.length;
    const nextProject = SATELLITE_PROJECTS[nextIdx];
    const indexCounter = `${String(this.currentProjectIndex + 1).padStart(2, '0')} / ${String(
      SATELLITE_PROJECTS.length
    ).padStart(2, '0')}`;

    const stackChipsHtml = (project.stack || [])
      .map((item) => `<span class="dossier-chip">${escapeHtml(item)}</span>`)
      .join('');

    const plateVisualHtml = project.mediaUrl
      ? `<img
          class="dossier-photo-plate__img"
          src="${escapeHtml(project.mediaUrl)}"
          alt="${escapeHtml(project.title)} designed screen"
          loading="eager"
        />`
      : renderDesignedPlateSvg(
          {
            variant: project.uiSpec?.variant || 'cinema-reel',
            accent: project.accentColor || '#E8431F',
            secondary: project.secondaryColor || '#1E3FBF',
            title: project.uiSpec?.siteName || project.title,
            kicker: project.uiSpec?.kicker || project.category,
            badge: project.statusBadge || 'CONCEPT · 2026',
          },
          hashBrandSeed(project.id)
        );

    this.dossierEl.innerHTML = `
      <header class="dossier-header">
        <div class="dossier-header__meta">
          <span class="dossier-code">${escapeHtml(project.code)}</span>
          <span class="dossier-year">${escapeHtml(project.statusBadge || project.year)} · ${indexCounter}</span>
        </div>

        <div class="dossier-controls">
          <button
            type="button"
            class="dossier-icon-btn"
            data-dossier-prev
            aria-label="Previous project"
            title="Previous project (←)"
          >
            ←
          </button>
          <button
            type="button"
            class="dossier-icon-btn"
            data-dossier-next
            aria-label="Next project"
            title="Next project (→)"
          >
            →
          </button>
          <button
            type="button"
            class="dossier-icon-btn"
            data-dossier-close
            aria-label="Close project dossier"
            title="Close (Esc)"
          >
            ✕
          </button>
        </div>
      </header>

      <div class="dossier-scroll" data-native-scroll>
        <div class="dossier-category">${escapeHtml(project.category)}</div>
        <h2 class="dossier-title">${escapeHtml(project.title)}</h2>
        <p class="dossier-summary">${escapeHtml(project.summary)}</p>

        <div class="dossier-photo-plate">
          ${plateVisualHtml}
        </div>

        <div class="dossier-metrics">
          <div class="dossier-metric-box">
            <div class="dossier-metric-box__label">Role</div>
            <div class="dossier-metric-box__value">${escapeHtml(project.role || 'Design & WebGL')}</div>
          </div>
          <div class="dossier-metric-box">
            <div class="dossier-metric-box__label">Timeline</div>
            <div class="dossier-metric-box__value">${escapeHtml(project.timeline || 'Concept · 2026')}</div>
          </div>
        </div>

        <section class="dossier-block">
          <h3 class="dossier-block__heading">Brief</h3>
          <p class="dossier-block__text">${escapeHtml(project.brief)}</p>
        </section>

        <section class="dossier-block">
          <h3 class="dossier-block__heading">Stack</h3>
          <div class="dossier-chips">
            ${stackChipsHtml}
          </div>
        </section>

        <section class="dossier-block">
          <h3 class="dossier-block__heading">What We Built</h3>
          <p class="dossier-block__text">${escapeHtml(project.whatWeBuilt)}</p>
        </section>

        <section class="dossier-block">
          <h3 class="dossier-block__heading">Result</h3>
          <p class="dossier-block__text">${escapeHtml(project.result)}</p>
        </section>
      </div>

      <footer class="dossier-footer">
        <button type="button" class="dossier-next-btn" data-dossier-next>
          <span>Next: ${escapeHtml(nextProject ? nextProject.code : '01')}</span>
          <span aria-hidden="true">→</span>
        </button>

        <button type="button" class="dossier-cta" data-dossier-inquire>
          <span>Request similar build</span>
        </button>
      </footer>
    `;

    this.dossierEl
      .querySelector('[data-dossier-prev]')
      ?.addEventListener('click', () => this.stepDossier(-1));

    this.dossierEl.querySelectorAll('[data-dossier-next]').forEach((btn) => {
      btn.addEventListener('click', () => this.stepDossier(1));
    });

    this.dossierEl
      .querySelector('[data-dossier-close]')
      ?.addEventListener('click', () => this.closeDossier(true));

    this.dossierEl
      .querySelector('[data-dossier-inquire]')
      ?.addEventListener('click', () => {
        const brandState = this.getBrandState();
        this.closeDossier(false, true);
        this.onClaimDirection({
          source: 'dossier',
          displayBrand: brandState.displayBrand,
          selectedIndex: brandState.selectedIndex,
          concept: brandState.concept,
          referenceProject: project,
        });
      });
  }

  /**
   * Closes the Project Dossier, cleans #work/<slug> hash safely, and restores focus.
   *
   * @param {boolean} [notify=true]
   * @param {boolean} [skipHistoryBack=false]
   */
  closeDossier(notify = true, skipHistoryBack = false) {
    if (!this.dossierEl || this.dossierEl.hidden) return;
    this.dossierEl.classList.remove('is-open');
    this.scrimEl?.classList.remove('is-open');

    if (this.activeOverlay === 'dossier') {
      this.activeOverlay = null;
    }

    // Restore clean #work hash if we pushed #work/<slug>
    if (window.location.hash.startsWith('#work/')) {
      if (!skipHistoryBack && this.pushedWorkHash && history && history.back) {
        this.pushedWorkHash = false;
        try {
          history.back();
        } catch (_) {}
      } else if (history && history.replaceState) {
        this.pushedWorkHash = false;
        try {
          history.replaceState(null, '', '#work');
        } catch (_) {}
      }
    } else {
      this.pushedWorkHash = false;
    }

    if (notify) {
      this.onClickSound(0.86);
      this.onClose('dossier');
      this._restorePreviousFocus();
    }

    setTimeout(() => {
      if (this.activeOverlay !== 'dossier') {
        this.dossierEl.hidden = true;
      }
    }, 320);
  }

  closeAll() {
    this.closeInspector(true);
    this.closeDossier(true);
  }

  _restorePreviousFocus() {
    if (this.previousActiveEl && typeof this.previousActiveEl.focus === 'function') {
      try {
        this.previousActiveEl.focus({ preventScroll: true });
      } catch (_) {}
    }
    this.previousActiveEl = null;
  }

  bindGlobalEvents() {
    window.addEventListener('keydown', this._handleGlobalKeyDown, true);
    window.addEventListener('hashchange', this._handleHashChange);
  }

  _onHashChange() {
    const hash = window.location.hash || '';
    if (hash.startsWith('#work/')) {
      const slug = hash.slice('#work/'.length);
      if (slug) {
        this.openDossierBySlug(slug, false);
      }
    } else if (this.activeOverlay === 'dossier') {
      // Browser Back button navigated away from #work/<slug> -> close cleanly
      this.closeDossier(true, true);
    }
  }

  _onGlobalKeyDown(e) {
    if (!this.activeOverlay) return;

    const activeDialog =
      this.activeOverlay === 'inspector' ? this.inspectorEl : this.dossierEl;

    if (e.key === 'Tab') {
      trapKeyboardFocus(activeDialog, e);
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      this.closeAll();
      return;
    }

    if (this.activeOverlay === 'dossier') {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.stepDossier(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.stepDossier(-1);
      }
    }
  }

  destroy() {
    window.removeEventListener('keydown', this._handleGlobalKeyDown, true);
    window.removeEventListener('hashchange', this._handleHashChange);
  }
}