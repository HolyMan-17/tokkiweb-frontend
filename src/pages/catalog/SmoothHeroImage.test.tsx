import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import SmoothHeroImage from './SmoothHeroImage';

describe('SmoothHeroImage', () => {
  it('starts with data-loaded="false" and transitions to "true" on load', () => {
    const onLoad = vi.fn();
    render(
      <SmoothHeroImage
        src="/assets/hero-a.avif"
        alt="Tokki Shop"
        className="hero-logo"
        onLoad={onLoad}
      />,
    );

    const img = screen.getByRole('img', { name: 'Tokki Shop' });
    expect(img).toHaveAttribute('data-loaded', 'false');

    fireEvent.load(img);
    expect(img).toHaveAttribute('data-loaded', 'true');
    expect(onLoad).toHaveBeenCalledTimes(1);
  });

  it('transitions to data-loaded="true" on error so broken images do not stay hidden', () => {
    const onError = vi.fn();
    render(
      <SmoothHeroImage
        src="/assets/missing.avif"
        alt="Decoración"
        onError={onError}
      />,
    );

    const img = screen.getByRole('img', { name: 'Decoración' });
    expect(img).toHaveAttribute('data-loaded', 'false');

    fireEvent.error(img);
    expect(img).toHaveAttribute('data-loaded', 'true');
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('marks cached images as data-loaded="true" immediately via ref callback', () => {
    const origComplete = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'complete');
    const origNaturalWidth = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      'naturalWidth',
    );

    Object.defineProperty(HTMLImageElement.prototype, 'complete', {
      configurable: true,
      get: () => true,
    });
    Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', {
      configurable: true,
      get: () => 420,
    });

    try {
      render(<SmoothHeroImage src="/assets/cached.avif" alt="Cached logo" />);
      const img = screen.getByRole('img', { name: 'Cached logo' });
      expect(img).toHaveAttribute('data-loaded', 'true');
    } finally {
      if (origComplete) Object.defineProperty(HTMLImageElement.prototype, 'complete', origComplete);
      else delete (HTMLImageElement.prototype as unknown as { complete?: unknown }).complete;

      if (origNaturalWidth)
        Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', origNaturalWidth);
      else
        delete (HTMLImageElement.prototype as unknown as { naturalWidth?: unknown }).naturalWidth;
    }
  });

  it('resets data-loaded to "false" when src changes until the new image loads', () => {
    const { rerender } = render(
      <SmoothHeroImage src="/assets/first.avif" alt="Logo" />,
    );

    const img = screen.getByRole('img', { name: 'Logo' });
    fireEvent.load(img);
    expect(img).toHaveAttribute('data-loaded', 'true');

    rerender(<SmoothHeroImage src="/assets/second.avif" alt="Logo" />);
    expect(img).toHaveAttribute('data-loaded', 'false');

    fireEvent.load(img);
    expect(img).toHaveAttribute('data-loaded', 'true');
  });

  it('marks cached broken images (complete: true, naturalWidth: 0) as data-loaded="true" immediately and invokes onReady', () => {
    const origComplete = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'complete');
    const origNaturalWidth = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      'naturalWidth',
    );

    Object.defineProperty(HTMLImageElement.prototype, 'complete', {
      configurable: true,
      get: () => true,
    });
    Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', {
      configurable: true,
      get: () => 0,
    });

    const onReady = vi.fn();
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      render(<SmoothHeroImage src="/assets/cached-broken.avif" alt="Broken cached" onReady={onReady} />);
      const img = screen.getByRole('img', { name: 'Broken cached' });
      expect(img).toHaveAttribute('data-loaded', 'true');
      expect(onReady).toHaveBeenCalledTimes(1);
      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
      if (origComplete) Object.defineProperty(HTMLImageElement.prototype, 'complete', origComplete);
      else delete (HTMLImageElement.prototype as unknown as { complete?: unknown }).complete;

      if (origNaturalWidth)
        Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', origNaturalWidth);
      else
        delete (HTMLImageElement.prototype as unknown as { naturalWidth?: unknown }).naturalWidth;
    }
  });

  it('keeps data-loaded="false" when src changes synchronously while currentSrc still matches the old image URL', () => {
    const origComplete = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'complete');
    const origNaturalWidth = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      'naturalWidth',
    );
    const origCurrentSrc = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      'currentSrc',
    );

    let mockCurrentSrc = new URL('/assets/first.avif', window.location.href).href;

    Object.defineProperty(HTMLImageElement.prototype, 'complete', {
      configurable: true,
      get: () => true,
    });
    Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', {
      configurable: true,
      get: () => 420,
    });
    Object.defineProperty(HTMLImageElement.prototype, 'currentSrc', {
      configurable: true,
      get: () => mockCurrentSrc,
    });

    const onReady = vi.fn();

    try {
      const { rerender } = render(
        <SmoothHeroImage src="/assets/first.avif" alt="Hero logo" onReady={onReady} />,
      );
      const img = screen.getByRole('img', { name: 'Hero logo' });
      expect(img).toHaveAttribute('data-loaded', 'true');
      expect(onReady).toHaveBeenCalledTimes(1);

      // Simulate synchronous src swap while the DOM node still reports the previous currentSrc
      rerender(<SmoothHeroImage src="/assets/second.avif" alt="Hero logo" onReady={onReady} />);
      expect(img).toHaveAttribute('data-loaded', 'false');
      expect(onReady).toHaveBeenCalledTimes(1);

      mockCurrentSrc = new URL('/assets/second.avif', window.location.href).href;
      fireEvent.load(img);
      expect(img).toHaveAttribute('data-loaded', 'true');
      expect(onReady).toHaveBeenCalledTimes(2);
    } finally {
      if (origComplete) Object.defineProperty(HTMLImageElement.prototype, 'complete', origComplete);
      else delete (HTMLImageElement.prototype as unknown as { complete?: unknown }).complete;

      if (origNaturalWidth)
        Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', origNaturalWidth);
      else
        delete (HTMLImageElement.prototype as unknown as { naturalWidth?: unknown }).naturalWidth;

      if (origCurrentSrc)
        Object.defineProperty(HTMLImageElement.prototype, 'currentSrc', origCurrentSrc);
      else
        delete (HTMLImageElement.prototype as unknown as { currentSrc?: unknown }).currentSrc;
    }
  });
});
