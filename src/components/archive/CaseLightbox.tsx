import { useEffect, useId, useState } from 'react';
import { CASE_CATALOG, getCaseWriteup } from '../../data/cases';
import { getRecommendedScopesForCase, type ScopeOption } from '../../inquiry/validation';
import { StatusBadge, useModalDialog } from '../ui';
import { CaseMedia } from './CaseMedia';

interface CaseLightboxProps {
  caseIndex: number;
  plateUrls: string[];
  onClose: () => void;
  onChangeIndex: (next: number) => void;
  onEnquire: (prefill: string, scopes: ScopeOption[]) => void;
}

function getPreloadPosterSrc(index: number): string | null {
  const target = CASE_CATALOG[index];
  const m = target?.media;
  if (!m) return null;
  if (m.type === 'video') return m.poster || null;
  if (m.type === 'image') return m.src || null;
  if (m.type === 'embed') return m.poster || null;
  return null;
}

export function CaseLightbox({
  caseIndex,
  plateUrls,
  onClose,
  onChangeIndex,
  onEnquire,
}: CaseLightboxProps) {
  const dialogRef = useModalDialog(
    onClose,
    '.spec-inspector, .ledger-row__trigger, .studio-lab-row, .hud-cta-btn'
  );
  const titleId = useId();
  const [sandboxActive, setSandboxActive] = useState(false);

  const item = CASE_CATALOG[caseIndex];
  const words = item.title.split(' ');
  const paddedCase = String(item.id + 1).padStart(2, '0');
  const writeup = getCaseWriteup(item);

  const effectiveSandboxUrl =
    item.sandboxUrl ?? (item.media?.type === 'embed' ? item.media.url : undefined);
  const recommendedScopes = getRecommendedScopesForCase(item);

  useEffect(() => {
    setSandboxActive(false);
  }, [caseIndex]);

  // Preload only next/previous project posters (never their heavy videos/embeds)
  useEffect(() => {
    const prevIdx = (caseIndex - 1 + CASE_CATALOG.length) % CASE_CATALOG.length;
    const nextIdx = (caseIndex + 1) % CASE_CATALOG.length;
    const posterSrcs = [getPreloadPosterSrc(prevIdx), getPreloadPosterSrc(nextIdx)].filter(
      (src): src is string => Boolean(src)
    );
    const preloadImgs = posterSrcs.map((src) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
      return img;
    });
    return () => {
      preloadImgs.forEach((img) => {
        img.src = '';
      });
    };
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

  return (
    <dialog
      ref={dialogRef}
      className="native-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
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
              onClick={() =>
                onChangeIndex((caseIndex - 1 + CASE_CATALOG.length) % CASE_CATALOG.length)
              }
            >
              <span aria-hidden="true">←</span>
            </button>
            <button
              type="button"
              className="arch-btn"
              aria-label="Next project"
              onClick={() => onChangeIndex((caseIndex + 1) % CASE_CATALOG.length)}
            >
              <span aria-hidden="true">→</span>
            </button>
            <button
              type="button"
              className="arch-btn arch-btn--light"
              onClick={onClose}
            >
              Close <span className="visually-hidden">case study dialog </span>· Esc
            </button>
          </div>
        </div>

        <div className="case-stage" key={caseIndex}>
          <div className="case-header-block">
            <div className="case-header-top">
              <div>
                <h1 id={titleId} className="case-title">
                  {words.map((word, idx) => (
                    <span key={`${caseIndex}-w-${idx}`}>
                      <span className="word-clip">
                        <span className="word-inner">{word}</span>
                      </span>
                      {idx < words.length - 1 ? ' ' : ''}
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
                {effectiveSandboxUrl && (
                  <button
                    type="button"
                    className={`arch-btn${sandboxActive ? ' arch-btn--light' : ''}`}
                    aria-pressed={sandboxActive}
                    onClick={() => setSandboxActive((prev) => !prev)}
                  >
                    {item.status === 'lab'
                      ? sandboxActive
                        ? 'Exit Interactive Sandbox'
                        : 'Test Interactive Sandbox ↗'
                      : sandboxActive
                        ? 'Exit Live Preview'
                        : 'Live Deployment Preview ↗'}
                  </button>
                )}
                <button
                  type="button"
                  className="arch-btn arch-btn--primary"
                  onClick={() =>
                    onEnquire(
                      `Interested in commissioning a build based on "${item.title}" ([ CASE // ${paddedCase} ]).`,
                      recommendedScopes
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
          </div>

          <CaseMedia
            item={item}
            plateUrl={plateUrls[caseIndex]}
            sandboxActive={sandboxActive}
            sandboxUrl={effectiveSandboxUrl}
          />

          <div className="case-writeup-grid">
            <article className="case-writeup-col">
              <h2>01 // THE CHALLENGE</h2>
              <p>{writeup.challenge}</p>
            </article>
            <article className="case-writeup-col">
              <h2>02 // SHADER &amp; GRAPHICS ARCHITECTURE</h2>
              <p>{writeup.architecture}</p>
            </article>
            <article className="case-writeup-col">
              <h2>03 // OUTCOME &amp; METRICS</h2>
              <p>{writeup.outcome}</p>
            </article>
          </div>
        </div>
      </div>
    </dialog>
  );
}
