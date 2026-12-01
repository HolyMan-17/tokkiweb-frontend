import { useEffect, useState, type RefObject } from 'react';

/**
 * Tracks whether `ref.current` intersects the viewport using `IntersectionObserver`.
 * Defaults to `true` and remains `true` when `IntersectionObserver` is unavailable.
 */
export function useInViewport<T extends Element = HTMLElement>(
  ref: RefObject<T | null>,
  options?: { rootMargin?: string },
): boolean {
  const rootMargin = options?.rootMargin ?? '50px 0px';
  const [inViewport, setInViewport] = useState(true);

  useEffect(() => {
    const target = ref.current;
    if (!target || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const isIntersecting = entries[entries.length - 1]?.isIntersecting;
        if (typeof isIntersecting === 'boolean') {
          setInViewport(isIntersecting);
        }
      },
      { rootMargin },
    );

    observer.observe(target);
    return () => {
      observer.disconnect();
    };
  }, [ref, rootMargin]);

  return inViewport;
}

export default useInViewport;
