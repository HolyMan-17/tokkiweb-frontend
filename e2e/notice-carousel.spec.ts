import { test, expect, type Page } from '@playwright/test';
import { CORE_AUDIT_VIEWPORTS } from './viewports';

const MOCK_PRODUCTS = [
  {
    product_id: 1,
    product_name: 'Gloss Mariposa',
    product_price: '5.00',
    qty_available: 10,
    in_stock: true,
    category: 'Maquillaje',
    product_description: 'Brillo labial kawaii.',
    product_image_url: null,
  },
  {
    product_id: 2,
    product_name: 'Cuaderno Conejito',
    product_price: '4.50',
    qty_available: 8,
    in_stock: true,
    category: 'Papeleria',
    product_description: 'Libreta kawaii.',
    product_image_url: null,
  },
];

interface MockSiteSettings {
  active_event: string | null;
  event_surfaces: { notice: boolean; hero: boolean };
}

interface MockSettingsHandle {
  patchBodies: Array<Record<string, unknown>>;
  getCurrent: () => MockSiteSettings;
}

const DEFAULT_SETTINGS: MockSiteSettings = {
  active_event: null,
  event_surfaces: { notice: true, hero: false },
};

const CHRISTMAS_SETTINGS: MockSiteSettings = {
  active_event: 'christmas',
  event_surfaces: { notice: true, hero: false },
};

const DEFAULT_OFF_VIEWPORTS = CORE_AUDIT_VIEWPORTS.filter(
  (v) => v.name === 'mobile-360' || v.name === 'desktop-1680',
);

function mockCatalogApi(page: Page) {
  return page.route('**/api/products', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: MOCK_PRODUCTS }),
    });
  });
}

async function mockSettingsApi(
  page: Page,
  initialSettings: MockSiteSettings = DEFAULT_SETTINGS,
): Promise<MockSettingsHandle> {
  let currentSettings: MockSiteSettings = {
    active_event: initialSettings.active_event,
    event_surfaces: { ...initialSettings.event_surfaces },
  };
  const patchBodies: Array<Record<string, unknown>> = [];

  await page.route('**/api/settings', async (route) => {
    const req = route.request();
    if (req.method() === 'PATCH') {
      const body = req.postDataJSON() as Record<string, unknown>;
      patchBodies.push(body);

      const nextActiveEvent =
        'active_event' in body
          ? (body.active_event as string | null)
          : currentSettings.active_event;
      const incomingSurfaces =
        body.event_surfaces && typeof body.event_surfaces === 'object'
          ? (body.event_surfaces as Partial<MockSiteSettings['event_surfaces']>)
          : undefined;

      currentSettings = {
        active_event: nextActiveEvent,
        event_surfaces: {
          notice:
            typeof incomingSurfaces?.notice === 'boolean'
              ? incomingSurfaces.notice
              : currentSettings.event_surfaces.notice,
          hero:
            typeof incomingSurfaces?.hero === 'boolean'
              ? incomingSurfaces.hero
              : currentSettings.event_surfaces.hero,
        },
      };

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'Cache-Control': 'no-store' },
        body: JSON.stringify({ success: true, data: currentSettings }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'Cache-Control': 'public, max-age=15' },
      body: JSON.stringify({ success: true, data: currentSettings }),
    });
  });

  return {
    patchBodies,
    getCurrent: () => currentSettings,
  };
}

