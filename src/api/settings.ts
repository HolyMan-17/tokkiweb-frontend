// ─── Site Settings API client — mirrors the backend contract 1:1 ─────────────
// Endpoints:
//   GET    /settings   public — returns normalized storefront settings
//   PATCH  /settings   admin tech-only (Bearer) — partial update

import { api, type ApiResult } from './client';
import type { EventSurfaces, SiteSettings, SiteSettingsPatch } from '../types';

export const SITE_SETTINGS_CACHE_TTL_MS = 30_000;
export const EVENT_SLUG_RE = /^[a-z0-9_-]{1,32}$/;
export const DEV_SETTINGS_STORAGE_KEY = 'tokki_dev_site_settings_v1';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  active_event: null,
  event_surfaces: {
    notice: true,
    hero: false,
  },
};

export type SiteSettingsSource = 'api' | 'local-fallback' | 'default';

export interface SiteSettingsResult {
  settings: SiteSettings;
  source: SiteSettingsSource;
}

export interface FetchSiteSettingsOptions {
  useCache?: boolean;
}

type AdminAuth = { getToken?: () => Promise<string | null> };

declare global {
  interface Window {
    __TOKKI_SETTINGS_PROMISE__?: Promise<unknown>;
  }
}

let cachedResult: SiteSettingsResult | null = null;
let cachedAt = 0;
let inFlightPromise: Promise<SiteSettingsResult> | null = null;
let cacheVersion = 0;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cloneSiteSettings(settings: SiteSettings): SiteSettings {
  return {
    active_event: settings.active_event,
    event_surfaces: {
      notice: settings.event_surfaces.notice,
      hero: settings.event_surfaces.hero,
    },
  };
}

function cloneSiteSettingsResult(result: SiteSettingsResult): SiteSettingsResult {
  return {
    settings: cloneSiteSettings(result.settings),
    source: result.source,
  };
}

function normalizeActiveEvent(value: unknown): string | null {
  if (typeof value === 'string' && EVENT_SLUG_RE.test(value)) {
    return value;
  }
  return null;
}

/** Validates active_event against EVENT_SLUG_RE and safely coerces boolean
 *  event_surfaces flags onto DEFAULT_SITE_SETTINGS. */
export function normalizeSiteSettings(raw: unknown): SiteSettings {
  if (!isPlainRecord(raw)) {
    return cloneSiteSettings(DEFAULT_SITE_SETTINGS);
  }

  const rawSurfaces = isPlainRecord(raw.event_surfaces) ? raw.event_surfaces : null;

  return {
    active_event: normalizeActiveEvent(raw.active_event),
    event_surfaces: {
      notice:
        typeof rawSurfaces?.notice === 'boolean'
          ? rawSurfaces.notice
          : DEFAULT_SITE_SETTINGS.event_surfaces.notice,
      hero:
        typeof rawSurfaces?.hero === 'boolean'
          ? rawSurfaces.hero
          : DEFAULT_SITE_SETTINGS.event_surfaces.hero,
    },
  };
}

function mergeSiteSettingsPatch(
  current: SiteSettings,
  patch: SiteSettingsPatch,
): SiteSettings {
  const nextActiveEvent =
    patch.active_event !== undefined
      ? normalizeActiveEvent(patch.active_event)
      : current.active_event;

  const patchSurfaces = isPlainRecord(patch.event_surfaces)
    ? patch.event_surfaces
    : undefined;

  const nextSurfaces: EventSurfaces = {
    notice:
      typeof patchSurfaces?.notice === 'boolean'
        ? patchSurfaces.notice
        : current.event_surfaces.notice,
    hero:
      typeof patchSurfaces?.hero === 'boolean'
        ? patchSurfaces.hero
        : current.event_surfaces.hero,
  };

  return normalizeSiteSettings({
    active_event: nextActiveEvent,
    event_surfaces: nextSurfaces,
  });
}

function getLocalStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
    return null;
  } catch {
    return null;
  }
}

function readLocalDevSettings(): SiteSettings {
  const storage = getLocalStorage();
  if (!storage) return cloneSiteSettings(DEFAULT_SITE_SETTINGS);
  try {
    const raw = storage.getItem(DEV_SETTINGS_STORAGE_KEY);
    if (!raw) return cloneSiteSettings(DEFAULT_SITE_SETTINGS);
    return normalizeSiteSettings(JSON.parse(raw));
  } catch {
    return cloneSiteSettings(DEFAULT_SITE_SETTINGS);
  }
}

