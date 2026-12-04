import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { CASE_CATALOG, type CaseItem, type CaseStatus } from '../../data/cases';
import { StatusBadge } from '../ui';

const STATUS_FILTERS: Array<{ key: 'ALL' | CaseStatus; label: string }> = [
  { key: 'ALL', label: 'All' },
  { key: 'production', label: 'Production' },
  { key: 'lab', label: 'Lab // R&D' },
  { key: 'spec', label: 'Spec // WIP' },
];

interface IndexGridSheetProps {
  plateUrls: string[];
  filter: 'ALL' | CaseStatus;
  onFilterChange: (next: 'ALL' | CaseStatus) => void;
  onSelect: (index: number) => void;
  onEnsurePlate?: (index: number) => void;
  telemetryText: string;
  orbitNote?: string | null;
  canTryOrbit?: boolean;
  onTryOrbit?: () => void;
}

export function IndexGridSheet({
  plateUrls,
  filter,
  onFilterChange,
  onSelect,
  onEnsurePlate,
  telemetryText,
  orbitNote,
  canTryOrbit,
  onTryOrbit,
}: IndexGridSheetProps) {
  const [hoveredItem, setHoveredItem] = useState<CaseItem | null>(null);
  const [previewItem, setPreviewItem] = useState<CaseItem | null>(null);
  const [localThumbs, setLocalThumbs] = useState<Record<number, string>>({});

  const previewRef = useRef<HTMLDivElement | null>(null);
  const physicsRef = useRef({
    active: false,
    currentX: 0,
    currentY: 0,
    targetX: 0,
    targetY: 0,
    rafId: 0,
  });

  const items =
    filter === 'ALL' ? CASE_CATALOG : CASE_CATALOG.filter((item) => item.status === filter);

  const canUseCursorPreview = () =>
    typeof window !== 'undefined' &&
    window.innerWidth > 768 &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const computeClampedTarget = (clientX: number, clientY: number) => {
    const previewW = 288;
    const previewH = 180;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let x = clientX + 48;
    if (x + previewW + 24 > vw) {
      x = clientX - previewW - 36;
    }
    x = Math.max(20, Math.min(x, vw - previewW - 20));
    let y = clientY - Math.round(previewH * 0.5);
    y = Math.max(96, Math.min(y, vh - previewH - 20));
    return { x, y };
  };

  const ensurePreviewLoop = () => {
    const p = physicsRef.current;
    if (p.rafId) return;
    const reducedMotion = Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
    const tick = () => {
      const state = physicsRef.current;
      const el = previewRef.current;
      if (reducedMotion) {
        state.currentX = state.targetX;
        state.currentY = state.targetY;
      } else {
        state.currentX += (state.targetX - state.currentX) * 0.16;
        state.currentY += (state.targetY - state.currentY) * 0.16;
      }
      if (el) {
        const vx = state.targetX - state.currentX;
        const skewX = reducedMotion ? 0 : Math.max(-4, Math.min(4, -vx * 0.035));
        const rotZ = reducedMotion ? 0 : Math.max(-1.8, Math.min(1.8, vx * 0.015));
        const scale = state.active ? 1 : 0.9;
        el.style.transform = `translate3d(${state.currentX.toFixed(1)}px, ${state.currentY.toFixed(1)}px, 0) scale(${scale}) skewX(${skewX.toFixed(2)}deg) rotate(${rotZ.toFixed(2)}deg)`;
      }
      const dx = Math.abs(state.targetX - state.currentX);
      const dy = Math.abs(state.targetY - state.currentY);
      if (state.active || (!reducedMotion && (dx > 0.35 || dy > 0.35))) {
        state.rafId = requestAnimationFrame(tick);
      } else {
        state.rafId = 0;
      }
    };
    p.rafId = requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => {
      if (physicsRef.current.rafId) {
        cancelAnimationFrame(physicsRef.current.rafId);
        physicsRef.current.rafId = 0;
      }
    };
  }, []);

  const handleRowEnter = (item: CaseItem, e: ReactMouseEvent<HTMLTableRowElement>) => {
    if (!canUseCursorPreview()) return;
    if (onEnsurePlate) {
      onEnsurePlate(item.id);
    }
    if (!plateUrls[item.id] && !localThumbs[item.id]) {
      void import('../../scene/plateRenderer').then(({ renderCasePlateDataUrl }) => {
        const url = renderCasePlateDataUrl(item, { width: 512, height: 320 });
        setLocalThumbs((prev) => (prev[item.id] ? prev : { ...prev, [item.id]: url }));
      });
    }
    const { x, y } = computeClampedTarget(e.clientX, e.clientY);
    const p = physicsRef.current;
    if (!p.active) {
      p.currentX = x;
      p.currentY = y;
    }
    p.targetX = x;
    p.targetY = y;
    p.active = true;
    ensurePreviewLoop();
    setHoveredItem(item);
    setPreviewItem(item);
  };

  const handleTableMouseMove = (e: ReactMouseEvent<HTMLTableSectionElement>) => {
    if (!physicsRef.current.active || !canUseCursorPreview()) return;
    const { x, y } = computeClampedTarget(e.clientX, e.clientY);
    physicsRef.current.targetX = x;
    physicsRef.current.targetY = y;
    ensurePreviewLoop();
  };

  const handleTableMouseLeave = () => {
    physicsRef.current.active = false;
    setHoveredItem(null);
  };

  return (
    <div className="index-panel">
      <main
        id="main-content"
        tabIndex={-1}
        className="index-inner"
        aria-label="Editorial project archive ledger"
      >
        <section className="ledger-head" aria-labelledby="index-works-heading">
          <div className="ledger-head__title-row">
            <h1 id="index-works-heading" className="index-title">
              Selected <em>Works</em>
              <span className="index-title__count">({items.length})</span>
            </h1>
            <div className="ledger-head__meta">{telemetryText}</div>
          </div>

          <div className="ledger-filter-bar" role="group" aria-label="Filter archive entries">
            {STATUS_FILTERS.map((f) => {
              const isActive = filter === f.key;
              const count =
                f.key === 'ALL'
                  ? CASE_CATALOG.length
                  : CASE_CATALOG.filter((c) => c.status === f.key).length;
              return (
                <button
                  key={f.key}
                  type="button"
                  className={`ledger-filter-btn${isActive ? ' is-active' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => {
                    onFilterChange(f.key);
                  }}
                >
                  {isActive && <span className="ledger-filter-dot" aria-hidden="true" />}
                  <span>
                    {f.label} ({count})
                  </span>
                </button>
              );
            })}
          </div>

          {orbitNote && (
            <div className="ledger-orbit-note" role="note">
              <span className="ledger-orbit-note__text">{orbitNote}</span>
              {canTryOrbit && onTryOrbit && (
                <button type="button" className="arch-btn ledger-orbit-note__btn" onClick={onTryOrbit}>
                  Try the Orbit view →
                </button>
              )}
            </div>
          )}
        </section>

        {/* Responsive Data Table (6-column table >= 768px, stacked card rows < 768px) */}
        <div className="ledger-table-wrap">
          <table className="ledger-table" aria-label="Selected Works Archive">
            <thead>
              <tr>
                <th scope="col" className="ledger-col-id">
                  [ ID ]
                </th>
                <th scope="col" className="ledger-col-project">
                  PROJECT / SPEC NAME
                </th>
                <th scope="col" className="ledger-col-sector">
                  DISCIPLINE / SECTOR
                </th>
                <th scope="col" className="ledger-col-stack">
                  TECH STACK MATRIX
                </th>
                <th scope="col" className="ledger-col-year">
                  YEAR
                </th>
                <th scope="col" className="ledger-col-status">
                  STATUS / LINK
                </th>
              </tr>
            </thead>
            <tbody
              className={hoveredItem ? 'has-hover' : ''}
              onMouseMove={handleTableMouseMove}
              onMouseLeave={handleTableMouseLeave}
            >
              {items.map((item) => {
                const paddedId = String(item.id + 1).padStart(2, '0');
                const isRowActive = hoveredItem?.id === item.id;
                return (
                  <tr
                    key={item.id}
                    className={`ledger-row${isRowActive ? ' is-hovered' : ''}`}
                    onMouseEnter={(e) => handleRowEnter(item, e)}
                    onClick={() => onSelect(item.id)}
                  >
                    <td className="ledger-cell ledger-cell--id" data-label="[ ID ]">
                      [ {paddedId} ]
                    </td>
                    <td className="ledger-cell ledger-cell--name" data-label="PROJECT / SPEC NAME">
                      <button
                        type="button"
                        className="ledger-row__trigger"
                        aria-label={`${item.title}, case study — ${item.industry}, ${item.year}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelect(item.id);
                        }}
                      >
                        <span className="ledger-row__title">{item.title}</span>
                      </button>
                    </td>
                    <td
                      className="ledger-cell ledger-cell--sector"
                      data-label="DISCIPLINE / SECTOR"
                    >
                      {item.industry}
                    </td>
                    <td className="ledger-cell ledger-cell--stack" data-label="TECH STACK MATRIX">
                      {item.stack.join(' • ')}
                    </td>
                    <td className="ledger-cell ledger-cell--year" data-label="YEAR">
                      {item.year}
                    </td>
                    <td className="ledger-cell ledger-cell--status" data-label="STATUS / LINK">
                      <div className="ledger-status-wrap">
                        <StatusBadge item={item} />
                        <span className="ledger-row__arrow" aria-hidden="true">
                          ↗
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>

      {/* Top-level Footer Landmark outside main */}
      <footer className="ledger-footer index-inner">
        <span className="ledger-footer__meta">
          SHADERWRIGHT ARCHIVE // {items.length} OF {CASE_CATALOG.length} RECORDS
        </span>
        <div className="ledger-footer__links">
          <a href="https://github.com/" target="_blank" rel="noopener noreferrer">
            → GitHub
          </a>
          <a href="https://x.com/" target="_blank" rel="noopener noreferrer">
            → X
          </a>
          <a href="https://instagram.com/" target="_blank" rel="noopener noreferrer">
            → Instagram
          </a>
        </div>
      </footer>

      {/* Magnetic Floating Cursor Preview */}
      <div
        ref={previewRef}
        className={`cursor-preview${hoveredItem && previewItem ? ' is-active' : ''}`}
        aria-hidden="true"
      >
        {previewItem && (plateUrls[previewItem.id] || localThumbs[previewItem.id]) && (
          <img
            className="cursor-preview__img"
            src={plateUrls[previewItem.id] || localThumbs[previewItem.id]}
            alt=""
          />
        )}
      </div>
    </div>
  );
}
