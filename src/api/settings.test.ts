import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  DEFAULT_SITE_SETTINGS,
  DEV_SETTINGS_STORAGE_KEY,
  EVENT_SLUG_RE,
  SITE_SETTINGS_CACHE_TTL_MS,
  fetchSiteSettings,
  fetchSiteSettingsWithMeta,
  getCachedSiteSettings,
  invalidateSiteSettingsCache,
  normalizeSiteSettings,
  updateSiteSettings,
} from './settings';

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  invalidateSiteSettingsCache();
  window.localStorage.clear();
});

afterEach(() => {
  invalidateSiteSettingsCache();
  window.localStorage.clear();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

describe('constants & defaults', () => {
  test('exports expected TTL, storage key, default settings, and slug regex', () => {
    expect(SITE_SETTINGS_CACHE_TTL_MS).toBe(30_000);
    expect(DEV_SETTINGS_STORAGE_KEY).toBe('tokki_dev_site_settings_v1');
    expect(DEFAULT_SITE_SETTINGS).toEqual({
      active_event: null,
      event_surfaces: { notice: true, hero: false },
    });

    expect(EVENT_SLUG_RE.test('navidad')).toBe(true);
    expect(EVENT_SLUG_RE.test('san_valentin-2026')).toBe(true);
    expect(EVENT_SLUG_RE.test('a'.repeat(32))).toBe(true);

    expect(EVENT_SLUG_RE.test('')).toBe(false);
    expect(EVENT_SLUG_RE.test('a'.repeat(33))).toBe(false);
    expect(EVENT_SLUG_RE.test('Navidad')).toBe(false);
    expect(EVENT_SLUG_RE.test('nav idad')).toBe(false);
    expect(EVENT_SLUG_RE.test('../navidad')).toBe(false);
  });
});

describe('normalizeSiteSettings', () => {
  test('returns safe defaults for nullish, primitive, array, or empty inputs', () => {
    for (const input of [null, undefined, 42, 'navidad', true, [], {}]) {
      expect(normalizeSiteSettings(input)).toEqual({
        active_event: null,
        event_surfaces: { notice: true, hero: false },
      });
    }
  });

  test('preserves valid slugs and resets invalid active_event values to null', () => {
    expect(
      normalizeSiteSettings({ active_event: 'navidad_2026-v1' }).active_event,
    ).toBe('navidad_2026-v1');

    for (const invalid of [
      '',
      'Navidad',
      'nav idad',
      'navidad!',
      'a'.repeat(33),
      123,
      true,
      {},
      ['navidad'],
    ]) {
      expect(normalizeSiteSettings({ active_event: invalid }).active_event).toBeNull();
    }
  });

  test('coerces event_surfaces strictly as booleans with notice=true, hero=false defaults', () => {
    expect(
      normalizeSiteSettings({
        active_event: 'halloween',
        event_surfaces: { notice: false, hero: true },
      }),
    ).toEqual({
      active_event: 'halloween',
      event_surfaces: { notice: false, hero: true },
    });

    expect(
      normalizeSiteSettings({ event_surfaces: { hero: true } }),
    ).toEqual({
      active_event: null,
      event_surfaces: { notice: true, hero: true },
    });

    expect(
      normalizeSiteSettings({ event_surfaces: { notice: false } }),
    ).toEqual({
      active_event: null,
      event_surfaces: { notice: false, hero: false },
    });

    // Non-boolean values must fall back to defaults, never JS truthy coercion
    expect(
      normalizeSiteSettings({
        event_surfaces: { notice: 'false', hero: 'true' },
      }),
    ).toEqual({
      active_event: null,
      event_surfaces: { notice: true, hero: false },
    });

    expect(normalizeSiteSettings({ event_surfaces: null })).toEqual({
      active_event: null,
      event_surfaces: { notice: true, hero: false },
    });
  });

  test('returns fresh objects so mutations do not poison DEFAULT_SITE_SETTINGS', () => {
    const normalized = normalizeSiteSettings(null);
    normalized.active_event = 'mutated';
    normalized.event_surfaces.notice = false;
    normalized.event_surfaces.hero = true;

    expect(DEFAULT_SITE_SETTINGS).toEqual({
      active_event: null,
      event_surfaces: { notice: true, hero: false },
    });
  });
});

describe('fetchSiteSettings / fetchSiteSettingsWithMeta', () => {
  test('GETs /api/settings, normalizes payload, and returns source: api', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: {
          active_event: 'navidad',
          event_surfaces: { notice: true, hero: true },
        },
      }),
    );

    const result = await fetchSiteSettingsWithMeta();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/settings', expect.any(Object));
    expect(result).toEqual({
      settings: {
        active_event: 'navidad',
        event_surfaces: { notice: true, hero: true },
      },
      source: 'api',
    });
  });

  test('fetchSiteSettings returns just the normalized SiteSettings object', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: { active_event: 'san-valentin', event_surfaces: { hero: true } },
      }),
    );

    const settings = await fetchSiteSettings();
    expect(settings).toEqual({
      active_event: 'san-valentin',
      event_surfaces: { notice: true, hero: true },
    });
  });

  test('caches API responses for 30s TTL and refetches after expiry', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T00:00:00Z'));

    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { active_event: 'navidad', event_surfaces: { notice: true, hero: false } },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { active_event: 'ano_nuevo', event_surfaces: { notice: true, hero: true } },
        }),
      );

    const first = await fetchSiteSettingsWithMeta();
    expect(first.settings.active_event).toBe('navidad');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Still fresh at 29,999ms
    vi.advanceTimersByTime(SITE_SETTINGS_CACHE_TTL_MS - 1);
    const second = await fetchSiteSettingsWithMeta();
    expect(second.settings.active_event).toBe('navidad');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Expired at 30,000ms
    vi.advanceTimersByTime(1);
    const third = await fetchSiteSettingsWithMeta();
    expect(third.settings.active_event).toBe('ano_nuevo');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('deduplicates concurrent in-flight requests into a single GET', async () => {
    let resolveFetch!: (value: ReturnType<typeof jsonResponse>) => void;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    );

    const p1 = fetchSiteSettingsWithMeta();
    const p2 = fetchSiteSettingsWithMeta();
    const p3 = fetchSiteSettings();

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    resolveFetch(
      jsonResponse({
        success: true,
        data: { active_event: 'navidad', event_surfaces: { notice: true, hero: true } },
      }),
    );

    const [r1, r2, s3] = await Promise.all([p1, p2, p3]);
    expect(r1).toEqual(r2);
    expect(s3).toEqual(r1.settings);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test('respects { useCache: false } by bypassing warm cache and refreshing it', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { active_event: 'navidad', event_surfaces: { notice: true, hero: false } },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { active_event: 'verano', event_surfaces: { notice: false, hero: true } },
        }),
      );

    const first = await fetchSiteSettings();
    expect(first.active_event).toBe('navidad');

    const fresh = await fetchSiteSettings({ useCache: false });
    expect(fresh).toEqual({
      active_event: 'verano',
      event_surfaces: { notice: false, hero: true },
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Subsequent default call reads refreshed cache
    const cached = await fetchSiteSettings();
    expect(cached.active_event).toBe('verano');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('invalidateSiteSettingsCache clears cache so next read refetches', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ success: true, data: { active_event: 'navidad' } }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ success: true, data: { active_event: null } }),
      );

    expect((await fetchSiteSettings()).active_event).toBe('navidad');
    invalidateSiteSettingsCache();
    expect((await fetchSiteSettings()).active_event).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('getCachedSiteSettings returns null when cold, cloned settings within TTL, and null on expiry or invalidation', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T00:00:00Z'));

    expect(getCachedSiteSettings()).toBeNull();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: { active_event: 'christmas', event_surfaces: { notice: true, hero: true } },
      }),
    );

    await fetchSiteSettings();
    const cached = getCachedSiteSettings();
    expect(cached).toEqual({
      active_event: 'christmas',
      event_surfaces: { notice: true, hero: true },
    });

    // Mutating returned object does not poison internal cache
    cached!.active_event = 'mutated';
    expect(getCachedSiteSettings()?.active_event).toBe('christmas');

    // Still fresh just before TTL
    vi.advanceTimersByTime(SITE_SETTINGS_CACHE_TTL_MS - 1);
    expect(getCachedSiteSettings()?.active_event).toBe('christmas');

    // Expired at TTL
    vi.advanceTimersByTime(1);
    expect(getCachedSiteSettings()).toBeNull();

    // Repopulate and test explicit invalidation
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: { active_event: 'christmas', event_surfaces: { notice: true, hero: false } },
      }),
    );
    await fetchSiteSettings();
    expect(getCachedSiteSettings()?.active_event).toBe('christmas');
    invalidateSiteSettingsCache();
    expect(getCachedSiteSettings()).toBeNull();
  });

  test('consumes window.__TOKKI_SETTINGS_PROMISE__ bootstrap once without extra fetch and bypasses on useCache: false', async () => {
    window.__TOKKI_SETTINGS_PROMISE__ = Promise.resolve({
      success: true,
      data: { active_event: 'christmas', event_surfaces: { notice: true, hero: true } },
    });

    const boot = await fetchSiteSettingsWithMeta();
    expect(boot).toEqual({
      settings: {
        active_event: 'christmas',
        event_surfaces: { notice: true, hero: true },
      },
      source: 'api',
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(window.__TOKKI_SETTINGS_PROMISE__).toBeUndefined();

    // Subsequent cache bypass ignores any pending bootstrap promise and hits /api/settings directly
    invalidateSiteSettingsCache();
    window.__TOKKI_SETTINGS_PROMISE__ = Promise.resolve({
      success: true,
      data: { active_event: 'stale', event_surfaces: { notice: true, hero: true } },
    });
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: { active_event: null, event_surfaces: { notice: true, hero: false } },
      }),
    );

    const fresh = await fetchSiteSettingsWithMeta({ useCache: false });
    expect(fresh.settings.active_event).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ cache: 'no-store' });
    expect(window.__TOKKI_SETTINGS_PROMISE__).toBeUndefined();
  });

  test('resolves structured failed bootstrap without triggering a duplicate GET /api/settings', async () => {
    window.localStorage.setItem(
      DEV_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        active_event: 'christmas',
        event_surfaces: { notice: true, hero: true },
      }),
    );
    window.__TOKKI_SETTINGS_PROMISE__ = Promise.resolve({
      ok: false,
      status: 404,
      body: null,
    });

    const devFallbackResult = await fetchSiteSettingsWithMeta();
    expect(devFallbackResult).toEqual({
      settings: {
        active_event: 'christmas',
        event_surfaces: { notice: true, hero: true },
      },
      source: 'local-fallback',
    });
    expect(fetchMock).not.toHaveBeenCalled();

    invalidateSiteSettingsCache();
    window.__TOKKI_SETTINGS_PROMISE__ = Promise.resolve({
      ok: false,
      status: 500,
      body: null,
    });

    const serverErrorResult = await fetchSiteSettingsWithMeta();
    expect(serverErrorResult).toEqual({
      settings: DEFAULT_SITE_SETTINGS,
      source: 'default',
    });
    expect(fetchMock).not.toHaveBeenCalled();

    invalidateSiteSettingsCache();
    window.__TOKKI_SETTINGS_PROMISE__ = Promise.resolve({
      ok: true,
      status: 200,
      body: {
        success: true,
        data: { active_event: 'christmas', event_surfaces: { notice: false, hero: true } },
      },
    });

    const okResult = await fetchSiteSettingsWithMeta();
    expect(okResult).toEqual({
      settings: {
        active_event: 'christmas',
        event_surfaces: { notice: false, hero: true },
      },
      source: 'api',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('useCache: false passes cache: no-store and clears pending inFlightPromise and __TOKKI_SETTINGS_PROMISE__', async () => {
    let resolveStale!: (value: ReturnType<typeof jsonResponse>) => void;
    fetchMock
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveStale = resolve;
          }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { active_event: 'christmas', event_surfaces: { notice: true, hero: true } },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { active_event: 'christmas', event_surfaces: { notice: false, hero: true } },
        }),
      );

    // Start an in-flight cached request
    const stalePromise = fetchSiteSettingsWithMeta();
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    // Attach a stale boot promise too; { useCache: false } must clear both
    window.__TOKKI_SETTINGS_PROMISE__ = Promise.resolve({
      ok: true,
      status: 200,
      body: {
        success: true,
        data: { active_event: 'stale', event_surfaces: { notice: true, hero: false } },
      },
    });

    const freshPromise = fetchSiteSettingsWithMeta({ useCache: false });
    expect(window.__TOKKI_SETTINGS_PROMISE__).toBeUndefined();

    // A subsequent cached call started while the stale request is still pending must not attach to stalePromise
    const thirdPromise = fetchSiteSettingsWithMeta();

    const freshResult = await freshPromise;
    expect(freshResult).toEqual({
      settings: {
        active_event: 'christmas',
        event_surfaces: { notice: true, hero: true },
      },
      source: 'api',
    });
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ cache: 'no-store' });

    const thirdResult = await thirdPromise;
    expect(thirdResult.settings.event_surfaces.notice).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    // Resolving the stale request must not overwrite newer cache
    resolveStale(
      jsonResponse({
        success: true,
        data: { active_event: null, event_surfaces: { notice: true, hero: false } },
      }),
    );
    await stalePromise;
    expect(getCachedSiteSettings()).toEqual({
      active_event: 'christmas',
      event_surfaces: { notice: false, hero: true },
    });
  });

  test('falls back to /api/settings when window.__TOKKI_SETTINGS_PROMISE__ resolves null, invalid, or rejects', async () => {
    window.__TOKKI_SETTINGS_PROMISE__ = Promise.resolve(null);
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: { active_event: 'christmas', event_surfaces: { notice: false, hero: true } },
      }),
    );

    const afterNull = await fetchSiteSettings();
    expect(afterNull).toEqual({
      active_event: 'christmas',
      event_surfaces: { notice: false, hero: true },
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    invalidateSiteSettingsCache();
    window.__TOKKI_SETTINGS_PROMISE__ = Promise.reject(new Error('boot failure'));
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: { active_event: null, event_surfaces: { notice: true, hero: false } },
      }),
    );

    const afterReject = await fetchSiteSettings();
    expect(afterReject).toEqual({
      active_event: null,
      event_surfaces: { notice: true, hero: false },
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('updateSiteSettings (API success & auth)', () => {
  test('PATCHes /api/settings with Bearer token, normalizes data, and refreshes cache', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { active_event: null, event_surfaces: { notice: true, hero: false } },
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            success: true,
            message: 'Settings updated',
            data: { active_event: 'navidad', event_surfaces: { notice: true, hero: true } },
          },
          200,
        ),
      );

    // Seed cache with initial state
    const before = await fetchSiteSettings();
    expect(before.active_event).toBeNull();

    const getToken = vi.fn(async () => 'clerk-tech-jwt');
    const updated = await updateSiteSettings(
      { active_event: 'navidad', event_surfaces: { hero: true } },
      { getToken },
    );

    expect(getToken).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe('/api/settings');
    expect(init.method).toBe('PATCH');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.headers.Authorization).toBe('Bearer clerk-tech-jwt');
    expect(JSON.parse(init.body)).toEqual({
      active_event: 'navidad',
      event_surfaces: { hero: true },
    });

    expect(updated).toEqual({
      ok: true,
      data: { active_event: 'navidad', event_surfaces: { notice: true, hero: true } },
      source: 'api',
      status: 200,
      message: 'Settings updated',
    });

    // Cache was refreshed — next read sees updated value without stale data or extra GET
    const after = await fetchSiteSettingsWithMeta();
    expect(after).toEqual({
      settings: { active_event: 'navidad', event_surfaces: { notice: true, hero: true } },
      source: 'api',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('in-flight GET started before PATCH cannot overwrite fresh PATCH cache', async () => {
    let resolveStaleGet!: (value: ReturnType<typeof jsonResponse>) => void;
    fetchMock
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveStaleGet = resolve;
          }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { active_event: 'navidad', event_surfaces: { notice: false, hero: true } },
        }),
      );

    const staleGetPromise = fetchSiteSettings();
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const patchResult = await updateSiteSettings(
      { active_event: 'navidad', event_surfaces: { notice: false, hero: true } },
      { getToken: async () => 'tok' },
    );
    expect(patchResult.ok).toBe(true);

    // Now the older GET resolves with stale data
    resolveStaleGet(
      jsonResponse({
        success: true,
        data: { active_event: null, event_surfaces: { notice: true, hero: false } },
      }),
    );
    await staleGetPromise;

    // Cache must still hold the PATCH result, not the stale GET
    const current = await fetchSiteSettings();
    expect(current).toEqual({
      active_event: 'navidad',
      event_surfaces: { notice: false, hero: true },
    });
  });
});

