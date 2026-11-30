import type { ComponentType, LazyExoticComponent } from 'react';
import type { EventSurfaces } from '../types';

export type EventSurfaceKey = keyof EventSurfaces;

export interface SeasonalNoticeSurface {
  id: string;
  label: string;
  variant?: string;
  Component: LazyExoticComponent<ComponentType>;
}

export interface SeasonalHeroSurface {
  Component: LazyExoticComponent<ComponentType>;
  logo?: string;
}

export interface SeasonalEventDefinition {
  id: string;
  label: string;
  badge: string;
  description: string;
  notice?: SeasonalNoticeSurface;
  hero?: SeasonalHeroSurface;
}

export interface ResolvedEventSurfaces {
  event: SeasonalEventDefinition | null;
  showNotice: boolean;
  showHero: boolean;
}
