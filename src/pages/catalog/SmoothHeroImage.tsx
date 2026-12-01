import { useCallback, useRef, useState, type ImgHTMLAttributes } from 'react';

export interface SmoothHeroImageProps extends ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  onReady?: () => void;
}

function isMatchingImageSrc(currentSrc: string, src: string): boolean {
  if (!currentSrc || currentSrc === src) return true;
  try {
    if (typeof window !== 'undefined') {
      return new URL(src, window.location.href).href === currentSrc;
    }
  } catch {
    // Fall back to suffix check when window.location.href cannot serve as a URL base.
  }
  const suffix = src.startsWith('/') ? src : `/${src}`;
  return currentSrc.endsWith(suffix);
}

/**
 * Renders a hero or notice image with a `data-loaded` attribute driven by
 * browser load completion so CSS entrance animations wait cleanly for pixels
 * without `useEffect` state sync.
 */
export function SmoothHeroImage({
  src,
  onLoad,
  onError,
  onReady,
  alt = '',
  ...imgProps
}: SmoothHeroImageProps) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const lastNotifiedSrcRef = useRef<string | null>(null);
  const isLoaded = loadedSrc === src;

  const markReady = useCallback(
    (readySrc: string) => {
      setLoadedSrc((prev) => (prev === readySrc ? prev : readySrc));
      if (lastNotifiedSrcRef.current !== readySrc) {
        lastNotifiedSrcRef.current = readySrc;
        onReady?.();
      }
    },
    [onReady],
  );

  const handleRef = useCallback(
    (node: HTMLImageElement | null) => {
      if (node && src && node.complete && isMatchingImageSrc(node.currentSrc, src)) {
        markReady(src);
      }
    },
    [src, markReady],
  );

  return (
    <img
      {...imgProps}
      ref={handleRef}
      src={src}
      alt={alt}
      data-loaded={isLoaded ? 'true' : 'false'}
      onLoad={(event) => {
        markReady(src);
        onLoad?.(event);
      }}
      onError={(event) => {
        markReady(src);
        onError?.(event);
      }}
    />
  );
}

export default SmoothHeroImage;