describe('dev-only localStorage fallback (import.meta.env.DEV = true)', () => {
  test('GET 404 falls back to normalized localStorage with source: local-fallback', async () => {
    window.localStorage.setItem(
      DEV_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        active_event: 'navidad',
        event_surfaces: { notice: false, hero: true },
      }),
    );
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ success: false, message: 'Not Found' }, 404),
    );

    const result = await fetchSiteSettingsWithMeta();
    expect(result).toEqual({
      settings: {
        active_event: 'navidad',
        event_surfaces: { notice: false, hero: true },
      },
      source: 'local-fallback',
    });
  });

  test('GET network error falls back to localStorage (and defaults safely on empty/corrupt storage)', async () => {
    window.localStorage.setItem(DEV_SETTINGS_STORAGE_KEY, '{not-json');
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    const result = await fetchSiteSettingsWithMeta();
    expect(result).toEqual({
      settings: DEFAULT_SITE_SETTINGS,
      source: 'local-fallback',
    });
  });

  test('GET 500 does NOT use localStorage fallback; returns source: default', async () => {
    window.localStorage.setItem(
      DEV_SETTINGS_STORAGE_KEY,
      JSON.stringify({ active_event: 'navidad', event_surfaces: { notice: false, hero: true } }),
    );
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ success: false, message: 'Server error' }, 500),
    );

    const result = await fetchSiteSettingsWithMeta();
    expect(result).toEqual({
      settings: DEFAULT_SITE_SETTINGS,
      source: 'default',
    });
  });

  test('PATCH 404 in DEV merges normalized patch onto local settings, persists, and invalidates cache', async () => {
    // Seed warm API cache first so we verify invalidation
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { active_event: 'old_api', event_surfaces: { notice: true, hero: false } },
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ success: false, message: 'Not Found' }, 404))
      .mockResolvedValueOnce(jsonResponse({ success: false, message: 'Not Found' }, 404));

    await fetchSiteSettings();

    window.localStorage.setItem(
      DEV_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        active_event: 'navidad',
        event_surfaces: { notice: false, hero: false },
      }),
    );

    const res = await updateSiteSettings({ event_surfaces: { hero: true } });
    expect(res).toEqual({
      ok: true,
      data: {
        active_event: 'navidad',
        event_surfaces: { notice: false, hero: true },
      },
      source: 'local-fallback',
    });

    expect(JSON.parse(window.localStorage.getItem(DEV_SETTINGS_STORAGE_KEY) ?? 'null')).toEqual({
      active_event: 'navidad',
      event_surfaces: { notice: false, hero: true },
    });

    // Next fetch must not return stale 'old_api' cache; hits fetch -> 404 -> reads updated localStorage
    const after = await fetchSiteSettingsWithMeta();
    expect(after).toEqual({
      settings: {
        active_event: 'navidad',
        event_surfaces: { notice: false, hero: true },
      },
      source: 'local-fallback',
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  test('PATCH network error in DEV falls back to localStorage and normalizes invalid slugs to null', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('NetworkError'));

    const res = await updateSiteSettings({
      active_event: 'INVALID SLUG!',
      event_surfaces: { notice: false },
    });

    expect(res).toEqual({
      ok: true,
      data: {
        active_event: null,
        event_surfaces: { notice: false, hero: false },
      },
      source: 'local-fallback',
    });
    expect(JSON.parse(window.localStorage.getItem(DEV_SETTINGS_STORAGE_KEY) ?? 'null')).toEqual({
      active_event: null,
      event_surfaces: { notice: false, hero: false },
    });
  });

  test('PATCH 401/403/400/500 in DEV does NOT fake a local save and returns failed ApiResult', async () => {
    for (const [status, message] of [
      [401, 'Unauthorized'],
      [403, 'Forbidden: tech role required'],
      [400, 'Invalid active_event slug'],
      [500, 'Internal error'],
    ] as const) {
      fetchMock.mockResolvedValueOnce(jsonResponse({ success: false, message }, status));

      const res = await updateSiteSettings({ active_event: 'navidad' });
      expect(res).toEqual({ ok: false, message, status });
      expect(window.localStorage.getItem(DEV_SETTINGS_STORAGE_KEY)).toBeNull();
    }
  });
});

