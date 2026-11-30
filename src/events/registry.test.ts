import { lazy } from 'react';
import { describe, expect, test } from 'vitest';
import {
  SEASONAL_EVENTS,
  SEASONAL_EVENT_LIST,
  getAvailableSurfaces,
  getSeasonalEvent,
  resolveActiveEventSurfaces,
} from './registry';
import type { SeasonalEventDefinition } from './types';

describe('SEASONAL_EVENTS registry', () => {
  test('registers christmas with notice and hero surfaces (including holiday logo)', () => {
    const christmas = SEASONAL_EVENTS.christmas;
    expect(christmas).toBeDefined();
    expect(christmas.id).toBe('christmas');
    expect(christmas.label).toBe('Navidad');
    expect(christmas.badge).toBe('❄️');
    expect(christmas.description.trim().length).toBeGreaterThan(0);
    expect(christmas.notice).toMatchObject({
      id: 'navidad',
      label: 'Navidad en Tokki Shop',
      variant: 'xmas',
    });
    expect(christmas.notice?.Component).toBeDefined();
    expect(christmas.hero?.Component).toBeDefined();
    expect(christmas.hero?.logo).toMatch(/tokki_holiday/);
    expect(SEASONAL_EVENT_LIST).toContain(christmas);
  });
});

describe('getSeasonalEvent', () => {
  test('returns registered event definition for known slug', () => {
    expect(getSeasonalEvent('christmas')).toBe(SEASONAL_EVENTS.christmas);
  });

  test('returns null for nullish, empty, unknown, or invalid slugs', () => {
    for (const slug of [null, undefined, '', 'valentines', 'invalid!']) {
      expect(getSeasonalEvent(slug)).toBeNull();
    }
  });

  test('ignores Object.prototype property names to prevent prototype lookup bugs', () => {
    for (const protoKey of ['toString', 'constructor', 'valueOf', 'hasOwnProperty']) {
      expect(getSeasonalEvent(protoKey)).toBeNull();
    }
  });
});

describe('getAvailableSurfaces', () => {
  const DummyLazy = lazy(async () => ({ default: () => null }));

  test('returns ["notice", "hero"] for christmas', () => {
    expect(getAvailableSurfaces(SEASONAL_EVENTS.christmas)).toEqual(['notice', 'hero']);
  });

  test('returns surface keys matching whichever surfaces are defined', () => {
    const both: SeasonalEventDefinition = {
      id: 'both',
      label: 'Both',
      badge: '✨',
      description: 'Has both',
      notice: { id: 'both-notice', label: 'Both', Component: DummyLazy },
      hero: { Component: DummyLazy },
    };
    const heroOnly: SeasonalEventDefinition = {
      id: 'hero-only',
      label: 'Hero',
      badge: '🎉',
      description: 'Hero only',
      hero: { Component: DummyLazy },
    };
    const none: SeasonalEventDefinition = {
      id: 'none',
      label: 'None',
      badge: '⬜',
      description: 'No surfaces',
    };

    expect(getAvailableSurfaces(both)).toEqual(['notice', 'hero']);
    expect(getAvailableSurfaces(heroOnly)).toEqual(['hero']);
    expect(getAvailableSurfaces(none)).toEqual([]);
  });
});

describe('resolveActiveEventSurfaces', () => {
  test('returns null event and both surfaces false when active_event is null', () => {
    expect(
      resolveActiveEventSurfaces({
        active_event: null,
        event_surfaces: { notice: true, hero: true },
      }),
    ).toEqual({
      event: null,
      showNotice: false,
      showHero: false,
    });
  });

  test('resolves christmas with notice enabled and disabled', () => {
    expect(
      resolveActiveEventSurfaces({
        active_event: 'christmas',
        event_surfaces: { notice: true, hero: false },
      }),
    ).toEqual({
      event: SEASONAL_EVENTS.christmas,
      showNotice: true,
      showHero: false,
    });

    expect(
      resolveActiveEventSurfaces({
        active_event: 'christmas',
        event_surfaces: { notice: false, hero: false },
      }),
    ).toEqual({
      event: SEASONAL_EVENTS.christmas,
      showNotice: false,
      showHero: false,
    });
  });

  test('enables showHero for christmas when settings.event_surfaces.hero is true', () => {
    expect(
      resolveActiveEventSurfaces({
        active_event: 'christmas',
        event_surfaces: { notice: true, hero: true },
      }),
    ).toEqual({
      event: SEASONAL_EVENTS.christmas,
      showNotice: true,
      showHero: true,
    });
  });

  test('returns null event and false flags for unknown, invalid, or prototype slugs', () => {
    for (const slug of ['valentines', 'invalid!', 'toString', 'constructor']) {
      expect(
        resolveActiveEventSurfaces({
          active_event: slug,
          event_surfaces: { notice: true, hero: true },
        }),
      ).toEqual({
        event: null,
        showNotice: false,
        showHero: false,
      });
    }
  });
});