function writeLocalDevSettings(settings: SiteSettings): void {
  const storage = getLocalStorage();
  if (!storage) return;
  try {
    storage.setItem(DEV_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Quota exceeded or private browsing — ignore gracefully
  }
}

function isDevMode(): boolean {
  return import.meta.env.DEV === true;
}

function isFallbackEligibleStatus(status: number | undefined): boolean {
  return status === 404 || status === undefined;
}

function getCachedSettingsResult(now = Date.now()): SiteSettingsResult | null {
  if (!cachedResult) return null;
  if (now - cachedAt >= SITE_SETTINGS_CACHE_TTL_MS) {
    cachedResult = null;
    cachedAt = 0;
    return null;
  }
  return cloneSiteSettingsResult(cachedResult);
}

function setCachedSettingsResult(result: SiteSettingsResult, now = Date.now()): void {
  cachedResult = cloneSiteSettingsResult(result);
  cachedAt = now;
}

/** Returns a fresh copy of cached site settings if still within the 30s TTL, or null. */
export function getCachedSiteSettings(now = Date.now()): SiteSettings | null {
  return getCachedSettingsResult(now)?.settings ?? null;
}

/** Clears the in-memory settings cache and any active in-flight deduplication state. */
export function invalidateSiteSettingsCache(): void {
  cacheVersion += 1;
  cachedResult = null;
  cachedAt = 0;
  inFlightPromise = null;
  if (typeof window !== 'undefined') {
    delete window.__TOKKI_SETTINGS_PROMISE__;
  }
}

function resolveFailedSiteSettings(
  status: number | undefined,
): SiteSettingsResult {
  if (isDevMode() && isFallbackEligibleStatus(status)) {
    return {
      settings: readLocalDevSettings(),
      source: 'local-fallback',
    };
  }

  return {
    settings: cloneSiteSettings(DEFAULT_SITE_SETTINGS),
    source: 'default',
  };
}

function extractValidSettingsData(
  payload: unknown,
): Record<string, unknown> | null {
  if (
    isPlainRecord(payload) &&
    (payload.success === true || payload.success === 'true') &&
    isPlainRecord(payload.data)
  ) {
    return payload.data;
  }
  return null;
}

async function consumeBootstrappedSiteSettings(): Promise<SiteSettingsResult | null> {
  if (typeof window === 'undefined' || !window.__TOKKI_SETTINGS_PROMISE__) {
    return null;
  }
  const promise = window.__TOKKI_SETTINGS_PROMISE__;
  delete window.__TOKKI_SETTINGS_PROMISE__;

  if ((import.meta.env.VITE_API_URL ?? '/api').replace(/\/+$/, '') !== '/api') {
    return null;
  }

  try {
    const payload = await promise;
    if (isPlainRecord(payload) && typeof payload.ok === 'boolean') {
      if (payload.ok) {
        const data = extractValidSettingsData(payload.body);
        if (data) {
          return {
            settings: normalizeSiteSettings(data),
            source: 'api',
          };
        }
      }
      const status = typeof payload.status === 'number' ? payload.status : undefined;
      return resolveFailedSiteSettings(status);
    }

    const legacyData = extractValidSettingsData(payload);
    if (legacyData) {
      return {
        settings: normalizeSiteSettings(legacyData),
        source: 'api',
      };
    }
  } catch {
    // Ignore bootstrap errors and fall back to standard requestSiteSettings.
  }

  return null;
}

async function requestSiteSettings(useCache = true): Promise<SiteSettingsResult> {
  if (useCache) {
    const bootstrapped = await consumeBootstrappedSiteSettings();
    if (bootstrapped) return bootstrapped;
  }

  const res = await api<Partial<SiteSettings>>(
    '/settings',
    useCache ? undefined : { cache: 'no-store' },
  );
  if (res.ok) {
    return {
      settings: normalizeSiteSettings(res.data),
      source: 'api',
    };
  }

  return resolveFailedSiteSettings(res.status);
}

/** Fetches storefront site settings along with their resolution source.
 *  Deduplicates concurrent in-flight requests and caches API responses for 30s.
 *  Never throws on failure. */
export async function fetchSiteSettingsWithMeta(
  options?: FetchSiteSettingsOptions,
): Promise<SiteSettingsResult> {
  const useCache = options?.useCache ?? true;

  if (useCache) {
    const cached = getCachedSettingsResult();
    if (cached) return cached;
    if (inFlightPromise) {
      return inFlightPromise.then(cloneSiteSettingsResult);
    }
  } else {
    cacheVersion += 1;
    inFlightPromise = null;
    if (typeof window !== 'undefined') {
      delete window.__TOKKI_SETTINGS_PROMISE__;
    }
  }

  const requestVersion = cacheVersion;
  const promise = requestSiteSettings(useCache)
    .then((result) => {
      if (result.source === 'api' && requestVersion === cacheVersion) {
        setCachedSettingsResult(result);
      }
      return result;
    })
    .finally(() => {
      if (inFlightPromise === promise) {
        inFlightPromise = null;
      }
    });

  if (useCache) {
    inFlightPromise = promise;
  }

  return promise.then(cloneSiteSettingsResult);
}

/** Fetches storefront site settings (convenience wrapper over fetchSiteSettingsWithMeta).
 *  Never throws on failure. */
export async function fetchSiteSettings(
  options?: FetchSiteSettingsOptions,
): Promise<SiteSettings> {
  const { settings } = await fetchSiteSettingsWithMeta(options);
  return settings;
}

/** Partially updates storefront site settings (tech-only Bearer auth).
 *  In DEV mode only, falls back to localStorage when /api/settings returns 404 or
 *  is unreachable. In production, always returns the failed ApiResult as-is. */
export async function updateSiteSettings(
  patch: SiteSettingsPatch,
  auth?: AdminAuth,
): Promise<ApiResult<SiteSettings> & { source?: SiteSettingsSource }> {
  const res = await api<Partial<SiteSettings>>('/settings', {
    method: 'PATCH',
    body: JSON.stringify(patch),
    getToken: auth?.getToken,
  });

  if (res.ok) {
    invalidateSiteSettingsCache();
    const data = normalizeSiteSettings(res.data);
    setCachedSettingsResult({ settings: data, source: 'api' });
    return {
      ok: true,
      data: cloneSiteSettings(data),
      source: 'api',
      status: res.status,
      message: res.message,
    };
  }

  if (isDevMode() && isFallbackEligibleStatus(res.status)) {
    const current = readLocalDevSettings();
    const merged = mergeSiteSettingsPatch(current, patch);
    writeLocalDevSettings(merged);
    invalidateSiteSettingsCache();
    return {
      ok: true,
      data: cloneSiteSettings(merged),
      source: 'local-fallback',
    };
  }

  return res;
}
