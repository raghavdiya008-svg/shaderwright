/**
 * SHADERWRIGHT — PROCEDURAL KILN WEB AUDIO ENGINE
 * "Fired, not templated."
 *
 * Strictly muted by default (opt-in only via HUD Sound toggle).
 * Synthesizes three cohesive physical kiln textures with zero audio assets:
 *   1. Low Kiln-Roar Bed   — Warm brown/pink filtered hearth air + subtle 55 Hz body
 *                            whose cutoff opens with firing temperature & scroll speed.
 *   2. Faint Ember Crackle — Sparse, organic micro-pop impulses scheduled gently
 *                            when the kiln is hot (never harsh or distracting).
 *   3. Glazed Ceramic Tap  — Crisp resonant stoneware/glass tap on hover & click,
 *                            plus filtered thermal air sweep across Stage 03 Glaze wipes.
 *
 * Includes smooth fade-in/fade-out on toggle, DynamicsCompressor headroom,
 * and automatic suspend/resume when the browser tab goes hidden.
 */

const clamp = (val, min, max) => Math.min(max, Math.max(min, val));

export class CinemaAudio {
  /**
   * @param {object} [options]
   * @param {number} [options.masterVolume=0.34]
   * @param {Function} [options.onStateChange]
   */
  constructor({ masterVolume = 0.34, onStateChange = null } = {}) {
    this.masterVolume = clamp(masterVolume, 0.05, 0.8);
    this.onStateChange = typeof onStateChange === 'function' ? onStateChange : () => {};

    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;

    // Kiln-roar bed nodes
    this.roarSource = null;
    this.roarFilter = null;
    this.roarGain = null;
    this.hearthOsc = null;
    this.hearthGain = null;

    // Reusable noise buffers
    this.brownNoiseBuffer = null;
    this.crackleTimerId = null;

    // Runtime state
    this.isSupported = Boolean(
      typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
    );
    this.isEnabled = false;
    this.isInitialized = false;
    this.currentHeat = 0.2;

    // Rate-limiting timestamps (ms)
    this.lastHoverAt = 0;
    this.lastStageCueAt = 0;
    this.lastPortalAt = 0;

    this._handleVisibility = this._onVisibilityChange.bind(this);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._handleVisibility);
    }
  }

  /**
   * Lazily initializes Web Audio graph inside a user gesture.
   *
   * @returns {boolean}
   */
  _initGraph() {
    if (this.isInitialized) return true;
    if (!this.isSupported) return false;

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      // Gentle master compressor keeps taps and sweeps smooth and ear-safe
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-18, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(20, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.004, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.2, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this._buildBrownNoiseBuffer();
      this._buildKilnRoarBed();

      this.isInitialized = true;
      return true;
    } catch (err) {
      console.warn('Shaderwright audio unavailable; staying muted:', err);
      this.isSupported = false;
      return false;
    }
  }

  /**
   * Generates a seamless 4-second warm brown/pink noise loop for the kiln draft.
   */
  _buildBrownNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.025 * white) / 1.025;
      // Gentle loop edge crossfade window prevents any seam click
      const edgeFade =
        i < 512
          ? i / 512
          : i > length - 512
          ? (length - i) / 512
          : 1;
      data[i] = clamp(lastOut * 3.1 * edgeFade, -1, 1);
    }

    this.brownNoiseBuffer = buffer;
  }

  /**
   * Builds the low continuous kiln-roar bed (filtered draft air + deep 58 Hz chamber resonance).
   */
  _buildKilnRoarBed() {
    const now = this.ctx.currentTime;

    // 1. Filtered kiln air draft
    this.roarSource = this.ctx.createBufferSource();
    this.roarSource.buffer = this.brownNoiseBuffer;
    this.roarSource.loop = true;

    this.roarFilter = this.ctx.createBiquadFilter();
    this.roarFilter.type = 'lowpass';
    this.roarFilter.frequency.setValueAtTime(140, now);
    this.roarFilter.Q.setValueAtTime(1.1, now);

    this.roarGain = this.ctx.createGain();
    this.roarGain.gain.setValueAtTime(0.24, now);

    this.roarSource.connect(this.roarFilter);
    this.roarFilter.connect(this.roarGain);
    this.roarGain.connect(this.compressor);
    this.roarSource.start(now);

    // 2. Subtle brick-chamber sub resonance (58 Hz sine)
    this.hearthOsc = this.ctx.createOscillator();
    this.hearthOsc.type = 'sine';
    this.hearthOsc.frequency.setValueAtTime(58, now);

    this.hearthGain = this.ctx.createGain();
    this.hearthGain.gain.setValueAtTime(0.065, now);

    this.hearthOsc.connect(this.hearthGain);
    this.hearthGain.connect(this.compressor);
    this.hearthOsc.start(now);
  }

  /**
   * Schedules sparse, realistic kiln ember micro-crackles while audio is active.
   */
  _scheduleNextCrackle() {
    if (this.crackleTimerId) {
      clearTimeout(this.crackleTimerId);
      this.crackleTimerId = null;
    }
    if (!this.isEnabled) return;

    // More active around bisque/peak heat, calmer in cool stages
    const baseInterval = 700 + Math.random() * 1900;
    const heatFactor = 1.2 - this.currentHeat * 0.45;
    const delayMs = Math.round(baseInterval * heatFactor);

    this.crackleTimerId = setTimeout(() => {
      if (!this.isEnabled) return;
      this._triggerEmberCrackle();
      this._scheduleNextCrackle();
    }, delayMs);
  }

  /**
   * Fires one delicate bandpass impulse simulating kiln brick/ember expansion.
   */
  _triggerEmberCrackle() {
    if (!this._canPlay()) return;

    try {
      const now = this.ctx.currentTime;
      const sampleCount = Math.floor(this.ctx.sampleRate * 0.014);
      const buf = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);

      for (let i = 0; i < sampleCount; i++) {
        const env = Math.pow(1 - i / sampleCount, 3.2);
        ch[i] = (Math.random() * 2 - 1) * env;
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600 + Math.random() * 2600, now);
      filter.Q.setValueAtTime(2.6, now);

      const gain = this.ctx.createGain();
      const level = 0.022 + Math.random() * 0.028 * (0.4 + this.currentHeat * 0.6);
      gain.gain.setValueAtTime(level, now);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor);
      src.start(now);
    } catch (_) {}
  }

  /**
   * Smoothly fades kiln audio in inside a user gesture.
   *
   * @returns {Promise<boolean>}
   */
  async enable() {
    if (!this._initGraph()) return false;

    try {
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }

      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.masterVolume, now, 0.22);

      this.isEnabled = true;
      this._emitState();
      this._scheduleNextCrackle();
      this.playClick(1.05);
      return true;
    } catch (err) {
      console.warn('CinemaAudio enable blocked:', err);
      return false;
    }
  }

  /**
   * Smoothly fades output down to silence and suspends AudioContext to save CPU.
   */
  disable() {
    this.isEnabled = false;
    if (this.crackleTimerId) {
      clearTimeout(this.crackleTimerId);
      this.crackleTimerId = null;
    }
    this._emitState();

    if (!this.isInitialized || !this.ctx || !this.masterGain) return;

    try {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.12);

      setTimeout(() => {
        if (!this.isEnabled && this.ctx && this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      }, 460);
    } catch (_) {}
  }

  /**
   * Toggles audio state between active and muted.
   *
   * @returns {Promise<boolean>}
   */
  async toggle() {
    if (this.isEnabled) {
      this.disable();
      return false;
    }
    return this.enable();
  }

  getState() {
    return {
      isSupported: this.isSupported,
      isEnabled: this.isEnabled,
    };
  }

  /**
   * Modulates the kiln-roar draft cutoff & chamber resonance live with scroll
   * velocity, firing temperature (0..1), and Bone Gallery light mix.
   *
   * @param {number} progress
   * @param {number} velocity
   * @param {number} lightMix
   * @param {number} [temperatureC=420]
   */
  updateScroll(progress = 0, velocity = 0, lightMix = 0, temperatureC = 420) {
    this.currentHeat = clamp((temperatureC - 180) / (1240 - 180), 0, 1);

    if (!this._canPlay()) return;

    try {
      const now = this.ctx.currentTime;
      const speed = clamp(Math.abs(velocity), 0, 1.5);
      const lMix = clamp(lightMix, 0, 1);

      // Kiln draft opens subtly with temperature & scroll velocity, calms in Bone gallery
      const targetCutoff =
        125 + this.currentHeat * 115 + speed * 240 - lMix * 35 + progress * 20;
      this.roarFilter.frequency.setTargetAtTime(clamp(targetCutoff, 85, 560), now, 0.14);

      const targetRoarGain = 0.20 + this.currentHeat * 0.08 - lMix * 0.07;
      this.roarGain.gain.setTargetAtTime(clamp(targetRoarGain, 0.10, 0.34), now, 0.18);
    } catch (_) {}
  }

  /**
   * Delicate glazed-glass / ceramic tap on hover (rate-limited).
   *
   * @param {number} [pitchMultiplier=1]
   */
  playHover(pitchMultiplier = 1) {
    if (!this._canPlay()) return;

    const nowMs = performance.now();
    if (nowMs - this.lastHoverAt < 85) return;
    this.lastHoverAt = nowMs;

    try {
      const now = this.ctx.currentTime;
      const mult = clamp(pitchMultiplier, 0.7, 1.45);

      // Pure glass rim harmonic overtone pair
      [1480 * mult, 2240 * mult].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        const peak = idx === 0 ? 0.048 : 0.02;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + (idx === 0 ? 0.085 : 0.045));

        osc.connect(gain);
        gain.connect(this.compressor);
        osc.start(now);
        osc.stop(now + 0.095);
      });
    } catch (_) {}
  }

  /**
   * Crisp tactile stoneware ceramic knock + brief glass ring on selection/click.
   *
   * @param {number} [pitchMultiplier=1]
   */
  playClick(pitchMultiplier = 1) {
    if (!this._canPlay()) return;

    try {
      const now = this.ctx.currentTime;
      const mult = clamp(pitchMultiplier, 0.75, 1.4);

      // Ceramic body knock
      const knock = this.ctx.createOscillator();
      const knockGain = this.ctx.createGain();
      knock.type = 'triangle';
      knock.frequency.setValueAtTime(340 * mult, now);
      knock.frequency.exponentialRampToValueAtTime(115 * mult, now + 0.045);

      knockGain.gain.setValueAtTime(0.0001, now);
      knockGain.gain.linearRampToValueAtTime(0.14, now + 0.003);
      knockGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

      knock.connect(knockGain);
      knockGain.connect(this.compressor);
      knock.start(now);
      knock.stop(now + 0.065);

      // Subtle glazed glass ring
      const ping = this.ctx.createOscillator();
      const pingGain = this.ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(1760 * mult, now);

      pingGain.gain.setValueAtTime(0.0001, now);
      pingGain.gain.linearRampToValueAtTime(0.036, now + 0.004);
      pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

      ping.connect(pingGain);
      pingGain.connect(this.compressor);
      ping.start(now);
      ping.stop(now + 0.13);
    } catch (_) {}
  }

  /**
   * Warm kiln-door air whoosh when Stage 00 reaches 1,240 C.
   */
  playIntroBurst() {
    if (!this._canPlay()) return;
    this._triggerThermalSweep(180, 1400, 0.62, 0.18);
  }

  /**
   * Filtered thermal air sweep across the white-hot Glaze flash wipes.
   *
   * @param {boolean} [toLight=true]
   */
  playPortalSweep(toLight = true) {
    if (!this._canPlay()) return;

    const nowMs = performance.now();
    if (nowMs - this.lastPortalAt < 650) return;
    this.lastPortalAt = nowMs;

    const startHz = toLight ? 220 : 1550;
    const endHz = toLight ? 1650 : 210;
    this._triggerThermalSweep(startHz, endHz, 0.55, 0.16);
  }

  /**
   * Subtle ceramic chime when crossing into a new kiln firing stage.
   *
   * @param {number} stageIndex
   */
  playActTransition(stageIndex = 0) {
    if (!this._canPlay()) return;

    const nowMs = performance.now();
    if (nowMs - this.lastStageCueAt < 340) return;
    this.lastStageCueAt = nowMs;

    const pitches = [0.88, 0.96, 1.08, 1.18, 0.92];
    this.playHover(pitches[clamp(Number(stageIndex) || 0, 0, pitches.length - 1)]);
  }

  _triggerThermalSweep(startHz, endHz, durationSec, peakGain) {
    if (!this.brownNoiseBuffer) return;

    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.brownNoiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(1.8, now);
      filter.frequency.setValueAtTime(Math.max(60, startHz), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, endHz), now + durationSec);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + durationSec * 0.25);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor);

      src.start(now);
      src.stop(now + durationSec + 0.05);
    } catch (_) {}
  }

  _canPlay() {
    return Boolean(
      this.isEnabled &&
      this.isInitialized &&
      this.ctx &&
      this.ctx.state === 'running'
    );
  }

  _onVisibilityChange() {
    if (!this.isInitialized || !this.ctx || !this.isEnabled) return;
    if (document.hidden) {
      if (this.crackleTimerId) {
        clearTimeout(this.crackleTimerId);
        this.crackleTimerId = null;
      }
      this.ctx.suspend().catch(() => {});
    } else {
      this.ctx.resume().catch(() => {});
      this._scheduleNextCrackle();
    }
  }

  _emitState() {
    try {
      this.onStateChange(this.getState());
    } catch (err) {
      console.error('CinemaAudio onStateChange error:', err);
    }
  }

  destroy() {
    if (this.crackleTimerId) {
      clearTimeout(this.crackleTimerId);
      this.crackleTimerId = null;
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this._handleVisibility);
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.isInitialized = false;
    this.isEnabled = false;
  }
}