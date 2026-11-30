import { lazy } from 'react';
import tokkiHolidayLogo from '../assets/tokki_holiday.avif';
import type { SiteSettings } from '../types';
import type {
  EventSurfaceKey,
  ResolvedEventSurfaces,
  SeasonalEventDefinition,
} from './types';

export const SEASONAL_EVENTS: Readonly<Record<string, SeasonalEventDefinition>> = {
  christmas: {
    id: 'christmas',
    label: 'Navidad',
    badge: '❄️',
    description:
      'Aviso navideño, banner de bienvenida navideño y letreros',
    notice: {
      id: 'navidad',
      label: 'Navidad en Tokki Shop',
      variant: 'xmas',
      Component: lazy(() => import('../pages/catalog/ChristmasNotice')),
    },
    hero: {
      Component: lazy(() => import('../pages/catalog/ChristmasHeroSnowfall')),
      logo: tokkiHolidayLogo,
    },
  },
};

export const SEASONAL_EVENT_LIST: readonly SeasonalEventDefinition[] =
  Object.values(SEASONAL_EVENTS);

export function getSeasonalEvent(
  id: string | null | undefined,
): SeasonalEventDefinition | null {
  if (!id || !Object.prototype.hasOwnProperty.call(SEASONAL_EVENTS, id)) {
    return null;
  }
  return SEASONAL_EVENTS[id];
}

export function getAvailableSurfaces(
  event: SeasonalEventDefinition,
): EventSurfaceKey[] {
  const surfaces: EventSurfaceKey[] = [];
  if (event.notice) surfaces.push('notice');
  if (event.hero) surfaces.push('hero');
  return surfaces;
}

export function resolveActiveEventSurfaces(
  settings: SiteSettings,
): ResolvedEventSurfaces {
  const event = getSeasonalEvent(settings.active_event);
  return {
    event,
    showNotice: Boolean(event?.notice && settings.event_surfaces.notice),
    showHero: Boolean(event?.hero && settings.event_surfaces.hero),
  };
}
