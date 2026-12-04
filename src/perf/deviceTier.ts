/**
 * Client runtime capability & performance-tier detection utility.
 *
 * Tier decision matrix (evaluated in strict precedence order):
 * 1. `fallback` — WebGL is NOT initialized and Three.js is NOT downloaded:
 *    - WebGL2 context creation unavailable (`webgl2 === false`)
 *    - `prefers-reduced-motion: reduce`
 *    - Data conservation requested (`navigator.connection?.saveData === true`,
 *      `prefers-reduced-data: reduce`, or `Save-Data: on` server hint)
 *    - Severely constrained hardware (`deviceMemory <= 2 GB`, `hardwareConcurrency <= 2`,
 *      or `<= 4 GB` + `<= 4` cores combined with mobile/coarse-pointer form factor)
 *
 * 2. `lite` — WebGL2 runs in constrained mode (DPR capped at `1.5`, `512px` card textures,
 *    no offscreen `postRT`/`sceneRT` post-processing FBOs, linear filtering without mipmaps,
 *    lazy outer-ring texture hydration):
 *    - Coarse touch pointer (`hover: none` / `pointer: coarse`)
 *    - Narrow viewport (`< 768px`)
 *    - `navigator.deviceMemory <= 4`
 *    - `navigator.hardwareConcurrency <= 4`
 *
 * 3. `full` — Full dual-pass WebGL2 optical pipeline (`DPR <= 2`, `1024px` plates, FBO optics).
 */

export type PerformanceTier = 'full' | 'lite' | 'fallback';

export interface CapabilitySignals {
  webgl2: boolean;
  reducedMotion: boolean;
  coarsePointer: boolean;
  viewportWidth: number;
  deviceMemoryGB: number | null;
  hardwareConcurrency: number | null;
  saveData: boolean;
  reducedData: boolean;
}

export interface DeviceCapabilityAssessment {
  tier: PerformanceTier;
  signals: CapabilitySignals;
  reasons: string[];
  isMobileOrTouch: boolean;
  defaultToIndex: boolean;
  canOptIntoOrbit: boolean;
}

interface NavigatorNetworkInfo {
  saveData?: boolean;
}

interface ExtendedNavigator extends Navigator {
  deviceMemory?: number;
  connection?: NavigatorNetworkInfo;
}

let cachedWebgl2Support: boolean | null = null;

export function detectWebGL2Support(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (cachedWebgl2Support !== null) return cachedWebgl2Support;

  try {
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const gl = probe.getContext('webgl2', {
      failIfMajorPerformanceCaveat: false,
      powerPreference: 'default',
    });
    if (!gl) {
      cachedWebgl2Support = false;
      return false;
    }
    const loseExt = gl.getExtension('WEBGL_lose_context');
    loseExt?.loseContext();
    cachedWebgl2Support = true;
    return true;
  } catch {
    cachedWebgl2Support = false;
    return false;
  }
}

export function resetWebGL2DetectionCache(): void {
  cachedWebgl2Support = null;
}

function readSaveDataSignal(nav: ExtendedNavigator): boolean {
  if (nav.connection?.saveData === true) return true;
  if (typeof document !== 'undefined') {
    const meta = document.querySelector('meta[name="save-data"]')?.getAttribute('content');
    if (meta && meta.toLowerCase() === 'on') return true;
    if (document.documentElement?.dataset?.saveData === 'on') return true;
  }
  return false;
}

export function collectCapabilitySignals(): CapabilitySignals {
  if (typeof window === 'undefined') {
    return {
      webgl2: false,
      reducedMotion: false,
      coarsePointer: false,
      viewportWidth: 1440,
      deviceMemoryGB: null,
      hardwareConcurrency: null,
      saveData: false,
      reducedData: false,
    };
  }

  const nav = navigator as ExtendedNavigator;
  const reducedMotion = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const coarsePointer = Boolean(
    window.matchMedia &&
      (window.matchMedia('(hover: none)').matches ||
        window.matchMedia('(pointer: coarse)').matches)
  );
  const reducedData = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-data: reduce)').matches
  );
  const deviceMemoryGB =
    typeof nav.deviceMemory === 'number' && Number.isFinite(nav.deviceMemory)
      ? nav.deviceMemory
      : null;
  const hardwareConcurrency =
    typeof nav.hardwareConcurrency === 'number' && Number.isFinite(nav.hardwareConcurrency)
      ? nav.hardwareConcurrency
      : null;

  return {
    webgl2: detectWebGL2Support(),
    reducedMotion,
    coarsePointer,
    viewportWidth: window.innerWidth || document.documentElement?.clientWidth || 1440,
    deviceMemoryGB,
    hardwareConcurrency,
    saveData: readSaveDataSignal(nav),
    reducedData,
  };
}

export function evaluateDeviceTier(signals: CapabilitySignals): DeviceCapabilityAssessment {
  const reasons: string[] = [];
  const isMobileOrTouch = signals.viewportWidth < 768 || signals.coarsePointer;

  if (!signals.webgl2) reasons.push('no-webgl2');
  if (signals.reducedMotion) reasons.push('prefers-reduced-motion');
  if (signals.saveData) reasons.push('save-data');
  if (signals.reducedData) reasons.push('prefers-reduced-data');

  const severeMemory = signals.deviceMemoryGB !== null && signals.deviceMemoryGB <= 2;
  const severeCpu = signals.hardwareConcurrency !== null && signals.hardwareConcurrency <= 2;
  const lowEndMobile =
    isMobileOrTouch &&
    signals.deviceMemoryGB !== null &&
    signals.deviceMemoryGB <= 4 &&
    signals.hardwareConcurrency !== null &&
    signals.hardwareConcurrency <= 4;

  if (severeMemory) reasons.push(`low-memory-${signals.deviceMemoryGB}gb`);
  if (severeCpu) reasons.push(`low-cores-${signals.hardwareConcurrency}`);
  if (lowEndMobile) reasons.push('constrained-mobile-profile');

  const isFallback =
    !signals.webgl2 ||
    signals.reducedMotion ||
    signals.saveData ||
    signals.reducedData ||
    severeMemory ||
    severeCpu ||
    lowEndMobile;

  if (isFallback) {
    return {
      tier: 'fallback',
      signals,
      reasons,
      isMobileOrTouch,
      defaultToIndex: true,
      canOptIntoOrbit: signals.webgl2,
    };
  }

  const modMemory = signals.deviceMemoryGB !== null && signals.deviceMemoryGB <= 4;
  const modCpu = signals.hardwareConcurrency !== null && signals.hardwareConcurrency <= 4;
  if (signals.coarsePointer) reasons.push('coarse-pointer');
  if (signals.viewportWidth < 768) reasons.push('narrow-viewport');
  if (modMemory) reasons.push(`memory-${signals.deviceMemoryGB}gb`);
  if (modCpu) reasons.push(`cores-${signals.hardwareConcurrency}`);

  const isLite = isMobileOrTouch || modMemory || modCpu;
  return {
    tier: isLite ? 'lite' : 'full',
    signals,
    reasons: reasons.length > 0 ? reasons : ['desktop-webgl2-capable'],
    isMobileOrTouch,
    defaultToIndex: isMobileOrTouch,
    canOptIntoOrbit: true,
  };
}

export function detectDeviceCapabilities(): DeviceCapabilityAssessment {
  return evaluateDeviceTier(collectCapabilitySignals());
}
