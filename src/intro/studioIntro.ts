import gsap from 'gsap';
import { decryptText, prepareLogoFLIP } from './decryptText';
import {
  markIntroPlayed,
  registerStudioIntroReplay,
  replayStudioIntro,
  shouldPlayIntro,
} from './shouldPlayIntro';

export {
  decryptText,
  markIntroPlayed,
  prepareLogoFLIP,
  registerStudioIntroReplay,
  replayStudioIntro,
  shouldPlayIntro,
};

export interface IntroPhaseState {
  seed: number;
  iris: number;
  raster: number;
  spinFactor: number;
  camPull: number;
}

export interface IntroWorldHandle {
  introState: IntroPhaseState;
  setIntroPlaying: (playing: boolean) => void;
  prepareIntroReplay: () => void;
  waitUntilReady: (timeoutMs?: number) => Promise<void>;
}

export interface StudioIntroTargets {
  obsidianVeilEl: HTMLElement | null;
  brandEl: HTMLElement;
  shaderEl: HTMLElement;
  wrightEl: HTMLElement;
  headerScrimEl: HTMLElement | null;
  topControls: HTMLElement[];
  telemetryPingEl: HTMLElement | null;
  centerManifestoEl: HTMLElement | null;
  heroAnnotationsEl: HTMLElement | null;
  bottomElements: HTMLElement[];
  introState: IntroPhaseState;
  getWorld: () => IntroWorldHandle | null;
  waitForWorldReady?: (timeoutMs?: number) => Promise<void>;
  onStart?: () => void;
  onHudReady?: () => void;
  onComplete?: () => void;
}


/**
 * Runs the decoupled DOM-first GSAP intro:
 * - Launches immediately without waiting on WebGL shader compilation or 36 plate textures.
 * - Brings hero text and the bottom-left project card to full opacity within ~100ms of dock
 *   completion (< 600ms budget, <= 1.00s total) right alongside the first interactive unlock.
 * - Drives staggered WebGL ring bloom independently via shared `introState`.
 */
