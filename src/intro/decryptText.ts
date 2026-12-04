import gsap from 'gsap';

const GLYPHS = '01/_\\#X';

export interface FlipCenterCoords {
  expandedX: number;
  expandedY: number;
  focusedX: number;
  focusedY: number;
  targetScale: number;
}

/**
 * Optical glyph decrypt: resolved letters render in native brand type (#EDEDED)
 * while unresolved characters cycle in crisp tabular monospace (#8A8F98).
 */
export function decryptText(
  el: HTMLElement,
  finalText: string,
  durationMs = 320,
  delayMs = 0
): () => void {
  let rafId = 0;
  let timerId = 0;
  let cancelled = false;

  const noiseSpan = document.createElement('span');
  noiseSpan.className = 'brand-glyph-noise';

  timerId = window.setTimeout(() => {
    if (cancelled) return;
    const start = performance.now();
    const len = finalText.length;

    const tick = (now: number) => {
      if (cancelled) return;
      const progress = Math.min((now - start) / Math.max(1, durationMs), 1);
      const lockedCount = Math.floor(progress * len);

      if (progress >= 1 || lockedCount >= len) {
        el.textContent = finalText;
        return;
      }

      const resolved = finalText.slice(0, lockedCount);
      let scrambled = '';
      for (let i = lockedCount; i < len; i++) {
        scrambled += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      }
      noiseSpan.textContent = scrambled;

      if (resolved) {
        el.replaceChildren(document.createTextNode(resolved), noiseSpan);
      } else {
        el.replaceChildren(noiseSpan);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  }, delayMs);

  return () => {
    cancelled = true;
    window.clearTimeout(timerId);
    cancelAnimationFrame(rafId);
    el.textContent = finalText;
  };
}

function measureFlipCoords(logoEl: HTMLElement, wrightEl: HTMLElement): FlipCenterCoords {
  const targetScale = window.innerWidth < 768 ? 1.5 : 2.15;
  const centerX = window.innerWidth / 2;
  const centerY = window.innerHeight / 2;

  gsap.set(logoEl, { clearProps: 'transform,transformOrigin', letterSpacing: '0.14em' });
  gsap.set(wrightEl, { letterSpacing: '0.14em' });
  const expRect = logoEl.getBoundingClientRect();

  gsap.set(logoEl, { letterSpacing: '0.00em' });
  gsap.set(wrightEl, { letterSpacing: '0.00em' });
  const focRect = logoEl.getBoundingClientRect();

  return {
    expandedX: centerX - (expRect.left + expRect.width / 2),
    expandedY: centerY - (expRect.top + expRect.height / 2),
    focusedX: centerX - (focRect.left + focRect.width / 2),
    focusedY: centerY - (focRect.top + focRect.height / 2),
    targetScale,
  };
}

export function prepareLogoFLIP(logoEl: HTMLElement, wrightEl?: HTMLElement): FlipCenterCoords {
  const targetWright = wrightEl ?? (logoEl.querySelector('em') as HTMLElement | null) ?? logoEl;
  const coords = measureFlipCoords(logoEl, targetWright);

  gsap.set(logoEl, {
    x: coords.expandedX,
    y: coords.expandedY,
    scale: coords.targetScale,
    transformOrigin: 'center center',
    opacity: 0,
    filter: 'blur(5px)',
    letterSpacing: '0.14em',
  });
  gsap.set(targetWright, { letterSpacing: '0.14em' });

  return coords;
}
