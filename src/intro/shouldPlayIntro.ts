let replayHandler: (() => void) | null = null;

export function registerStudioIntroReplay(handler: (() => void) | null): void {
  replayHandler = handler;
}

export function replayStudioIntro(): void {
  replayHandler?.();
}

export function markIntroPlayed(): void {
  try {
    sessionStorage.setItem('sw_intro_played', 'true');
  } catch {
    // Ignore storage restrictions
  }
}

export function shouldPlayIntro(): boolean {
  const params = new URLSearchParams(window.location.search);

  // 1. Explicit URL overrides (for sharing, testing, Awwwards links)
  if (params.get('intro') === 'true') return true;
  if (params.get('intro') === 'false' || params.get('skip') === 'true') return false;

  // 2. Respect accessibility motion settings
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;

  // 3. Detect browser page reload via Navigation Timing API (+ legacy fallback)
  const navEntries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  const legacyNavType =
    typeof performance !== 'undefined' &&
    'navigation' in performance &&
    (performance as unknown as { navigation?: { type?: number } }).navigation?.type === 1;
  const isReload = (navEntries.length > 0 && navEntries[0].type === 'reload') || legacyNavType;

  // 4. Session memory (persists across reloads and route re-entries in the same tab)
  let hasPlayed = false;
  try {
    hasPlayed = sessionStorage.getItem('sw_intro_played') === 'true';
  } catch {
    hasPlayed = false;
  }

  return !(hasPlayed || isReload);
}
