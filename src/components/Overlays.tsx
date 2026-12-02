import { useEffect, useId, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import {
  CASE_CATALOG,
  getCaseWriteup,
  type CaseItem,
  type CaseStatus,
} from '../data/cases';
import { StatusBadge, useModalDialog } from './ui';

const STATUS_FILTERS: Array<{ key: 'ALL' | CaseStatus; label: string }> = [
  { key: 'ALL', label: 'All' },
  { key: 'production', label: 'Production' },
  { key: 'lab', label: 'Lab // R&D' },
  { key: 'spec', label: 'Spec // WIP' },
];

interface CaseModalProps {
  caseIndex: number;
  plateUrls: string[];
  onClose: () => void;
  onChangeIndex: (next: number) => void;
  onEnquire: (prefill: string) => void;
}

export function CaseLightbox({
  caseIndex,
  plateUrls,
  onClose,
  onChangeIndex,
  onEnquire,
}: CaseModalProps) {
  const dialogRef = useModalDialog(onClose);
  const titleId = useId();
  const [sandboxActive, setSandboxActive] = useState(false);
  const visualRef = useRef<HTMLDivElement | null>(null);

  const item = CASE_CATALOG[caseIndex];
  const words = item.title.split(' ');
  const paddedCase = String(item.id + 1).padStart(2, '0');
  const writeup = getCaseWriteup(item);

  useEffect(() => {
    setSandboxActive(false);
    if (visualRef.current) {
      visualRef.current.style.transform = 'perspective(1100px) rotateX(0deg) rotateY(0deg)';
    }
  }, [caseIndex]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        onChangeIndex((caseIndex + 1) % CASE_CATALOG.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onChangeIndex((caseIndex - 1 + CASE_CATALOG.length) % CASE_CATALOG.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [caseIndex, onChangeIndex]);

  const handleVisualMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    const el = visualRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    el.style.transform = `perspective(1100px) rotateX(${(-ny * 5).toFixed(2)}deg) rotateY(${(nx * 6).toFixed(2)}deg)`;
  };

  const handleVisualLeave = () => {
    if (visualRef.current) {
      visualRef.current.style.transform = 'perspective(1100px) rotateX(0deg) rotateY(0deg)';
    }
  };

  return (
    <dialog ref={dialogRef} className="native-dialog" aria-labelledby={titleId}>
      <div
        className="case-modal-surface"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="case-topbar">
          <span className="case-num">[ CASE // {paddedCase} ]</span>

          <div className="case-top-actions">
            <button
              type="button"
              className="arch-btn"
              aria-label="Previous project"
              onClick={() => onChangeIndex((caseIndex - 1 + CASE_CATALOG.length) % CASE_CATALOG.length)}
            >
              ←
            </button>
            <button
              type="button"
              className="arch-btn"
              aria-label="Next project"
              onClick={() => onChangeIndex((caseIndex + 1) % CASE_CATALOG.length)}
            >
              →
            </button>
            <button type="button" className="arch-btn arch-btn--light" onClick={onClose}>
              Close · Esc
            </button>
          </div>
        </div>

        <div className="case-stage" key={caseIndex}>
          <header className="case-header-block">
            <div className="case-header-top">
              <div>
                <h1 id={titleId} className="case-title">
                  {words.map((word, idx) => (
                    <span className="word-clip" key={`${caseIndex}-w-${idx}`}>
                      <span className="word-inner">{word}</span>
                    </span>
                  ))}
                </h1>
                <p className="case-subtitle">{item.line}</p>
              </div>

              <div className="case-action-header">
                {item.status === 'spec' && (
                  <span className="status-badge status-badge--spec">
                    <span aria-hidden="true">[ </span>
                    <span className="status-badge__dot status-badge__dot--pulse" aria-hidden="true" />
                    <span>SPEC // DEPLOYABLE IN 5 DAYS</span>
                    <span aria-hidden="true"> ]</span>
                  </span>
                )}
                <button
                  type="button"
                  className={`arch-btn${sandboxActive ? ' arch-btn--light' : ''}`}
                  onClick={() => setSandboxActive((prev) => !prev)}
                >
                  {item.status === 'lab'
                    ? sandboxActive
                      ? 'Sandbox Telemetry: On'
                      : 'Test Interactive Sandbox ↗'
                    : sandboxActive
                      ? 'Plate Inspector: On'
                      : 'Live Deployment Preview ↗'}
                </button>
                <button
                  type="button"
                  className="arch-btn arch-btn--primary"
                  onClick={() =>
                    onEnquire(
                      `Interested in commissioning a build based on "${item.title}" ([ CASE // ${paddedCase} ]).`
                    )
                  }
                >
                  Build Like This ↗
                </button>
              </div>
            </div>

            <dl className="case-meta-bar">
              <div>
                <dt>CLIENT</dt>
                <dd>{item.cat === 'Studio' ? 'Shaderwright Internal' : item.title}</dd>
              </div>
              <div>
                <dt>YEAR</dt>
                <dd>{item.year}</dd>
              </div>
              <div>
                <dt>SERVICES</dt>
                <dd>{item.scope}</dd>
              </div>
              <div>
                <dt>TECH STACK MATRIX</dt>
                <dd>{item.stack.join(' • ')}</dd>
              </div>
              <div>
                <dt>LIVE STATUS</dt>
                <dd>
                  <StatusBadge item={item} />
                </dd>
              </div>
            </dl>
          </header>

          <div
            ref={visualRef}
            className={`case-visual${sandboxActive ? ' is-sandbox' : ''}`}
            onMouseMove={handleVisualMove}
            onMouseLeave={handleVisualLeave}
          >
            <img src={plateUrls[caseIndex]} alt={`${item.title} preview`} />
            {sandboxActive && (
              <div className="case-sandbox-hud" aria-live="polite">
                <span>SHADER_STAGE // {item.style.toUpperCase()}</span>
                <span>FRAME_BUDGET: 16.6ms (60 FPS LOCK)</span>
              </div>
            )}
          </div>

          <div className="case-writeup-grid">
            <article className="case-writeup-col">
              <h3>01 // THE CHALLENGE</h3>
              <p>{writeup.challenge}</p>
            </article>
            <article className="case-writeup-col">
              <h3>02 // SHADER &amp; GRAPHICS ARCHITECTURE</h3>
              <p>{writeup.architecture}</p>
            </article>
            <article className="case-writeup-col">
              <h3>03 // OUTCOME &amp; METRICS</h3>
              <p>{writeup.outcome}</p>
            </article>
          </div>
        </div>
      </div>
    </dialog>
  );
}

interface IndexViewProps {
  plateUrls: string[];
  filter: 'ALL' | CaseStatus;
  onFilterChange: (next: 'ALL' | CaseStatus) => void;
  onSelect: (index: number) => void;
  telemetryText: string;
}

export function IndexGridSheet({
  plateUrls,
  filter,
  onFilterChange,
  onSelect,
  telemetryText,
}: IndexViewProps) {
  const [hoveredItem, setHoveredItem] = useState<CaseItem | null>(null);
  const [previewItem, setPreviewItem] = useState<CaseItem | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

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

  useEffect(() => {
    const reducedMotion = Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
    const tick = () => {
      const p = physicsRef.current;
      const el = previewRef.current;
      if (el) {
        if (reducedMotion) {
          p.currentX = p.targetX;
          p.currentY = p.targetY;
        } else {
          p.currentX += (p.targetX - p.currentX) * 0.15;
          p.currentY += (p.targetY - p.currentY) * 0.15;
        }
        const vx = p.targetX - p.currentX;
        const skewX = reducedMotion ? 0 : Math.max(-4, Math.min(4, -vx * 0.035));
        const rotZ = reducedMotion ? 0 : Math.max(-1.8, Math.min(1.8, vx * 0.015));
        const scale = p.active ? 1 : 0.9;
        el.style.transform = `translate3d(${p.currentX.toFixed(1)}px, ${p.currentY.toFixed(1)}px, 0) scale(${scale}) skewX(${skewX.toFixed(2)}deg) rotate(${rotZ.toFixed(2)}deg)`;
      }
      physicsRef.current.rafId = requestAnimationFrame(tick);
    };
    physicsRef.current.rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(physicsRef.current.rafId);
  }, []);

  const handleRowEnter = (item: CaseItem, e: ReactMouseEvent<HTMLTableRowElement>) => {
    if (!canUseCursorPreview()) return;
    const { x, y } = computeClampedTarget(e.clientX, e.clientY);
    const p = physicsRef.current;
    if (!p.active) {
      p.currentX = x;
      p.currentY = y;
    }
    p.targetX = x;
    p.targetY = y;
    p.active = true;
    setHoveredItem(item);
    setPreviewItem(item);
  };

  const handleTableMouseMove = (e: ReactMouseEvent<HTMLTableSectionElement>) => {
    if (!physicsRef.current.active || !canUseCursorPreview()) return;
    const { x, y } = computeClampedTarget(e.clientX, e.clientY);
    physicsRef.current.targetX = x;
    physicsRef.current.targetY = y;
  };

  const handleTableMouseLeave = () => {
    physicsRef.current.active = false;
    setHoveredItem(null);
  };

  return (
    <section className="index-panel" aria-label="Editorial project archive ledger">
      <div className="index-inner">
        <header className="ledger-head">
          <div className="ledger-head__title-row">
            <h2 className="index-title">
              Selected <em>Works</em>
              <span className="index-title__count">({items.length})</span>
            </h2>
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
                    setExpandedId(null);
                    onFilterChange(f.key);
                  }}
                >
                  {isActive && (
                    <span className="ledger-filter-dot" aria-hidden="true">
                      ●
                    </span>
                  )}
                  <span>
                    {f.label} ({count})
                  </span>
                </button>
              );
            })}
          </div>
        </header>

        {/* Desktop Full-Width Monospace Data Table */}
        <div className="ledger-table-wrap">
          <table className="ledger-table">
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
                    <td className="ledger-cell ledger-cell--id">[ {paddedId} ]</td>
                    <td className="ledger-cell ledger-cell--name">
                      <button
                        type="button"
                        className="ledger-row__trigger"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelect(item.id);
                        }}
                      >
                        <span className="ledger-row__title">{item.title}</span>
                      </button>
                    </td>
                    <td className="ledger-cell ledger-cell--sector">{item.industry}</td>
                    <td className="ledger-cell ledger-cell--stack">{item.stack.join(' • ')}</td>
                    <td className="ledger-cell ledger-cell--year">{item.year}</td>
                    <td className="ledger-cell ledger-cell--status">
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

        {/* Mobile Monospace Accordion List (< 768px) */}
        <div className="ledger-mobile" role="list" aria-label="Archive entries list">
          {items.map((item) => {
            const paddedId = String(item.id + 1).padStart(2, '0');
            const isExpanded = expandedId === item.id;
            return (
              <div
                key={item.id}
                role="listitem"
                className={`ledger-acc${isExpanded ? ' is-expanded' : ''}`}
              >
                <button
                  type="button"
                  className="ledger-acc__trigger"
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                >
                  <span className="ledger-acc__left">
                    <span className="ledger-acc__id">[ {paddedId} ]</span>
                    <span className="ledger-acc__title">{item.title}</span>
                  </span>
                  <span className="ledger-acc__right">
                    <StatusBadge item={item} />
                    <span className="ledger-acc__toggle" aria-hidden="true">
                      {isExpanded ? '−' : '+'}
                    </span>
                  </span>
                </button>

                {isExpanded && (
                  <div className="ledger-acc__body">
                    <dl className="ledger-acc__meta">
                      <div>
                        <dt>SECTOR</dt>
                        <dd>{item.industry}</dd>
                      </div>
                      <div>
                        <dt>YEAR</dt>
                        <dd>{item.year}</dd>
                      </div>
                      <div className="ledger-acc__meta-full">
                        <dt>STACK</dt>
                        <dd>{item.stack.join(' • ')}</dd>
                      </div>
                    </dl>
                    {plateUrls[item.id] && (
                      <div className="ledger-acc__thumb-wrap">
                        <img
                          className="ledger-acc__thumb"
                          src={plateUrls[item.id]}
                          alt={`${item.title} preview`}
                          loading="lazy"
                        />
                      </div>
                    )}
                    <button
                      type="button"
                      className="ledger-acc__launch"
                      onClick={() => onSelect(item.id)}
                    >
                      Open Case Study ↗
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Quiet In-Flow Ledger Footer */}
        <footer className="ledger-footer">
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
      </div>

      {/* Magnetic Floating Cursor Preview */}
      <div
        ref={previewRef}
        className={`cursor-preview${hoveredItem && previewItem ? ' is-active' : ''}`}
        aria-hidden="true"
      >
        {previewItem && plateUrls[previewItem.id] && (
          <img className="cursor-preview__img" src={plateUrls[previewItem.id]} alt="" />
        )}
      </div>
    </section>
  );
}