test.describe('CatalogPage Notice Carousel', () => {
  for (const vp of CORE_AUDIT_VIEWPORTS) {
    test(`renders Christmas and shipping notices without overflow or overlap on ${vp.name}`, async ({
      page,
    }, testInfo) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await mockCatalogApi(page);
      await mockSettingsApi(page, CHRISTMAS_SETTINGS);
      await page.goto('/');

      const region = page.getByRole('region', { name: 'Avisos de Tokki Shop' });
      await expect(region).toBeVisible();

      const xmasNote = region.getByRole('note', { name: /Navidad/i });
      const shippingNote = region.getByRole('note', { name: /Envíos nacionales/i });
      const jumpNav = page.getByRole('navigation', { name: 'Ir a una categoría' });

      const xmasBadge = xmasNote.locator('.xmas-notice-badge');
      const xmasCinnamoroll = xmasNote.locator('.xmas-notice-cinnamoroll');
      const xmasTag = xmasNote.locator('.xmas-notice-tag');
      const xmasBrand = xmasNote.locator('.xmas-notice-brand');
      const xmasSub = xmasNote.locator('.xmas-notice-sub');
      const xmasChip = xmasNote.locator('.xmas-notice-chip');
      await expect(xmasNote).toBeVisible();
      await expect(xmasBadge).toBeVisible();
      await expect(xmasTag).toBeVisible();
      await expect(xmasBrand).toHaveCSS('color', 'rgb(91, 155, 240)');
      await expect(xmasSub).toHaveCSS('color', 'rgb(17, 17, 17)');
      await expect(xmasChip).toHaveText('un regalo especial');
      await expect(xmasChip).toHaveCSS('color', 'rgb(47, 111, 208)');
      await expect(jumpNav).toBeVisible();

      // Verify all GIFs inside Christmas notice are loaded, visible, and properly sized on every viewport
      await expect
        .poll(
          () =>
            xmasNote.evaluate((el) => {
              const imgs = Array.from(el.querySelectorAll('img'));
              return imgs.map((img) => {
                const style = window.getComputedStyle(img);
                const rect = img.getBoundingClientRect();
                return {
                  cls: img.className,
                  complete: img.complete,
                  naturalWidth: img.naturalWidth,
                  visible:
                    style.display !== 'none' &&
                    style.visibility !== 'hidden' &&
                    Number(style.opacity) > 0,
                  width: rect.width,
                  height: rect.height,
                };
              });
            }),
          { timeout: 5000 },
        )
        .toEqual(
          expect.arrayContaining([
            expect.objectContaining({ cls: 'xmas-notice-cinnamoroll', complete: true, visible: true }),
            expect.objectContaining({ cls: 'xmas-notice-cane', complete: true, visible: true }),
            expect.objectContaining({ cls: 'xmas-notice-snowman', complete: true, visible: true }),
            expect.objectContaining({
              cls: expect.stringContaining('xmas-notice-flake-icon--small'),
              complete: true,
              visible: true,
            }),
          ]),
        );

      const xmasImgStats = await xmasNote.evaluate((el) =>
        Array.from(el.querySelectorAll('img')).map((img) => {
          const rect = img.getBoundingClientRect();
          return {
            cls: img.className,
            complete: img.complete,
            naturalWidth: img.naturalWidth,
            width: rect.width,
            height: rect.height,
          };
        }),
      );

      for (const stat of xmasImgStats) {
        expect(stat.complete, `${stat.cls} complete`).toBe(true);
        expect(stat.naturalWidth, `${stat.cls} naturalWidth`).toBeGreaterThan(0);
      }
      const cinnamorollStat = xmasImgStats.find((s) => s.cls === 'xmas-notice-cinnamoroll')!;
      const caneStat = xmasImgStats.find((s) => s.cls === 'xmas-notice-cane')!;
      const snowmanStat = xmasImgStats.find((s) => s.cls === 'xmas-notice-snowman')!;
      const smallFlakeStat = xmasImgStats.find((s) =>
        s.cls.includes('xmas-notice-flake-icon--small'),
      )!;
      expect(cinnamorollStat.width).toBeGreaterThanOrEqual(60);
      expect(caneStat.width).toBeGreaterThanOrEqual(22);
      expect(snowmanStat.width).toBeGreaterThanOrEqual(vp.width >= 768 ? 105 : 90);
      expect(smallFlakeStat.width).toBeGreaterThanOrEqual(24);

      // Enlarged badge holds Cinnamoroll completely inside its circle (no overflow)
      const badgeBox = await xmasBadge.boundingBox();
      const cinnamorollBox = await xmasCinnamoroll.boundingBox();
      expect(badgeBox).not.toBeNull();
      expect(cinnamorollBox).not.toBeNull();
      expect(badgeBox!.width).toBeGreaterThanOrEqual(vp.width >= 768 ? 96 : 86);
      expect(cinnamorollBox!.x).toBeGreaterThanOrEqual(badgeBox!.x - 1);
      expect(cinnamorollBox!.y).toBeGreaterThanOrEqual(badgeBox!.y - 1);
      expect(cinnamorollBox!.x + cinnamorollBox!.width).toBeLessThanOrEqual(
        badgeBox!.x + badgeBox!.width + 1,
      );
      expect(cinnamorollBox!.y + cinnamorollBox!.height).toBeLessThanOrEqual(
        badgeBox!.y + badgeBox!.height + 1,
      );

      // No document-level horizontal overflow
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

      // Christmas notice fits horizontally inside viewport, tag stays inside banner, and carousel sits above jump bar
      const xmasBox = await xmasNote.boundingBox();
      const tagBox = await xmasTag.boundingBox();
      const regionBox = await region.boundingBox();
      const jumpBox = await jumpNav.boundingBox();
      expect(xmasBox).not.toBeNull();
      expect(tagBox).not.toBeNull();
      expect(regionBox).not.toBeNull();
      expect(jumpBox).not.toBeNull();

      expect(xmasBox!.x).toBeGreaterThanOrEqual(-1);
      expect(xmasBox!.x + xmasBox!.width).toBeLessThanOrEqual(vp.width + 1);
      expect(tagBox!.x).toBeGreaterThanOrEqual(xmasBox!.x - 1);
      expect(tagBox!.x + tagBox!.width).toBeLessThanOrEqual(xmasBox!.x + xmasBox!.width + 1);
      expect(regionBox!.y + regionBox!.height).toBeLessThanOrEqual(jumpBox!.y + 2);

      // Desktop/tablet arrows sit outside the notice copy without overlapping text
      if (vp.width >= 768) {
        const prevBtn = region.getByRole('button', { name: 'Aviso anterior' });
        const nextBtn = region.getByRole('button', { name: 'Siguiente aviso' });
        await expect(prevBtn).toBeVisible();
        await expect(nextBtn).toBeVisible();

        const prevBox = await prevBtn.boundingBox();
        const nextBox = await nextBtn.boundingBox();
        const contentBox = await xmasNote.locator('.xmas-notice-content').boundingBox();
        expect(prevBox).not.toBeNull();
        expect(nextBox).not.toBeNull();
        expect(contentBox).not.toBeNull();

        expect(prevBox!.x + prevBox!.width).toBeLessThanOrEqual(contentBox!.x + 1);
        expect(nextBox!.x).toBeGreaterThanOrEqual(contentBox!.x + contentBox!.width - 1);
      }

      // Screenshot of Christmas slide
      const xmasShot = testInfo.outputPath(`notice-carousel-xmas-${vp.name}.png`);
      await region.screenshot({ path: xmasShot });
      await testInfo.attach(`notice-xmas-${vp.name}`, { path: xmasShot, contentType: 'image/png' });

      // Click second dot to slide to shipping notice
      const shippingDot = region.getByRole('button', { name: 'Ver aviso: Envíos nacionales' });
      await shippingDot.click();
      await expect(shippingDot).toHaveAttribute('aria-current', 'true');

      await expect
        .poll(async () => {
          const box = await shippingNote.boundingBox();
          return box ? { x: box.x, right: box.x + box.width } : null;
        }, { timeout: 5000 })
        .toMatchObject({
          x: expect.any(Number),
          right: expect.any(Number),
        });

      await expect
        .poll(async () => {
          const box = await shippingNote.boundingBox();
          if (!box) return false;
          return box.x >= -1 && box.x + box.width <= vp.width + 1;
        }, { timeout: 5000 })
        .toBe(true);

      // Screenshot of Shipping slide
      const shippingShot = testInfo.outputPath(`notice-carousel-shipping-${vp.name}.png`);
      await region.screenshot({ path: shippingShot });
      await testInfo.attach(`notice-shipping-${vp.name}`, { path: shippingShot, contentType: 'image/png' });
    });
  }

  test('periodically auto-scrolls every 7s in real browser even after clicking a dot', async ({
    page,
  }) => {
    const desktop = CORE_AUDIT_VIEWPORTS.find((v) => v.name === 'desktop-1680')!;
    await page.setViewportSize({ width: desktop.width, height: desktop.height });
    await mockCatalogApi(page);
    await mockSettingsApi(page, CHRISTMAS_SETTINGS);
    await page.goto('/');

    const region = page.getByRole('region', { name: 'Avisos de Tokki Shop' });
    await expect(region).toBeVisible();

    const xmasDot = region.getByRole('button', { name: 'Ver aviso: Navidad en Tokki Shop' });
    const shippingDot = region.getByRole('button', { name: 'Ver aviso: Envíos nacionales' });
    const track = region.locator('.notice-carousel-track');
    await expect(xmasDot).toBeVisible();
    await expect(shippingDot).toBeVisible();

    await page.mouse.move(0, 0);
    await shippingDot.click();
    await page.mouse.move(0, 0);

    await expect(shippingDot).toHaveAttribute('aria-current', 'true');

    await expect(xmasDot).toHaveAttribute('aria-current', 'true', { timeout: 10000 });
    await expect
      .poll(() => track.evaluate((el) => el.scrollLeft), { timeout: 3000 })
      .toBeLessThan(50);
  });

  for (const vp of DEFAULT_OFF_VIEWPORTS) {
    test(`renders only Envíos nacionales without dots or arrows when active_event is null on ${vp.name}`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await mockCatalogApi(page);
      await mockSettingsApi(page, DEFAULT_SETTINGS);

      const settingsResponse = page.waitForResponse(
        (res) => res.url().includes('/api/settings') && res.request().method() === 'GET',
      );
      await page.goto('/');
      await settingsResponse;
      await expect(page.getByRole('heading', { name: 'Todos' })).toBeVisible();

      const region = page.getByRole('region', { name: 'Avisos de Tokki Shop' });
      await expect(region).toBeVisible();
      await expect(region.getByRole('note', { name: /Envíos nacionales/i })).toBeVisible();
      await expect(region.getByRole('note', { name: /Navidad/i })).toHaveCount(0);
      await expect(region.locator('button.notice-carousel-dot')).toHaveCount(0);
      await expect(region.locator('button.notice-carousel-arrow')).toHaveCount(0);
    });
  }

  test('toggles seasonal event from /tokki-admin/dev and reflects live on storefront', async ({
    page,
  }, testInfo) => {
    const desktop = CORE_AUDIT_VIEWPORTS.find((v) => v.name === 'desktop-1680')!;
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: desktop.width, height: desktop.height });
    await mockCatalogApi(page);
    const settingsMock = await mockSettingsApi(page, DEFAULT_SETTINGS);

    await page.goto('/tokki-admin/dev');

    const standardBtn = page.getByRole('button', { name: /Estándar/i });
    const christmasBtn = page.getByRole('button', { name: /Navidad/i });

    await expect(standardBtn).toBeVisible();
    await expect(christmasBtn).toBeVisible();
    await expect(standardBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(christmasBtn).toHaveAttribute('aria-pressed', 'false');

    const activatePatch = page.waitForResponse(
      (res) => res.url().includes('/api/settings') && res.request().method() === 'PATCH',
    );
    await christmasBtn.click();
    await activatePatch;

    expect(settingsMock.patchBodies).toEqual([
      {
        active_event: 'christmas',
        event_surfaces: { notice: true, hero: false },
      },
    ]);
    await expect(christmasBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(standardBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('status')).toContainText(/Navidad/i);

    const devtoolsShot = testInfo.outputPath('devtools-seasonal-events.png');
    await page.screenshot({ path: devtoolsShot, fullPage: true });
    await testInfo.attach('devtools-seasonal-events', {
      path: devtoolsShot,
      contentType: 'image/png',
    });

    await page.getByRole('link', { name: /Ver tienda/i }).click();
    await expect(page).toHaveURL(/\/$/);
    const region = page.getByRole('region', { name: 'Avisos de Tokki Shop' });
    await expect(region.getByRole('note', { name: /Navidad/i })).toBeVisible();
    await expect(region.getByRole('note', { name: /Envíos nacionales/i })).toBeVisible();

    await page.goto('/tokki-admin/dev');
    await expect(christmasBtn).toHaveAttribute('aria-pressed', 'true');

    const deactivatePatch = page.waitForResponse(
      (res) => res.url().includes('/api/settings') && res.request().method() === 'PATCH',
    );
    await standardBtn.click();
    await deactivatePatch;

    expect(settingsMock.patchBodies[1]).toEqual({ active_event: null });
    await expect(standardBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(christmasBtn).toHaveAttribute('aria-pressed', 'false');
  });
});
