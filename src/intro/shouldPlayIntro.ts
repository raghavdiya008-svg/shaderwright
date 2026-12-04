let replayHandler: (() => void) | null = null;

export function registerStudioIntroReplay(handler: (() => void) | null): void {
  replayHandler = handler;
}

export function replayStudioIntro(): void {
  replayHandler?.();
}

export function shouldPlayIntro(): boolean {
  const params = new URLSearchParams(window.location.search);

  // 1. Explicit URL overrides (for sharing, testing, Awwwards links)
  if (params.get('intro') === 'true') return true;
  if (params.get('intro') === 'false' || params.get('skip') === 'true') return false;

  // 2. Respect accessibility motion settings
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;

  // 3. Detect browser page reload via Navigation Timing API
  const navEntries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  const isReload = navEntries.length > 0 && navEntries[0].type === 'reload';

  // 4. Session memory (persists across reloads in the same tab)
  const hasPlayed = sessionStorage.getItem('sw_intro_played') === 'true';

  return !(hasPlayed || isReload);
}