describe('production behavior (import.meta.env.DEV = false)', () => {
  beforeEach(() => {
    vi.stubEnv('DEV', false as unknown as string);
  });

  test('GET 404 or network error in production ignores localStorage and returns source: default', async () => {
    window.localStorage.setItem(
      DEV_SETTINGS_STORAGE_KEY,
      JSON.stringify({ active_event: 'navidad', event_surfaces: { notice: false, hero: true } }),
    );

    fetchMock.mockResolvedValueOnce(jsonResponse({ success: false, message: 'Not Found' }, 404));
    expect(await fetchSiteSettingsWithMeta()).toEqual({
      settings: DEFAULT_SITE_SETTINGS,
      source: 'default',
    });

    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(await fetchSiteSettingsWithMeta()).toEqual({
      settings: DEFAULT_SITE_SETTINGS,
      source: 'default',
    });
  });

  test('PATCH 404 in production NEVER writes localStorage and returns failed ApiResult as-is', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ success: false, message: 'Not Found' }, 404));

    const res = await updateSiteSettings(
      { active_event: 'navidad', event_surfaces: { hero: true } },
      { getToken: async () => 'prod-token' },
    );

    expect(res).toEqual({
      ok: false,
      message: 'Not Found',
      status: 404,
    });
    expect(window.localStorage.getItem(DEV_SETTINGS_STORAGE_KEY)).toBeNull();
  });

  test('PATCH network error in production NEVER writes localStorage and returns failed ApiResult as-is', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    const res = await updateSiteSettings({ active_event: 'navidad' });

    expect(res).toEqual({
      ok: false,
      message: 'No se pudo conectar con el servidor',
    });
    expect(window.localStorage.getItem(DEV_SETTINGS_STORAGE_KEY)).toBeNull();
  });
});
