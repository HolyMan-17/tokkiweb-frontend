import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import NoticeCarousel, { type NoticeSlide } from './NoticeCarousel';

const TWO_SLIDES: NoticeSlide[] = [
  {
    id: 'navidad',
    label: 'Navidad en Tokki Shop',
    variant: 'xmas',
    content: <div role="note">Aviso Navidad</div>,
  },
  {
    id: 'envios',
    label: 'Envíos nacionales',
    content: <div role="note">Aviso Envíos</div>,
  },
];

describe('NoticeCarousel', () => {
  const originalScrollTo = HTMLElement.prototype.scrollTo;
  const originalMatchMedia = window.matchMedia;
  const originalIntersectionObserver = globalThis.IntersectionObserver;
  const originalResizeObserver = globalThis.ResizeObserver;
  let scrollToSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    scrollToSpy = vi.fn();
    HTMLElement.prototype.scrollTo = scrollToSpy as unknown as typeof HTMLElement.prototype.scrollTo;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  afterEach(() => {
    vi.useRealTimers();
    HTMLElement.prototype.scrollTo = originalScrollTo;
    window.matchMedia = originalMatchMedia;
    Object.defineProperty(globalThis, 'IntersectionObserver', {
      configurable: true,
      writable: true,
      value: originalIntersectionObserver,
    });
    Object.defineProperty(globalThis, 'ResizeObserver', {
      configurable: true,
      writable: true,
      value: originalResizeObserver,
    });
  });

  it('renderiza puntos de paginación con el primero activo y desplaza al hacer clic', () => {
    render(<NoticeCarousel slides={TWO_SLIDES} />);

    const dot1 = screen.getByRole('button', { name: 'Ver aviso: Navidad en Tokki Shop' });
    const dot2 = screen.getByRole('button', { name: 'Ver aviso: Envíos nacionales' });

    expect(dot1).toHaveAttribute('aria-current', 'true');
    expect(dot2).not.toHaveAttribute('aria-current');

    const track = document.querySelector('.notice-carousel-track') as HTMLElement;
    Object.defineProperty(track, 'clientWidth', { configurable: true, value: 800 });

    fireEvent.click(dot2);

    expect(dot2).toHaveAttribute('aria-current', 'true');
    expect(dot1).not.toHaveAttribute('aria-current');
    expect(scrollToSpy).toHaveBeenCalledWith({ left: 800, behavior: 'smooth' });
  });

  it('envuelve al principio con Siguiente aviso y al final con Aviso anterior', () => {
    render(<NoticeCarousel slides={TWO_SLIDES} />);

    const prevBtn = screen.getByRole('button', { name: 'Aviso anterior' });
    const nextBtn = screen.getByRole('button', { name: 'Siguiente aviso' });
    const dot1 = screen.getByRole('button', { name: 'Ver aviso: Navidad en Tokki Shop' });
    const dot2 = screen.getByRole('button', { name: 'Ver aviso: Envíos nacionales' });

    fireEvent.click(nextBtn);
    expect(dot2).toHaveAttribute('aria-current', 'true');

    fireEvent.click(nextBtn);
    expect(dot1).toHaveAttribute('aria-current', 'true');

    fireEvent.click(prevBtn);
    expect(dot2).toHaveAttribute('aria-current', 'true');
  });

  it('no renderiza flechas ni puntos cuando solo hay un aviso', () => {
    render(<NoticeCarousel slides={[TWO_SLIDES[0]]} />);

    expect(screen.queryByRole('button', { name: 'Aviso anterior' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Siguiente aviso' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Ver aviso:/i })).toBeNull();
    expect(screen.getByRole('note')).toHaveTextContent('Aviso Navidad');
  });

  it('avanza automáticamente cada 7s y se pausa al pasar el cursor encima', () => {
    vi.useFakeTimers();
    render(<NoticeCarousel slides={TWO_SLIDES} />);

    const region = screen.getByRole('region', { name: 'Avisos de Tokki Shop' });
    const dot1 = screen.getByRole('button', { name: 'Ver aviso: Navidad en Tokki Shop' });
    const dot2 = screen.getByRole('button', { name: 'Ver aviso: Envíos nacionales' });

    expect(dot1).toHaveAttribute('aria-current', 'true');

    act(() => {
      vi.advanceTimersByTime(7000);
    });
    expect(dot2).toHaveAttribute('aria-current', 'true');

    fireEvent.pointerEnter(region);
    act(() => {
      vi.advanceTimersByTime(7000);
    });
    expect(dot2).toHaveAttribute('aria-current', 'true');

    fireEvent.pointerLeave(region);
    act(() => {
      vi.advanceTimersByTime(7000);
    });
    expect(dot1).toHaveAttribute('aria-current', 'true');
  });

  it('mantiene el avance automático cada 7s tras hacer clic o enfocar un botón sin :focus-visible', () => {
    vi.useFakeTimers();
    render(<NoticeCarousel slides={TWO_SLIDES} />);

    const dot1 = screen.getByRole('button', { name: 'Ver aviso: Navidad en Tokki Shop' });
    const dot2 = screen.getByRole('button', { name: 'Ver aviso: Envíos nacionales' });

    fireEvent.focus(dot2);
    fireEvent.click(dot2);
    expect(dot2).toHaveAttribute('aria-current', 'true');

    act(() => {
      vi.advanceTimersByTime(7000);
    });
    expect(dot1).toHaveAttribute('aria-current', 'true');
  });

  it('pausa durante un gesto táctil y reanuda el auto-avance cada 7s al soltar', () => {
    vi.useFakeTimers();
    render(<NoticeCarousel slides={TWO_SLIDES} />);

    const region = screen.getByRole('region', { name: 'Avisos de Tokki Shop' });
    const dot1 = screen.getByRole('button', { name: 'Ver aviso: Navidad en Tokki Shop' });
    const dot2 = screen.getByRole('button', { name: 'Ver aviso: Envíos nacionales' });

    fireEvent.touchStart(region);
    act(() => {
      vi.advanceTimersByTime(7000);
    });
    expect(dot1).toHaveAttribute('aria-current', 'true');

    fireEvent.touchEnd(region);
    act(() => {
      vi.advanceTimersByTime(7000);
    });
    expect(dot2).toHaveAttribute('aria-current', 'true');
  });

  it('aplica la clase modificadora notice-carousel-dot--<variant> para cualquier variante', () => {
    const customSlides: NoticeSlide[] = [
      {
        id: 'san-valentin',
        label: 'San Valentín',
        variant: 'valentines',
        content: <div role="note">Aviso San Valentín</div>,
      },
      {
        id: 'envios',
        label: 'Envíos nacionales',
        content: <div role="note">Aviso Envíos</div>,
      },
    ];

    render(<NoticeCarousel slides={customSlides} />);

    const customDot = screen.getByRole('button', { name: 'Ver aviso: San Valentín' });
    const plainDot = screen.getByRole('button', { name: 'Ver aviso: Envíos nacionales' });

    expect(customDot).toHaveClass('notice-carousel-dot', 'notice-carousel-dot--valentines');
    expect(plainDot.className).toBe('notice-carousel-dot');
  });

  it('reinicia scrollLeft a 0 y activa el slide 0 cuando se antepone un aviso dinámico', () => {
    const { rerender } = render(<NoticeCarousel slides={[TWO_SLIDES[1]]} />);

    const track = document.querySelector('.notice-carousel-track') as HTMLElement;
    // Simulate Chromium scroll-snap anchoring shifting scrollLeft when a slide is prepended
    track.scrollLeft = 800;

    rerender(<NoticeCarousel slides={TWO_SLIDES} />);

    expect(track.scrollLeft).toBe(0);
    expect(scrollToSpy).toHaveBeenCalledWith({ left: 0, behavior: 'auto' });
    const dot1 = screen.getByRole('button', { name: 'Ver aviso: Navidad en Tokki Shop' });
    const dot2 = screen.getByRole('button', { name: 'Ver aviso: Envíos nacionales' });
    expect(dot1).toHaveAttribute('aria-current', 'true');
    expect(dot2).not.toHaveAttribute('aria-current');
  });

  it('omite atributos ARIA de carrusel en aviso único y los aplica con múltiples avisos', () => {
    const { rerender } = render(<NoticeCarousel slides={[TWO_SLIDES[0]]} />);

    const region = screen.getByRole('region', { name: 'Avisos de Tokki Shop' });
    expect(region).not.toHaveAttribute('aria-roledescription');

    const singleSlide = document.querySelector('.notice-carousel-slide') as HTMLElement;
    expect(singleSlide).not.toHaveAttribute('role');
    expect(singleSlide).not.toHaveAttribute('aria-roledescription');
    expect(singleSlide).not.toHaveAttribute('aria-label');
    expect(singleSlide).toHaveAttribute('data-active', 'true');

    rerender(<NoticeCarousel slides={TWO_SLIDES} />);

    expect(region).toHaveAttribute('aria-roledescription', 'carrusel');
    const slides = document.querySelectorAll('.notice-carousel-slide');
    expect(slides).toHaveLength(2);
    expect(slides[0]).toHaveAttribute('role', 'group');
    expect(slides[0]).toHaveAttribute('aria-roledescription', 'aviso');
    expect(slides[0]).toHaveAttribute('aria-label', '1 de 2: Navidad en Tokki Shop');
    expect(slides[0]).toHaveAttribute('data-active', 'true');
    expect(slides[1]).toHaveAttribute('role', 'group');
    expect(slides[1]).toHaveAttribute('aria-roledescription', 'aviso');
    expect(slides[1]).toHaveAttribute('aria-label', '2 de 2: Envíos nacionales');
    expect(slides[1]).toHaveAttribute('data-active', 'false');
  });

  it('actualiza data-active en cada slide al cambiar manualmente o por auto-avance', () => {
    vi.useFakeTimers();
    render(<NoticeCarousel slides={TWO_SLIDES} />);

    const slides = document.querySelectorAll('.notice-carousel-slide');
    expect(slides[0]).toHaveAttribute('data-active', 'true');
    expect(slides[1]).toHaveAttribute('data-active', 'false');

    fireEvent.click(screen.getByRole('button', { name: 'Ver aviso: Envíos nacionales' }));
    expect(slides[0]).toHaveAttribute('data-active', 'false');
    expect(slides[1]).toHaveAttribute('data-active', 'true');

    act(() => {
      vi.advanceTimersByTime(7000);
    });
    expect(slides[0]).toHaveAttribute('data-active', 'true');
    expect(slides[1]).toHaveAttribute('data-active', 'false');
  });

  it('reinicia focusPaused en transiciones 2 -> 1 -> 2 para no bloquear el auto-avance al desmontar un control enfocado', () => {
    vi.useFakeTimers();
    const { rerender } = render(<NoticeCarousel slides={TWO_SLIDES} />);

    const nextBtn = screen.getByRole('button', { name: 'Siguiente aviso' });
    const origMatches = nextBtn.matches.bind(nextBtn);
    nextBtn.matches = (selector: string) =>
      selector === ':focus-visible' ? true : origMatches(selector);

    fireEvent.focus(nextBtn);
    act(() => {
      vi.advanceTimersByTime(7000);
    });
    // Still paused on slide 0 while keyboard focus is active
    expect(
      screen.getByRole('button', { name: 'Ver aviso: Navidad en Tokki Shop' }),
    ).toHaveAttribute('aria-current', 'true');

    // Unmount focused button without blur (2 -> 1 -> 2)
    rerender(<NoticeCarousel slides={[TWO_SLIDES[0]]} />);
    rerender(<NoticeCarousel slides={TWO_SLIDES} />);

    act(() => {
      vi.advanceTimersByTime(7000);
    });
    expect(
      screen.getByRole('button', { name: 'Ver aviso: Envíos nacionales' }),
    ).toHaveAttribute('aria-current', 'true');
  });

  it('pausa el auto-avance y marca data-offscreen="true" cuando sale del viewport y reanuda al volver', () => {
    vi.useFakeTimers();
    let ioCallback: IntersectionObserverCallback | null = null;

    class MockIntersectionObserver {
      constructor(cb: IntersectionObserverCallback) {
        ioCallback = cb;
      }
      observe = vi.fn();
      disconnect = vi.fn();
    }

    Object.defineProperty(globalThis, 'IntersectionObserver', {
      configurable: true,
      writable: true,
      value: MockIntersectionObserver,
    });

    render(<NoticeCarousel slides={TWO_SLIDES} />);
    const region = screen.getByRole('region', { name: 'Avisos de Tokki Shop' });

    expect(region).not.toHaveAttribute('data-offscreen');

    act(() => {
      ioCallback?.(
        [{ isIntersecting: false } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });
    expect(region).toHaveAttribute('data-offscreen', 'true');

    act(() => {
      vi.advanceTimersByTime(7000);
    });
    expect(
      screen.getByRole('button', { name: 'Ver aviso: Navidad en Tokki Shop' }),
    ).toHaveAttribute('aria-current', 'true');

    act(() => {
      ioCallback?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });
    expect(region).not.toHaveAttribute('data-offscreen');

    act(() => {
      vi.advanceTimersByTime(7000);
    });
    expect(
      screen.getByRole('button', { name: 'Ver aviso: Envíos nacionales' }),
    ).toHaveAttribute('aria-current', 'true');
  });

  it('realinea scrollLeft al redimensionar cuando el slide activo es mayor que 0', () => {
    let roCallback: ResizeObserverCallback | null = null;

    class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        roCallback = cb;
      }
      observe = vi.fn();
      disconnect = vi.fn();
    }

    Object.defineProperty(globalThis, 'ResizeObserver', {
      configurable: true,
      writable: true,
      value: MockResizeObserver,
    });

    render(<NoticeCarousel slides={TWO_SLIDES} />);
    const track = document.querySelector('.notice-carousel-track') as HTMLElement;
    Object.defineProperty(track, 'clientWidth', { configurable: true, value: 800 });

    fireEvent.click(screen.getByRole('button', { name: 'Ver aviso: Envíos nacionales' }));

    Object.defineProperty(track, 'clientWidth', { configurable: true, value: 640 });
    act(() => {
      roCallback?.(
        [{ contentRect: { width: 640 } } as unknown as ResizeObserverEntry],
        {} as ResizeObserver,
      );
    });

    expect(track.scrollLeft).toBe(640);
  });
});
