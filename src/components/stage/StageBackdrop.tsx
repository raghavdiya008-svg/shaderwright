import type { RefObject } from 'react';
import { CASE_CATALOG, formatCaseBadge } from '../../data/cases';
import type { HoverInfo } from '../../scene/WorldScene';

interface StageBackdropProps {
  obsidianVeilRef: RefObject<HTMLDivElement>;
  canvasRef: RefObject<HTMLCanvasElement>;
  shouldRenderCanvas: boolean;
  canvasMountKey: number;
  telemetryPingRef: RefObject<HTMLDivElement>;
  hoverCardRef: RefObject<HTMLDivElement>;
  showSanctuaryScrim: boolean;
  isDocRoute: boolean;
  viewMode: 'orbit' | 'index';
  isOverlayOpen: boolean;
  dollyCaseId: number | null;
  hoverInfo: HoverInfo | null;
}

export function StageBackdrop({
  obsidianVeilRef,
  canvasRef,
  shouldRenderCanvas,
  canvasMountKey,
  telemetryPingRef,
  hoverCardRef,
  showSanctuaryScrim,
  isDocRoute,
  viewMode,
  isOverlayOpen,
  dollyCaseId,
  hoverInfo,
}: StageBackdropProps) {
  return (
    <>
      <div className="stage-shell" aria-hidden="true">
        <div ref={obsidianVeilRef} className="intro-obsidian-veil" />
        {/* Layer 2: Transparent WebGL 3D Aperture Stage (mounted only while Orbit WebGL is active) */}
        {shouldRenderCanvas && (
          <canvas
            key={canvasMountKey}
            ref={canvasRef}
            className="webgl-stage"
            role="img"
            aria-label="Interactive 3D optical rings displaying 36 Shaderwright case studies across four tiers"
            aria-hidden="true"
          />
        )}
      </div>

      {/* Phase 3 Telemetry Ping */}
      <div ref={telemetryPingRef} className="intro-telemetry-ping" aria-hidden="true">
        [ BUFFERS COMPILED // 36 NODES READY ]
      </div>

      {/* Layer 3: Top Protective Scrim in Sanctuary Mode preventing card bleed behind header */}
      <div
        className={`sanctuary-top-scrim${showSanctuaryScrim ? ' is-active' : ''}`}
        aria-hidden="true"
      />

      {/* Native scroll runway collapsed cleanly when viewing Editorial Index */}
      <div
        className={`scroll-track${viewMode === 'index' || isDocRoute ? ' is-collapsed' : ''}`}
        aria-hidden="true"
      />

      {/* Magnetic Hover Cursor Tooltip (Visual Pointer Hint Only; announced via Orbit inspector) */}
      <div
        ref={hoverCardRef}
        className={`hover-card${!isDocRoute && viewMode === 'orbit' && hoverInfo && !isOverlayOpen && dollyCaseId === null ? ' is-visible' : ''}`}
        aria-hidden="true"
      >
        {hoverInfo && (
          <div className="hover-card__meta">
            <div className="hover-card__num">
              {formatCaseBadge(hoverInfo.caseItem, CASE_CATALOG.length)} ·{' '}
              {hoverInfo.caseItem.industry}
            </div>
            <div className="hover-card__title">{hoverInfo.caseItem.title}</div>
            <div className="hover-card__line">{hoverInfo.caseItem.line}</div>
          </div>
        )}
      </div>
    </>
  );
}
