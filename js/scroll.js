/**
 * SHADERWRIGHT — KILN TIMELINE SCROLL & HASH DEEP-LINK ENGINE
 * Frame-rate-independent damped scroll physics driving the 5 kiln firing stages:
 *   01 Ignite (#hero)  | 02 Bisque (#work) | 03 Glaze (#vision)
 *   04 Peak   (#lab)   | 05 Unload (#scope)
 *
 * Features:
 *   - Unified wheel, trackpad, vertical + horizontal touch swipe (for Bisque),
 *     keyboard arrows, and 1–5 stage jumps (strictly blocked while typing).
 *   - Hash deep-linking (#hero, #work, #vision, #lab, #scope + kiln aliases)
 *     without clobbering #work/<slug> project drawer routes.
 *   - Reduced-motion support (snappy non-swinging progression).
 */

const clamp = (val, min, max) => Math.min(max, Math.max(min, val));

/**
 * Canonical 5-stage kiln timeline synchronized with js/world3d.js & js/main.js.
 */
export const CINEMA_ACTS = [
  {
    id: 'hero',
    index: 0,
    code: '01',
    label: 'Ignite',
    kilnPhase: '01 Ignite',
    hash: 'hero',
    aliases: ['hero', 'ignite'],
    start: 0.00,
    end: 0.18,
    anchor: 0.00,
  },
  {
    id: 'work',
    index: 1,
    code: '02',
    label: 'Bisque',
    kilnPhase: '02 Bisque · Work',
    hash: 'work',
    aliases: ['work', 'bisque'],
    start: 0.18,
    end: 0.54,
    anchor: 0.205,
  },
  {
    id: 'vision',
    index: 2,
    code: '03',
    label: 'Glaze',
    kilnPhase: '03 Glaze · Vision',
    hash: 'vision',
    aliases: ['vision', 'glaze'],
    start: 0.54,
    end: 0.72,
    anchor: 0.635,
  },
  {
    id: 'lab',
    index: 3,
    code: '04',
    label: 'Peak',
    kilnPhase: '04 Peak · Concept Lab',
    hash: 'lab',
    aliases: ['lab', 'peak'],
    start: 0.72,
    end: 0.885,
    anchor: 0.79,
  },
  {
    id: 'scope',
    index: 4,
    code: '05',
    label: 'Unload',
    kilnPhase: '05 Unload · Scope',
    hash: 'scope',
    aliases: ['scope', 'unload', 'cool'],
    start: 0.885,
    end: 1.00,
    anchor: 0.955,
  },
];

/**
 * Resolves which kiln stage owns a given normalized progress (0.0 -> 1.0).
 *
 * @param {number} progress
 * @returns {object}
 */
export function resolveActForProgress(progress) {
  const p = clamp(progress, 0, 1);
  for (let i = CINEMA_ACTS.length - 1; i >= 0; i--) {
    if (p >= CINEMA_ACTS[i].start) {
      return CINEMA_ACTS[i];
    }
  }
  return CINEMA_ACTS[0];
}

/**
 * Resolves a URL hash token (e.g. "#lab", "#peak", "#work") to a stage record.
 * Returns null for project deep-links like "#work/project-01".
 *
 * @param {string} rawHash
 * @returns {object | null}
 */