export function playStudioIntro(targets: StudioIntroTargets): () => void {
  const {
    obsidianVeilEl,
    brandEl,
    shaderEl,
    wrightEl,
    headerScrimEl,
    topControls,
    telemetryPingEl,
    centerManifestoEl,
    heroAnnotationsEl,
    bottomElements,
    introState,
    getWorld,
    waitForWorldReady,
    onStart,
    onHudReady,
    onComplete,
  } = targets;

  let cancelShaderDecrypt: (() => void) | null = null;
  let cancelWrightDecrypt: (() => void) | null = null;
  let hasStartedDocking = false;
  let isKilled = false;
  let isWorldReady = false;
  let phase2GateEvaluated = false;

  // Guard against multi-hundred-millisecond frame stalls (e.g. WebGL GPU warm-up)
  // so GSAP never jumps past Phase 2/3 in a single tick.
  gsap.ticker.lagSmoothing(80, 16);
  shaderEl.textContent = 'Shader';
  wrightEl.textContent = 'wright';

  getWorld()?.setIntroPlaying(true);
  introState.seed = 0;
  introState.iris = 0;
  introState.raster = 0;
  introState.spinFactor = 0;
  introState.camPull = 0;

  const flipCoords = prepareLogoFLIP(brandEl, wrightEl);

  if (obsidianVeilEl) {
    gsap.set(obsidianVeilEl, { opacity: 1 });
  }
  if (headerScrimEl) {
    gsap.set(headerScrimEl, { opacity: 0 });
  }
  if (topControls.length > 0) {
    gsap.set(topControls, { opacity: 0, y: -6 });
  }
  if (telemetryPingEl) {
    gsap.set(telemetryPingEl, { opacity: 0 });
  }

  const manifestoLines = centerManifestoEl
    ? (Array.from(
        centerManifestoEl.querySelectorAll(
          '.center-manifesto__primary, .center-manifesto__secondary, .center-manifesto__caption'
        )
      ) as HTMLElement[])
    : [];
  const noteLeft = heroAnnotationsEl?.querySelector('.hero-note--left') as HTMLElement | null;
  const noteRight = heroAnnotationsEl?.querySelector('.hero-note--right') as HTMLElement | null;

  if (centerManifestoEl) {
    gsap.set(centerManifestoEl, { opacity: 0 });
  }
  if (manifestoLines.length > 0) {
    gsap.set(manifestoLines, { opacity: 0, y: 7 });
  }
  if (noteLeft) gsap.set(noteLeft, { opacity: 0, x: -10 });
  if (noteRight) gsap.set(noteRight, { opacity: 0, x: 10 });
  if (!noteLeft && !noteRight && heroAnnotationsEl) {
    gsap.set(heroAnnotationsEl, { opacity: 0 });
  }
  if (bottomElements.length > 0) {
    gsap.set(bottomElements, { opacity: 0, y: 8 });
  }

  markIntroPlayed();
  onStart?.();

  const onResizeWhileCentered = () => {
    if (hasStartedDocking) return;
    const savedOpacity = gsap.getProperty(brandEl, 'opacity');
    const savedFilter = gsap.getProperty(brandEl, 'filter');
    const savedTracking = gsap.getProperty(brandEl, 'letterSpacing');
    const savedWrightTracking = gsap.getProperty(wrightEl, 'letterSpacing');
    gsap.set(brandEl, { clearProps: 'transform' });
    const rect = brandEl.getBoundingClientRect();
    const targetScale = window.innerWidth < 768 ? 1.5 : 2.15;
    const dx = window.innerWidth / 2 - (rect.left + rect.width / 2);
    const dy = window.innerHeight / 2 - (rect.top + rect.height / 2);
    gsap.set(brandEl, {
      x: dx,
      y: dy,
      scale: targetScale,
      transformOrigin: 'center center',
      opacity: savedOpacity,
      filter: savedFilter,
      letterSpacing: savedTracking,
    });
    gsap.set(wrightEl, { letterSpacing: savedWrightTracking });
  };
  window.addEventListener('resize', onResizeWhileCentered, { passive: true });

  const clearDomIntroProps = () => {
    shaderEl.textContent = 'Shader';
    wrightEl.textContent = 'wright';
    if (obsidianVeilEl) {
      gsap.set(obsidianVeilEl, { opacity: 0, clearProps: 'opacity' });
    }
    if (headerScrimEl) {
      gsap.set(headerScrimEl, { clearProps: 'opacity' });
    }
    if (topControls.length > 0) {
      gsap.set(topControls, { clearProps: 'opacity,transform' });
    }
    if (centerManifestoEl) {
      gsap.set(centerManifestoEl, { clearProps: 'opacity' });
    }
    if (manifestoLines.length > 0) {
      gsap.set(manifestoLines, { clearProps: 'opacity,transform' });
    }
    if (noteLeft) gsap.set(noteLeft, { clearProps: 'opacity,transform' });
    if (noteRight) gsap.set(noteRight, { clearProps: 'opacity,transform' });
    if (heroAnnotationsEl) gsap.set(heroAnnotationsEl, { clearProps: 'opacity' });
    if (bottomElements.length > 0) {
      gsap.set(bottomElements, { clearProps: 'opacity,transform' });
    }
  };

  const tl = gsap.timeline({
    onComplete: () => {
      window.removeEventListener('resize', onResizeWhileCentered);
      clearDomIntroProps();
      if (telemetryPingEl) {
        gsap.set(telemetryPingEl, { opacity: 0 });
      }
      markIntroPlayed();
      getWorld()?.setIntroPlaying(false);
      onComplete?.();
    },
  });

  // Pre-await WebGL shader compilation & 36-plate hydration during Phase 1 behind the obsidian veil
  const readinessPromise = waitForWorldReady
    ? waitForWorldReady(1800)
    : (getWorld()?.waitUntilReady(1800) ?? Promise.resolve());
  void readinessPromise.then(() => {
    isWorldReady = true;
    if (!isKilled && phase2GateEvaluated && tl.paused()) {
      tl.play();
    }
  });

  // Gate Phase 2/3 slightly before dock so veil never lifts onto an uncompiled black canvas
  tl.call(
    () => {
      phase2GateEvaluated = true;
      if (!isWorldReady) {
        tl.pause();
      }
    },
    [],
    0.555
  );

  // Phase 0 (0.00s -> 0.08s): Brief pure-obsidian beat so entrance emerges from silence
  // Phase 1 (0.08s -> 0.56s): Fast Focus Decrypt + Readable Hold (Wordmark)
  tl.call(
    () => {
      cancelShaderDecrypt?.();
      cancelWrightDecrypt?.();
      cancelShaderDecrypt = decryptText(shaderEl, 'Shader', 140, 0);
      cancelWrightDecrypt = decryptText(wrightEl, 'wright', 210, 0);
    },
    [],
    0.08
  );

  tl.to(
    brandEl,
    {
      opacity: 1,
      duration: 0.1,
      ease: 'power2.out',
    },
    0.08
  );

  tl.to(
    brandEl,
    {
      x: flipCoords.focusedX,
      y: flipCoords.focusedY,
      filter: 'blur(0px)',
      letterSpacing: '0.00em',
      duration: 0.18,
      ease: 'power3.out',
    },
    0.08
  );

  tl.to(
    wrightEl,
    {
      letterSpacing: '0.00em',
      duration: 0.18,
      ease: 'power3.out',
    },
    0.08
  );

  // Phase 2 (0.56s -> 0.90s): Smooth FLIP Coordinate Docking & Header Rail Ignition
  tl.call(
    () => {
      hasStartedDocking = true;
      cancelShaderDecrypt?.();
      cancelWrightDecrypt?.();
      shaderEl.textContent = 'Shader';
      wrightEl.textContent = 'wright';
    },
    [],
    0.56
  );

  tl.to(
    brandEl,
    {
      x: 0,
      y: 0,
      scale: 1,
      letterSpacing: '-0.04em',
      duration: 0.34,
      ease: 'power3.inOut',
      onComplete: () => {
        gsap.set(brandEl, {
          clearProps: 'transform,filter,letterSpacing,transformOrigin,opacity',
        });
        gsap.set(wrightEl, { clearProps: 'letterSpacing' });
      },
    },
    0.56
  );

  tl.to(
    wrightEl,
    {
      letterSpacing: '-0.015em',
      duration: 0.34,
      ease: 'power3.inOut',
    },
    0.56
  );

  if (headerScrimEl) {
    tl.to(
      headerScrimEl,
      {
        opacity: 1,
        duration: 0.2,
        ease: 'power2.out',
      },
      0.62
    );
  }

  if (topControls.length > 0) {
    const rtlControls = [...topControls].reverse();
    tl.to(
      rtlControls,
      {
        opacity: 1,
        y: 0,
        duration: 0.2,
        ease: 'power3.out',
        stagger: 0.03,
      },
      0.64
    );
  }

  // Phase 2b (0.56s -> 1.00s): Obsidian Veil Lift + Full Hero Copy & Bottom-Left Card Visibility
  // Hero manifesto & bottom-left project card reach opacity: 1 at 1.00s (within 100ms of dock).
  if (obsidianVeilEl) {
    tl.to(
      obsidianVeilEl,
      {
        opacity: 0,
        duration: 0.36,
        ease: 'power2.out',
      },
      0.56
    );
  }

  if (centerManifestoEl) {
    tl.to(
      centerManifestoEl,
      {
        opacity: 1,
        duration: 0.24,
        ease: 'power2.out',
      },
      0.74
    );
  }
  if (manifestoLines.length > 0) {
    tl.to(
      manifestoLines,
      {
        opacity: 1,
        y: 0,
        duration: 0.26,
        ease: 'power3.out',
        stagger: 0.03,
      },
      0.74
    );
  }

  if (noteLeft) {
    tl.to(
      noteLeft,
      {
        opacity: 1,
        x: 0,
        duration: 0.26,
        ease: 'power3.out',
      },
      0.72
    );
  }
  if (noteRight) {
    tl.to(
      noteRight,
      {
        opacity: 1,
        x: 0,
        duration: 0.26,
        ease: 'power3.out',
      },
      0.72
    );
  }

  if (bottomElements.length > 0) {
    tl.to(
      bottomElements,
      {
        opacity: 1,
        y: 0,
        duration: 0.26,
        ease: 'power3.out',
        stagger: 0.03,
      },
      0.70
    );
  }

  // Unlock interactive DOM HUD at t = 1.00s while keeping WebGL Phase 3 (raster/spin) active through 1.62s
  tl.call(
    () => {
      clearDomIntroProps();
      markIntroPlayed();
      onHudReady?.();
    },
    [],
    1.0
  );

  // Phase 3 (0.62s -> 1.62s): Synchronized WebGL Ring Reveal (playing over ready & hydrated scene)
  tl.to(
    introState,
    {
      seed: 1,
      duration: 0.22,
      ease: 'power2.out',
    },
    0.62
  );

  if (telemetryPingEl) {
    tl.to(
      telemetryPingEl,
      {
        opacity: 1,
        duration: 0.04,
        ease: 'none',
      },
      0.56
    );
    tl.to(
      telemetryPingEl,
      {
        opacity: 0,
        duration: 0.1,
        ease: 'power2.out',
      },
      0.66
    );
  }

  tl.to(
    introState,
    {
      iris: 1,
      duration: 0.56,
      ease: 'power3.out',
    },
    0.76
  );

  tl.to(
    introState,
    {
      camPull: 1,
      duration: 0.62,
      ease: 'power3.out',
    },
    0.76
  );

  tl.to(
    introState,
    {
      raster: 1,
      duration: 0.42,
      ease: 'power2.inOut',
    },
    1.04
  );

  tl.to(
    introState,
    {
      spinFactor: 1,
      duration: 0.3,
      ease: 'power2.inOut',
    },
    1.32
  );

  return () => {
    isKilled = true;
    gsap.ticker.lagSmoothing(500, 33);
    window.removeEventListener('resize', onResizeWhileCentered);
    cancelShaderDecrypt?.();
    cancelWrightDecrypt?.();
    tl.kill();
    shaderEl.textContent = 'Shader';
    wrightEl.textContent = 'wright';
    gsap.set(brandEl, {
      clearProps: 'transform,filter,letterSpacing,transformOrigin,opacity',
    });
    gsap.set(wrightEl, { clearProps: 'letterSpacing' });
    if (obsidianVeilEl) gsap.set(obsidianVeilEl, { clearProps: 'opacity' });
    if (headerScrimEl) gsap.set(headerScrimEl, { clearProps: 'opacity' });
    if (topControls.length > 0) gsap.set(topControls, { clearProps: 'opacity,transform' });
    if (telemetryPingEl) gsap.set(telemetryPingEl, { opacity: 0 });
    if (manifestoLines.length > 0) gsap.set(manifestoLines, { clearProps: 'opacity,transform' });
    if (centerManifestoEl) gsap.set(centerManifestoEl, { clearProps: 'opacity' });
    if (noteLeft) gsap.set(noteLeft, { clearProps: 'opacity,transform' });
    if (noteRight) gsap.set(noteRight, { clearProps: 'opacity,transform' });
    if (heroAnnotationsEl) gsap.set(heroAnnotationsEl, { clearProps: 'opacity' });
    if (bottomElements.length > 0) gsap.set(bottomElements, { clearProps: 'opacity,transform' });
    getWorld()?.setIntroPlaying(false);
  };
}
