import { useEffect, useRef, useState } from 'react';
import type { CaseItem } from '../../data/cases';

interface CaseMediaProps {
  item: CaseItem;
  plateUrl?: string;
  sandboxActive: boolean;
  sandboxUrl?: string;
}

export function CaseMedia({ item, plateUrl, sandboxActive, sandboxUrl }: CaseMediaProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
  const [imageLoaded, setImageLoaded] = useState<boolean>(false);
  const [imageError, setImageError] = useState<boolean>(false);
  const [posterError, setPosterError] = useState<boolean>(false);
  const [videoError, setVideoError] = useState<boolean>(false);
  const [userPaused, setUserPaused] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [embedState, setEmbedState] = useState<'loading' | 'ready' | 'error'>('loading');

  // Reset transient loading/error states when switching case or sandbox mode
  useEffect(() => {
    setImageLoaded(false);
    setImageError(false);
    setPosterError(false);
    setVideoError(false);
    setUserPaused(false);
    setIsPlaying(false);
    setEmbedState('loading');
  }, [item.id, sandboxActive]);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const activeEmbedUrl = sandboxActive && sandboxUrl
    ? sandboxUrl
    : item.media?.type === 'embed'
      ? item.media.url
      : undefined;

  // Detect X-Frame-Options / blocked iframe loads safely after a timeout
  useEffect(() => {
    if (!activeEmbedUrl || embedState !== 'loading') return;
    const timerId = window.setTimeout(() => {
      setEmbedState((prev) => (prev === 'loading' ? 'error' : prev));
    }, 6500);
    return () => window.clearTimeout(timerId);
  }, [activeEmbedUrl, embedState]);

  // Play video only when visible in viewport, tab active, and motion permitted
  useEffect(() => {
    if (activeEmbedUrl || item.media?.type !== 'video' || videoError) return;
    const videoEl = videoRef.current;
    const containerEl = containerRef.current;
    if (!videoEl || !containerEl) return;

    let inView = true;

    const evaluatePlayback = async () => {
      const canAutoplay =
        inView &&
        document.visibilityState === 'visible' &&
        !reducedMotion &&
        !userPaused;

      if (canAutoplay) {
        try {
          await videoEl.play();
          setIsPlaying(true);
        } catch {
          setIsPlaying(false);
        }
      } else {
        videoEl.pause();
        setIsPlaying(false);
      }
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              inView = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.2);
              void evaluatePlayback();
            },
            { threshold: [0, 0.2, 0.5] }
          )
        : null;

    observer?.observe(containerEl);

    const onVisibility = () => {
      void evaluatePlayback();
    };
    document.addEventListener('visibilitychange', onVisibility);

    void evaluatePlayback();

    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      videoEl.pause();
    };
  }, [activeEmbedUrl, item.media, reducedMotion, userPaused, videoError]);

  const handleTogglePlay = async () => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    if (!videoEl.paused) {
      setUserPaused(true);
      videoEl.pause();
      setIsPlaying(false);
      return;
    }
    setUserPaused(false);
    try {
      await videoEl.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  const media = item.media;

  return (
    <div className="case-media-bundle">
      <div
        ref={containerRef}
        className={`case-visual${sandboxActive ? ' is-sandbox' : ''}`}
      >
        {activeEmbedUrl ? (
          <>
            {embedState === 'loading' && (
              <div className="case-media-skeleton" aria-hidden="true">
                <span className="case-media-skeleton__label">Loading live sandbox…</span>
              </div>
            )}
            {embedState === 'error' ? (
              <div className="case-media-fallback" role="region" aria-label="Live embed fallback">
                <p>
                  Live preview could not be embedded directly (blocked by site headers or offline).
                </p>
                <a
                  href={activeEmbedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="arch-btn arch-btn--light"
                >
                  Open live site ↗
                </a>
              </div>
            ) : (
              <iframe
                src={activeEmbedUrl}
                title={
                  media?.type === 'embed'
                    ? media.title
                    : item.sandboxTitle ?? `${item.title} interactive sandbox`
                }
                loading="lazy"
                // Restrictive sandbox: allow scripts/same-origin module assets, block forms/popups/top-nav
                sandbox={
                  media?.type === 'embed'
                    ? (media.sandbox ?? 'allow-scripts allow-same-origin')
                    : 'allow-scripts allow-same-origin'
                }
                referrerPolicy="no-referrer"
                className="case-media-iframe"
                onLoad={() => setEmbedState('ready')}
                onError={() => setEmbedState('error')}
              />
            )}
            <a
              href={activeEmbedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="arch-btn case-media-open-link"
            >
              Open live site ↗
            </a>
          </>
        ) : media?.type === 'video' && !videoError ? (
          <>
            <video
              ref={videoRef}
              className="case-media-video"
              muted
              loop
              playsInline
              preload="metadata"
              poster={posterError || !media.poster ? plateUrl : media.poster}
              aria-label={media.alt}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onError={() => setVideoError(true)}
            >
              {media.sources.map((source) => (
                <source key={source.src} src={source.src} type={source.mime} />
              ))}
            </video>
            <button
              type="button"
              className="arch-btn case-media-play-btn"
              aria-label={isPlaying ? `Pause ${item.title} video` : `Play ${item.title} video`}
              aria-pressed={isPlaying}
              onClick={handleTogglePlay}
            >
              {isPlaying ? 'Pause ❚❚' : 'Play ▶'}
            </button>
            {reducedMotion && !isPlaying && (
              <span className="case-media-badge" aria-live="polite">
                REDUCED MOTION · POSTER VIEW
              </span>
            )}
          </>
        ) : media?.type === 'image' && !imageError ? (
          <>
            {!imageLoaded && <div className="case-media-skeleton" aria-hidden="true" />}
            <img
              src={media.src}
              srcSet={media.srcset}
              sizes={media.sizes ?? '(max-width: 900px) 92vw, 960px'}
              width={media.width}
              height={media.height}
              alt={media.alt}
              loading="lazy"
              decoding="async"
              className="case-media-img"
              onLoad={() => setImageLoaded(true)}
              onError={() => setImageError(true)}
            />
          </>
        ) : (
          <img
            src={plateUrl}
            alt={media ? media.alt : `${item.title} preview`}
            className="case-media-img"
            width={1280}
            height={800}
            decoding="async"
          />
        )}

        {media?.type === 'video' && !videoError && !posterError && media.poster && (
          <img
            src={media.poster}
            alt=""
            className="visually-hidden"
            onError={() => setPosterError(true)}
          />
        )}
      </div>

      {item.gallery && item.gallery.length > 0 && (
        <div className="case-gallery" aria-label={`${item.title} secondary gallery`}>
          {item.gallery.map((shot) => (
            <figure key={shot.src} className="case-gallery__item">
              <img
                src={shot.src}
                srcSet={shot.srcset}
                sizes={shot.sizes ?? '(max-width: 768px) 92vw, 460px'}
                width={shot.width}
                height={shot.height}
                alt={shot.alt}
                loading="lazy"
                decoding="async"
              />
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