export function resolveActForHash(rawHash) {
  const clean = String(rawHash || '').replace(/^#/, '').trim().toLowerCase();
  if (!clean || clean.includes('/')) return null;
  return CINEMA_ACTS.find((a) => a.aliases.includes(clean)) || null;
}

export class CinemaScroll {
  /**
   * @param {object} [options]
   * @param {number} [options.totalRunway=7200]
   * @param {number} [options.damping=7.8]
   * @param {number} [options.velocityScale=24]
   * @param {boolean} [options.startLocked=false]
   * @param {Function} [options.onActChange]
   * @param {Function} [options.onUpdate]
   */
  constructor({
    totalRunway = 7200,
    damping = 7.8,
    velocityScale = 24,
    startLocked = false,
    onActChange = null,
    onUpdate = null,
  } = {}) {
    this.prefersReducedMotion = Boolean(
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );

    this.totalRunway = Math.max(2400, totalRunway);
    this.damping = this.prefersReducedMotion ? 24.0 : damping;
    this.velocityScale = this.prefersReducedMotion ? 0 : velocityScale;
    this.isLocked = Boolean(startLocked);

    this.onActChange = typeof onActChange === 'function' ? onActChange : () => {};
    this.onUpdate = typeof onUpdate === 'function' ? onUpdate : () => {};
    this.listeners = new Set();

    // Normalized timeline state (0.0 -> 1.0)
    this.current = 0;
    this.target = 0;
    this.rawVelocity = 0;
    this.velocity = 0;
    this.direction = 1;
    this.activeAct = CINEMA_ACTS[0];

    // Touch drag & horizontal swipe tracking
    this.isTouching = false;
    this.touchLastX = 0;
    this.touchLastY = 0;
    this.touchLastTime = 0;
    this.touchMomentum = 0;

    this._handleWheel = this._onWheel.bind(this);
    this._handleTouchStart = this._onTouchStart.bind(this);
    this._handleTouchMove = this._onTouchMove.bind(this);
    this._handleTouchEnd = this._onTouchEnd.bind(this);
    this._handleKeyDown = this._onKeyDown.bind(this);
    this._handleHashChange = this._onHashChange.bind(this);

    this.bindEvents();
    this._applyInitialHash();
  }

  bindEvents() {
    window.addEventListener('wheel', this._handleWheel, { passive: false });
    window.addEventListener('touchstart', this._handleTouchStart, { passive: true });
    window.addEventListener('touchmove', this._handleTouchMove, { passive: false });
    window.addEventListener('touchend', this._handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', this._handleTouchEnd, { passive: true });
    window.addEventListener('keydown', this._handleKeyDown);
    window.addEventListener('hashchange', this._handleHashChange);
  }

  /**
   * Jumps immediately to a deep-linked stage hash on page load (e.g. #lab).
   */
  _applyInitialHash() {
    const act = resolveActForHash(window.location.hash);
    if (act) {
      this.current = act.anchor;
      this.target = act.anchor;
      this.activeAct = act;
    }
  }

  _onHashChange() {
    const act = resolveActForHash(window.location.hash);
    if (act && act.id !== this.activeAct.id) {
      this.scrollToAct(act.id, this.prefersReducedMotion);
    }
  }

  /**
   * Checks whether an event started inside a native scrollable overlay or
   * mobile scrollable stage container.
   *
   * @param {EventTarget | null} target
   * @returns {boolean}
   */
  isInsideNativeScrollContainer(target) {
    if (!target || typeof target.closest !== 'function') return false;
    return Boolean(
      target.closest(
        '[data-native-scroll], .inspector-modal, .dossier-panel, .kickoff-drawer, .trust-modal, .overlay-scrim.is-open'
      )
    );
  }

  /**
   * Strictly checks whether focus is inside an editable field so keys 1–5
   * and arrows never hijack typing.
   *
   * @param {EventTarget | null} target
   * @returns {boolean}
   */
  isTypingInInput(target) {
    const active = document.activeElement;
    const check = (node) =>
      Boolean(
        node &&
        typeof node.closest === 'function' &&
        node.closest('input, textarea, select, [contenteditable="true"]')
      );
    return check(target) || check(active);
  }

  _onWheel(e) {
    if (this.isInsideNativeScrollContainer(e.target)) return;

    e.preventDefault();
    if (this.isLocked) return;

    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 32;
    else if (e.deltaMode === 2) dy *= window.innerHeight * 0.85;

    // Support horizontal trackpad swipe seamlessly across the Bisque Work Tunnel
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15) {
      dy = e.deltaX * 0.95;
    }

    const clampedDy = clamp(dy, -220, 220);
    const deltaProgress = clampedDy / this.totalRunway;

    this.target = clamp(this.target + deltaProgress, 0, 1);
    if (Math.abs(clampedDy) > 0.5) {
      this.direction = clampedDy > 0 ? 1 : -1;
    }
  }

  _onTouchStart(e) {
    if (this.isLocked || this.isInsideNativeScrollContainer(e.target)) return;
    if (!e.touches || e.touches.length !== 1) return;

    this.isTouching = true;
    this.touchLastX = e.touches[0].clientX;
    this.touchLastY = e.touches[0].clientY;
    this.touchLastTime = performance.now();
    this.touchMomentum = 0;
  }

  _onTouchMove(e) {
    if (!this.isTouching || this.isLocked) return;
    if (this.isInsideNativeScrollContainer(e.target)) return;
    if (!e.touches || e.touches.length !== 1) return;

    e.preventDefault();

    const now = performance.now();
    const x = e.touches[0].clientX;
    const y = e.touches[0].clientY;

    const dx = this.touchLastX - x;
    const dy = this.touchLastY - y;
    const dtMs = Math.max(8, now - this.touchLastTime);

    this.touchLastX = x;
    this.touchLastY = y;
    this.touchLastTime = now;

    // Horizontal swipe drives Work Tunnel cleanly; vertical swipe drives full timeline
    const inBisque = this.activeAct.id === 'work';
    const primaryDelta =
      inBisque && Math.abs(dx) > Math.abs(dy) * 0.9 ? dx * 1.85 : dy * 1.55;

    const deltaProgress = primaryDelta / this.totalRunway;
    this.target = clamp(this.target + deltaProgress, 0, 1);
    this.touchMomentum = clamp((deltaProgress / dtMs) * 16, -0.028, 0.028);

    if (Math.abs(primaryDelta) > 0.5) {
      this.direction = primaryDelta > 0 ? 1 : -1;
    }
  }

  _onTouchEnd() {
    if (!this.isTouching) return;
    this.isTouching = false;

    if (!this.isLocked && !this.prefersReducedMotion && Math.abs(this.touchMomentum) > 0.0004) {
      this.target = clamp(this.target + this.touchMomentum * 8.0, 0, 1);
    }
    this.touchMomentum = 0;
  }

  _onKeyDown(e) {
    if (this.isLocked || this.isTypingInInput(e.target)) return;
    if (this.isInsideNativeScrollContainer(e.target)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const stepSmall = 0.038;
    const stepLarge = 0.12;

    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowRight':
        e.preventDefault();
        this.nudge(stepSmall);
        break;
      case 'ArrowUp':
      case 'ArrowLeft':
        e.preventDefault();
        this.nudge(-stepSmall);
        break;
      case 'PageDown':
        e.preventDefault();
        this.nudge(stepLarge);
        break;
      case 'PageUp':
        e.preventDefault();
        this.nudge(-stepLarge);
        break;
      case ' ':
        e.preventDefault();
        this.nudge(e.shiftKey ? -stepLarge : stepLarge);
        break;
      case 'Home':
        e.preventDefault();
        this.scrollToProgress(0);
        break;
      case 'End':
        e.preventDefault();
        this.scrollToProgress(1);
        break;
      case '1':
      case '2':
      case '3':
      case '4':
      case '5': {
        const act = CINEMA_ACTS[Number(e.key) - 1];
        if (act) {
          e.preventDefault();
          this.scrollToAct(act.id);
        }
        break;
      }
      default:
        break;
    }
  }

  nudge(delta) {
    if (this.isLocked) return;
    this.target = clamp(this.target + delta, 0, 1);
    if (delta !== 0) {
      this.direction = delta > 0 ? 1 : -1;
    }
  }

  scrollToProgress(progress, immediate = false) {
    const next = clamp(Number(progress) || 0, 0, 1);
    this.direction = next >= this.current ? 1 : -1;
    this.target = next;

    if (immediate || this.prefersReducedMotion) {
      this.current = next;
      this.velocity = 0;
      this.rawVelocity = 0;
      this._checkActTransition();
      this._emitState();
    }
  }

  /**
   * Navigates cleanly to a named kiln stage and updates URL hash safely
   * without breaking browser Back behavior for #work/<slug> drawers.
   *
   * @param {string} actId
   * @param {boolean} [immediate=false]
   * @param {boolean} [syncHash=true]
   */
  scrollToAct(actId, immediate = false, syncHash = true) {
    const act = CINEMA_ACTS.find((a) => a.id === actId || a.aliases.includes(actId));
    if (!act) return;

    if (syncHash && typeof history !== 'undefined' && history.replaceState) {
      try {
        const nextHash = `#${act.hash}`;
        if (window.location.hash !== nextHash && !window.location.hash.startsWith('#work/')) {
          history.replaceState(null, '', nextHash);
        }
      } catch (_) {}
    }

    this.scrollToProgress(act.anchor, immediate);
  }

  lock() {
    this.isLocked = true;
    this.target = this.current;
  }

  unlock() {
    this.isLocked = false;
  }

  subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    this.listeners.add(fn);
    fn(this.getState());
    return () => this.listeners.delete(fn);
  }

  getState() {
    return {
      progress: this.current,
      targetProgress: this.target,
      velocity: this.velocity,
      rawVelocity: this.rawVelocity,
      direction: this.direction,
      actId: this.activeAct.id,
      actIndex: this.activeAct.index,
      actCode: this.activeAct.code,
      actLabel: this.activeAct.label,
      kilnPhase: this.activeAct.kilnPhase,
      isLocked: this.isLocked,
    };
  }

  update(dtSeconds) {
    const dt = clamp(Number(dtSeconds) || 0.016, 0.001, 0.05);
    const alpha = 1 - Math.exp(-this.damping * dt);
    const prev = this.current;
    const diff = this.target - this.current;

    if (Math.abs(diff) > 0.00001) {
      this.current += diff * alpha;
    } else {
      this.current = this.target;
    }

    const delta = this.current - prev;
    this.rawVelocity = (delta / dt) * this.velocityScale;

    const velAlpha = 1 - Math.exp(-12.0 * dt);
    this.velocity += (this.rawVelocity - this.velocity) * velAlpha;
    if (Math.abs(this.velocity) < 0.0008) {
      this.velocity = 0;
    }

    this._checkActTransition();
    return this._emitState();
  }

  _checkActTransition() {
    const nextAct = resolveActForProgress(this.current);
    if (nextAct.id !== this.activeAct.id) {
      const prevAct = this.activeAct;
      this.activeAct = nextAct;
      try {
        this.onActChange(nextAct, prevAct);
      } catch (err) {
        console.error('CinemaScroll onActChange error:', err);
      }
    }
  }

  _emitState() {
    const snapshot = this.getState();
    try {
      this.onUpdate(snapshot);
      this.listeners.forEach((fn) => fn(snapshot));
    } catch (err) {
      console.error('CinemaScroll listener error:', err);
    }
    return snapshot;
  }

  destroy() {
    window.removeEventListener('wheel', this._handleWheel);
    window.removeEventListener('touchstart', this._handleTouchStart);
    window.removeEventListener('touchmove', this._handleTouchMove);
    window.removeEventListener('touchend', this._handleTouchEnd);
    window.removeEventListener('touchcancel', this._handleTouchEnd);
    window.removeEventListener('keydown', this._handleKeyDown);
    window.removeEventListener('hashchange', this._handleHashChange);
    this.listeners.clear();
  }
}