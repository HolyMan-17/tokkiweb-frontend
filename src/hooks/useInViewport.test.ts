import { useRef } from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import useInViewport from './useInViewport';

describe('useInViewport', () => {
  const originalIntersectionObserver = globalThis.IntersectionObserver;

  afterEach(() => {
    Object.defineProperty(globalThis, 'IntersectionObserver', {
      configurable: true,
      writable: true,
      value: originalIntersectionObserver,
    });
  });

  it('devuelve true cuando IntersectionObserver no está definido', () => {
    Object.defineProperty(globalThis, 'IntersectionObserver', {
      configurable: true,
      writable: true,
      value: undefined,
    });

    const el = document.createElement('div');
    const { result } = renderHook(() => {
      const ref = useRef<HTMLDivElement>(el);
      return useInViewport(ref);
    });

    expect(result.current).toBe(true);
  });

  it('observa con rootMargin por defecto y actualiza true -> false -> true desconectando al desmontar', () => {
    let observerCallback: IntersectionObserverCallback | null = null;
    let capturedOptions: IntersectionObserverInit | undefined;
    const observe = vi.fn();
    const disconnect = vi.fn();

    class MockIntersectionObserver implements IntersectionObserver {
      readonly root = null;
      readonly rootMargin: string;
      readonly thresholds = [0];

      constructor(cb: IntersectionObserverCallback, init?: IntersectionObserverInit) {
        observerCallback = cb;
        capturedOptions = init;
        this.rootMargin = init?.rootMargin ?? '';
      }

      observe = observe;
      unobserve = vi.fn();
      disconnect = disconnect;
      takeRecords = vi.fn(() => []);
    }

    Object.defineProperty(globalThis, 'IntersectionObserver', {
      configurable: true,
      writable: true,
      value: MockIntersectionObserver,
    });

    const el = document.createElement('div');
    const { result, unmount } = renderHook(() => {
      const ref = useRef<HTMLDivElement>(el);
      return useInViewport(ref);
    });

    expect(result.current).toBe(true);
    expect(capturedOptions).toEqual({ rootMargin: '50px 0px' });
    expect(observe).toHaveBeenCalledTimes(1);
    expect(observe).toHaveBeenCalledWith(el);

    act(() => {
      observerCallback?.(
        [{ isIntersecting: false } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    });
    expect(result.current).toBe(false);

    // Uses the latest entry when multiple entries arrive in one batch
    act(() => {
      observerCallback?.(
        [
          { isIntersecting: false } as IntersectionObserverEntry,
          { isIntersecting: true } as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver,
      );
    });
    expect(result.current).toBe(true);

    unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it('acepta un rootMargin personalizado', () => {
    let capturedOptions: IntersectionObserverInit | undefined;

    class MockIntersectionObserver {
      constructor(_cb: IntersectionObserverCallback, init?: IntersectionObserverInit) {
        capturedOptions = init;
      }
      observe = vi.fn();
      disconnect = vi.fn();
    }

    Object.defineProperty(globalThis, 'IntersectionObserver', {
      configurable: true,
      writable: true,
      value: MockIntersectionObserver,
    });

    const el = document.createElement('div');
    renderHook(() => {
      const ref = useRef<HTMLDivElement>(el);
      return useInViewport(ref, { rootMargin: '120px 0px' });
    });

    expect(capturedOptions).toEqual({ rootMargin: '120px 0px' });
  });
});
