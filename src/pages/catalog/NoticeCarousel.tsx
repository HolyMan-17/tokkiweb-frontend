import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import './NoticeCarousel.css';

export interface NoticeSlide {
  id: string;
  label: string;
  variant?: string;
  content: React.ReactNode;
}

const AUTOPLAY_INTERVAL_MS = 7000;
const PROGRAMMATIC_SCROLL_MS = 700;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function normalizeSlideIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return ((index % count) + count) % count;
}

function isKeyboardFocusTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  try {
    return target.matches(':focus-visible');
  } catch {
    return false;
  }
}

export function NoticeCarousel({ slides }: { slides: readonly NoticeSlide[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const programmaticScrollUntilRef = useRef(0);
  const [active, setActive] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const [touchPaused, setTouchPaused] = useState(false);
  const [interactionTick, setInteractionTick] = useState(0);

  const slideCount = slides.length;
  const slidesKey = slides.map((slide) => slide.id).join('|');
  const [prevSlidesKey, setPrevSlidesKey] = useState(slidesKey);
  if (prevSlidesKey !== slidesKey) {
    setPrevSlidesKey(slidesKey);
    setActive(0);
  }
  const lastLayoutSlidesKeyRef = useRef(slidesKey);

  useLayoutEffect(() => {
    if (lastLayoutSlidesKeyRef.current === slidesKey) return;
    lastLayoutSlidesKeyRef.current = slidesKey;
    const track = trackRef.current;
    if (!track) return;
    programmaticScrollUntilRef.current = Date.now() + PROGRAMMATIC_SCROLL_MS;
    track.scrollLeft = 0;
    track.scrollTo?.({ left: 0, behavior: 'auto' });
  }, [slidesKey]);

  const safeActive = slideCount > 0 ? Math.min(active, slideCount - 1) : 0;
  const paused = hoverPaused || focusPaused || touchPaused;

  const goTo = useCallback(
    (rawIndex: number) => {
      if (slideCount === 0) return;
      const idx = normalizeSlideIndex(rawIndex, slideCount);
      setActive(idx);
      const track = trackRef.current;
      if (!track) return;
      programmaticScrollUntilRef.current = Date.now() + PROGRAMMATIC_SCROLL_MS;
      track.scrollTo?.({
        left: idx * track.clientWidth,
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    },
    [slideCount],
  );

  const handleManualGoTo = useCallback(
    (rawIndex: number) => {
      goTo(rawIndex);
      setInteractionTick((n) => n + 1);
    },
    [goTo],
  );

  useEffect(() => {
    const track = trackRef.current;
    if (!track || slideCount <= 1) return;

    let rafId = 0;
    const onScroll = () => {
      if (Date.now() < programmaticScrollUntilRef.current) return;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (Date.now() < programmaticScrollUntilRef.current) return;
        const width = track.clientWidth;
        if (width <= 0) return;
        const nextIdx = normalizeSlideIndex(Math.round(track.scrollLeft / width), slideCount);
        setActive(nextIdx);
      });
    };

    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      track.removeEventListener('scroll', onScroll);
    };
  }, [slideCount]);

  useEffect(() => {
    if (slideCount <= 1 || paused || prefersReducedMotion()) return;

    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      goTo(safeActive + 1);
    }, AUTOPLAY_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [slideCount, paused, safeActive, interactionTick, goTo]);

  if (slideCount === 0) return null;

  return (
    <section
      className="notice-carousel"
      aria-roledescription="carrusel"
      aria-label="Avisos de Tokki Shop"
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') setHoverPaused(true);
      }}
      onPointerLeave={() => setHoverPaused(false)}
      onFocusCapture={(e) => {
        if (isKeyboardFocusTarget(e.target)) setFocusPaused(true);
      }}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFocusPaused(false);
        }
      }}
      onTouchStart={() => setTouchPaused(true)}
      onTouchEnd={() => {
        setTouchPaused(false);
        setInteractionTick((n) => n + 1);
      }}
      onTouchCancel={() => {
        setTouchPaused(false);
        setInteractionTick((n) => n + 1);
      }}
    >
      <div className="notice-carousel-viewport">
        {slideCount > 1 && (
          <button
            type="button"
            className="notice-carousel-arrow notice-carousel-arrow--prev"
            aria-label="Aviso anterior"
            onClick={() => handleManualGoTo(safeActive - 1)}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
        )}

        <div className="notice-carousel-track" ref={trackRef}>
          {slides.map((slide, index) => (
            <div
              key={slide.id}
              className="notice-carousel-slide"
              role="group"
              aria-roledescription="aviso"
              aria-label={`${index + 1} de ${slideCount}: ${slide.label}`}
            >
              {slide.content}
            </div>
          ))}
        </div>

        {slideCount > 1 && (
          <button
            type="button"
            className="notice-carousel-arrow notice-carousel-arrow--next"
            aria-label="Siguiente aviso"
            onClick={() => handleManualGoTo(safeActive + 1)}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        )}
      </div>

      {slideCount > 1 && (
        <div className="notice-carousel-dots">
          {slides.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              className={`notice-carousel-dot${slide.variant ? ` notice-carousel-dot--${slide.variant}` : ''}`}
              aria-label={`Ver aviso: ${slide.label}`}
              aria-current={index === safeActive ? 'true' : undefined}
              onClick={() => handleManualGoTo(index)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default NoticeCarousel;
