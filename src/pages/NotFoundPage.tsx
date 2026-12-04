import { useEffect, useRef, type MouseEvent as ReactMouseEvent } from 'react';

interface NotFoundPageProps {
  onReinitialize: () => void;
}

export function NotFoundPage({ onReinitialize }: NotFoundPageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const count = 96;
    const particles = Array.from({ length: count }, (_, i) => ({
      angle: (i / count) * Math.PI * 2,
      radius: 90 + ((i * 37) % 240),
      speed: 0.08 + ((i * 13) % 10) * 0.015,
      drift: (i % 7) - 3,
    }));

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    let t = 0;
    const render = () => {
      if (!reducedMotion) {
        t += 0.016;
        rafId = requestAnimationFrame(render);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#07080b';
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;

      // Subtle glitched wireframe ring slices
      ctx.strokeStyle = 'rgba(237, 237, 237, 0.09)';
      ctx.lineWidth = 1;
      for (let r = 1; r <= 4; r++) {
        const rad = r * 74 + (reducedMotion ? 0 : Math.sin(t * 1.3 + r) * 3);
        const glitchGap = reducedMotion ? 0 : (Math.sin(t * 7 + r * 2) > 0.88 ? 0.55 : 0.08);
        ctx.beginPath();
        ctx.arc(cx, cy, rad, t * 0.1 * (r % 2 === 0 ? 1 : -1) + glitchGap, Math.PI * 2 - glitchGap);
        ctx.stroke();
      }

      // Drifting particle dispersion
      particles.forEach((p, idx) => {
        const a = p.angle + (reducedMotion ? 0 : t * p.speed);
        const rad = p.radius + (reducedMotion ? 0 : Math.sin(t * 0.8 + idx) * 14);
        const px = cx + Math.cos(a) * rad * 1.15;
        const py = cy + Math.sin(a) * rad * 0.72 + p.drift * 4;
        ctx.fillStyle = idx % 9 === 0 ? 'rgba(255, 77, 97, 0.55)' : 'rgba(237, 237, 237, 0.32)';
        ctx.fillRect(px, py, 1.8, 1.8);
      });
    };

    render();
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleMagneticMove = (e: ReactMouseEvent<HTMLButtonElement>) => {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width * 0.5)) * 0.18;
    const dy = (e.clientY - (rect.top + rect.height * 0.5)) * 0.25;
    el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  };

  const handleMagneticLeave = () => {
    if (btnRef.current) {
      btnRef.current.style.transform = 'translate3d(0px, 0px, 0)';
    }
  };

  return (
    <div className="not-found-page">
      <main id="main-content" tabIndex={-1} className="not-found-main" aria-label="404 Coordinates Unresolved">
        <canvas ref={canvasRef} className="not-found-canvas" aria-hidden="true" />

        <div className="not-found-telemetry">ERR_CODE: 0x404 // NULL_VECTOR_INTERSECT</div>

        <section className="not-found-center">
          <div className="not-found-code" data-text="404" aria-hidden="true">
            404
          </div>
          <h1 className="not-found-subhead">COORDINATES UNRESOLVED</h1>
          <p className="not-found-desc">
            The requested raycast failed to intersect with an active cluster or memory address. The
            requested entity may have been garbage collected or decommissioned.
          </p>

          <button
            ref={btnRef}
            type="button"
            className="arch-btn arch-btn--light not-found-cta"
            onMouseMove={handleMagneticMove}
            onMouseLeave={handleMagneticLeave}
            onClick={onReinitialize}
          >
            Re-initialize Orbit →
          </button>
        </section>
      </main>
      <footer className="not-found-footer">
        <span>© {new Date().getFullYear()} Shaderwright</span>
      </footer>
    </div>
  );
}
