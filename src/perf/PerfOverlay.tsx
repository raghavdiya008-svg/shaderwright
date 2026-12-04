import { useEffect, useState } from 'react';
import type { DeviceCapabilityAssessment, PerformanceTier } from './deviceTier';

export interface WorldPerfSample {
  fps: number;
  frameMs: number;
  tier: PerformanceTier;
  idleSleeping: boolean;
  drawCalls: number;
  textures: number;
  geometries: number;
  dpr: number;
}

interface PerfOverlayProps {
  capabilities: DeviceCapabilityAssessment;
  activeTier: PerformanceTier;
  viewMode: 'orbit' | 'index';
  sample: WorldPerfSample | null;
}

interface ChromePerformanceMemory {
  usedJSHeapSize: number;
  jsHeapSizeLimit: number;
}

/**
 * Dev-only `?debug=perf` telemetry HUD. Imported strictly behind `if (import.meta.env.DEV)`
 * so Rollup/Vite tree-shakes this component completely out of production builds.
 */
export default function PerfOverlay({
  capabilities,
  activeTier,
  viewMode,
  sample,
}: PerfOverlayProps) {
  const [heapMB, setHeapMB] = useState<string>('n/a');
  const [fallbackFps, setFallbackFps] = useState<number>(0);

  useEffect(() => {
    let raf = 0;
    let frames = 0;
    let lastReport = performance.now();
    const tick = (now: number) => {
      frames += 1;
      if (now - lastReport >= 500) {
        const fps = Math.round((frames * 1000) / (now - lastReport));
        setFallbackFps(fps);
        frames = 0;
        lastReport = now;

        const mem = (performance as Performance & { memory?: ChromePerformanceMemory }).memory;
        if (mem) {
          setHeapMB(`${(mem.usedJSHeapSize / (1024 * 1024)).toFixed(1)} MB`);
        }
      }
      if (!sample) {
        raf = requestAnimationFrame(tick);
      }
    };

    if (!sample) {
      raf = requestAnimationFrame(tick);
    } else {
      const id = window.setInterval(() => {
        const mem = (performance as Performance & { memory?: ChromePerformanceMemory }).memory;
        if (mem) {
          setHeapMB(`${(mem.usedJSHeapSize / (1024 * 1024)).toFixed(1)} MB`);
        }
      }, 500);
      return () => window.clearInterval(id);
    }

    return () => cancelAnimationFrame(raf);
  }, [sample]);

  return (
    <aside
      className="perf-overlay"
      aria-label="Development performance monitor"
      data-marker="SW_PERF_OVERLAY_DEV_ONLY"
    >
      <div className="perf-overlay__head">
        <span>[ DEBUG // PERF ]</span>
        <span className="perf-overlay__tier">TIER: {activeTier.toUpperCase()}</span>
      </div>
      <dl className="perf-overlay__grid">
        <dt>View</dt>
        <dd>{viewMode}</dd>
        <dt>FPS</dt>
        <dd>{sample ? (sample.idleSleeping ? 'IDLE (0Hz)' : `${sample.fps} fps`) : `${fallbackFps} fps`}</dd>
        <dt>Frame ms</dt>
        <dd>{sample ? `${sample.frameMs.toFixed(1)} ms` : 'n/a'}</dd>
        <dt>DPR</dt>
        <dd>{sample ? sample.dpr.toFixed(2) : window.devicePixelRatio.toFixed(2)}</dd>
        <dt>GL Tex / Geo</dt>
        <dd>{sample ? `${sample.textures}t / ${sample.geometries}g` : 'unmounted'}</dd>
        <dt>Draw Calls</dt>
        <dd>{sample ? String(sample.drawCalls) : '0'}</dd>
        <dt>JS Heap</dt>
        <dd>{heapMB}</dd>
        <dt>Signals</dt>
        <dd>{capabilities.reasons.join(', ')}</dd>
      </dl>
    </aside>
  );
}
