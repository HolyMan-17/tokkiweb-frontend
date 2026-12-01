import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { useInViewport } from '../../hooks/useInViewport';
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

function useDocumentHidden(): boolean {
  const [hidden, setHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false,
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibilityChange = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  return hidden;
}

function useTrackObservers({
  trackRef,
  slideCount,
  safeActive,
  programmaticScrollUntilRef,
  onScrollSlide,
}: {
  trackRef: RefObject<HTMLDivElement | null>;
  slideCount: number;
  safeActive: number;
  programmaticScrollUntilRef: RefObject<number>;
  onScrollSlide: (index: number) => void;
}) {
  const activeRef = useRef(safeActive);

  useEffect(() => {
    activeRef.current = safeActive;
  }, [safeActive]);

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
        onScrollSlide(normalizeSlideIndex(Math.round(track.scrollLeft / width), slideCount));
      });
    };

    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      track.removeEventListener('scroll', onScroll);
    };
  }, [trackRef, slideCount, programmaticScrollUntilRef, onScrollSlide]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || slideCount <= 1 || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver((entries) => {
      const idx = activeRef.current;
      if (idx <= 0) return;
      const width = entries[entries.length - 1]?.contentRect?.width || track.clientWidth;
      if (width <= 0) return;
      programmaticScrollUntilRef.current = prefersReducedMotion()
        ? 0
        : Date.now() + PROGRAMMATIC_SCROLL_MS;
      track.scrollLeft = idx * width;
    });

    observer.observe(track);
    return () => observer.disconnect();
  }, [trackRef, slideCount, programmaticScrollUntilRef]);
}

function CarouselArrowButton({
  direction,
  onClick,
}: {
  direction: 'prev' | 'next';
  onClick: () => void;
}) {
  const isPrev = direction === 'prev';
  return (
    <button
      type="button"
      className={`notice-carousel-arrow notice-carousel-arrow--${direction}`}
      aria-label={isPrev ? 'Aviso anterior' : 'Siguiente aviso'}
      onClick={onClick}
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
        <polyline points={isPrev ? '15 18 9 12 15 6' : '9 18 15 12 9 6'} />
      </svg>
    </button>
  );
}

export function NoticeCarousel({ slides }: { slides: readonly NoticeSlide[] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const programmaticScrollUntilRef = useRef(0);
  const [active, setActive] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const [touchPaused, setTouchPaused] = useState(false);
  const [interactionTick, setInteractionTick] = useState(0);

  const isInViewport = useInViewport(sectionRef);
  const docHidden = useDocumentHidden();

  const slideCount = slides.length;
  const slidesKey = slides.map((slide) => slide.id).join('|');
  const [prevSlidesKey, setPrevSlidesKey] = useState(slidesKey);
  if (prevSlidesKey !== slidesKey) {
    setPrevSlidesKey(slidesKey);
    setActive(0);
    setFocusPaused(false);
    setTouchPaused(false);
  }
  const lastLayoutSlidesKeyRef = useRef(slidesKey);

  useLayoutEffect(() => {
    if (lastLayoutSlidesKeyRef.current === slidesKey) return;
    lastLayoutSlidesKeyRef.current = slidesKey;
    const track = trackRef.current;
    if (!track) return;
    programmaticScrollUntilRef.current = prefersReducedMotion()
      ? 0
      : Date.now() + PROGRAMMATIC_SCROLL_MS;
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
      const reducedMotion = prefersReducedMotion();
      programmaticScrollUntilRef.current = reducedMotion
        ? 0
        : Date.now() + PROGRAMMATIC_SCROLL_MS;
      track.scrollTo?.({
        left: idx * track.clientWidth,
        behavior: reducedMotion ? 'auto' : 'smooth',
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

  useTrackObservers({
    trackRef,
    slideCount,
    safeActive,
    programmaticScrollUntilRef,
    onScrollSlide: setActive,
  });

  useEffect(() => {
    if (
      slideCount <= 1 ||
      !isInViewport ||
      paused ||
      docHidden ||
      prefersReducedMotion()
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      goTo(safeActive + 1);
    }, AUTOPLAY_INTERVAL_MS);

    return () => window.clearTimeout(timer);
  }, [slideCount, isInViewport, paused, docHidden, safeActive, interactionTick, goTo]);

  if (slideCount === 0) return null;

  return (
    <section
      ref={sectionRef}
      className="notice-carousel"
      aria-roledescription={slideCount > 1 ? 'carrusel' : undefined}
      aria-label="Avisos de Tokki Shop"
      data-offscreen={isInViewport ? undefined : 'true'}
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
      onTouchStart={() => {
        programmaticScrollUntilRef.current = 0;
        setTouchPaused(true);
      }}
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
          <CarouselArrowButton
            direction="prev"
            onClick={() => handleManualGoTo(safeActive - 1)}
          />
        )}

        <div className="notice-carousel-track" ref={trackRef}>
          {slides.map((slide, index) => (
            <div
              key={slide.id}
              className="notice-carousel-slide"
              data-active={index === safeActive ? 'true' : 'false'}
              role={slideCount > 1 ? 'group' : undefined}
              aria-roledescription={slideCount > 1 ? 'aviso' : undefined}
              aria-label={
                slideCount > 1 ? `${index + 1} de ${slideCount}: ${slide.label}` : undefined
              }
            >
              {slide.content}
            </div>
          ))}
        </div>

        {slideCount > 1 && (
          <CarouselArrowButton
            direction="next"
            onClick={() => handleManualGoTo(safeActive + 1)}
          />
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
