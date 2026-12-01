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

const CHRISTMAS_HERO_SETTINGS: MockSiteSettings = {
  active_event: 'christmas',
  event_surfaces: { notice: true, hero: true },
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

      const heroLogo = page.locator('img.hero-logo');
      await expect(heroLogo).toHaveAttribute('src', /tokki_logo/);
      await expect(heroLogo).not.toHaveAttribute('src', /tokki_holiday/);
      await expect(page.locator('.xmas-hero-drift')).toHaveCount(0);
    });
  }

  for (const vp of CORE_AUDIT_VIEWPORTS) {
    test(`renders Christmas hero with optimized tokki_holiday logo and no overlap on ${vp.name}`, async ({
      page,
    }, testInfo) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await mockCatalogApi(page);
      await mockSettingsApi(page, CHRISTMAS_HERO_SETTINGS);
      await page.goto('/');

      const hero = page.locator('header.catalog-hero');
      await expect(hero).toBeVisible();
      await expect(hero).toHaveClass(/catalog-hero--christmas/);
      await expect(hero.locator('.hero-bg')).toHaveCount(0);
      await expect(hero.locator('.hero-aurora')).toHaveCount(0);
      await expect(hero.locator('.xmas-hero-drift')).toBeVisible();
      await expect(hero.locator('.hero-cherry')).toBeVisible();
      await expect(hero.locator('.hero-branch')).toBeVisible();

      const heroLogo = hero.locator('img.hero-logo');
      await expect(heroLogo).toBeVisible();
      await expect(heroLogo).toHaveAttribute('src', /tokki_holiday/);

      await expect
        .poll(
          () =>
            heroLogo.evaluate((el) => {
              const img = el as HTMLImageElement;
              const rect = img.getBoundingClientRect();
              const ratio = rect.height > 0 ? rect.width / rect.height : 0;
              return {
                complete: img.complete,
                naturalWidth: img.naturalWidth,
                naturalHeight: img.naturalHeight,
                ratioDiff: Math.abs(ratio - 1),
              };
            }),
          { timeout: 5000 },
        )
        .toEqual({
          complete: true,
          naturalWidth: 420,
          naturalHeight: 420,
          ratioDiff: expect.any(Number),
        });

      const logoStats = await heroLogo.evaluate((el) => {
        const img = el as HTMLImageElement;
        const rect = img.getBoundingClientRect();
        return rect.height > 0 ? Math.abs(rect.width / rect.height - 1) : 1;
      });
      expect(logoStats).toBeLessThanOrEqual(0.05);

      const wreath = hero.locator('.xmas-hero-wreath');
      const tree = hero.locator('.xmas-hero-tree');
      const kitty = hero.locator('.xmas-hero-kitty');
      await expect(wreath).toBeVisible();
      await expect(tree).toBeVisible();
      await expect(kitty).toBeVisible();

      await expect
        .poll(
          () =>
            hero.evaluate((el) => {
              const imgs = ['.xmas-hero-wreath', '.xmas-hero-tree', '.xmas-hero-kitty'].map(
                (sel) => el.querySelector(sel) as HTMLImageElement | null,
              );
              return imgs.every((img) => Boolean(img && img.complete && img.naturalWidth > 0));
            }),
          { timeout: 5000 },
        )
        .toBe(true);

      const heroBox = await hero.boundingBox();
      const wreathBox = await wreath.boundingBox();
      const logoBox = await heroLogo.boundingBox();
      const titleBox = await hero.locator('.hero-title').boundingBox();
      expect(heroBox).not.toBeNull();
      expect(wreathBox).not.toBeNull();
      expect(logoBox).not.toBeNull();
      expect(titleBox).not.toBeNull();

      expect(wreathBox!.y).toBeLessThan(logoBox!.y);
      expect(wreathBox!.y + wreathBox!.height).toBeLessThanOrEqual(logoBox!.y + 24);
      expect(logoBox!.y + logoBox!.height).toBeLessThanOrEqual(titleBox!.y + 2);
      expect(logoBox!.x).toBeGreaterThanOrEqual(heroBox!.x - 1);
      expect(logoBox!.x + logoBox!.width).toBeLessThanOrEqual(heroBox!.x + heroBox!.width + 1);

      const stacking = await hero.evaluate((el) => {
        const parseZ = (selector: string) => {
          const node = el.querySelector(selector);
          return node ? Number.parseInt(getComputedStyle(node).zIndex || '0', 10) : -1;
        };
        return {
          driftZ: parseZ('.xmas-hero-drift'),
          lipZ: parseZ('.xmas-hero-drift-lip'),
          leftCornerZ: parseZ('.xmas-hero-corner--left'),
          rightCornerZ: parseZ('.xmas-hero-corner--right'),
          logoZ: parseZ('img.hero-logo'),
          wreathWrapZ: parseZ('.xmas-hero-wreath-wrap'),
        };
      });
      expect(stacking.lipZ).toBeGreaterThan(stacking.driftZ);
      expect(stacking.leftCornerZ).toBeGreaterThan(stacking.lipZ);
      expect(stacking.rightCornerZ).toBeGreaterThan(stacking.lipZ);
      expect(stacking.logoZ).toBe(4);
      expect(stacking.logoZ).toBeGreaterThan(stacking.leftCornerZ);
      expect(stacking.logoZ).toBeGreaterThan(stacking.rightCornerZ);
      expect(stacking.wreathWrapZ).toBe(5);
      expect(stacking.wreathWrapZ).toBeGreaterThan(stacking.logoZ);

      const treeBox = await tree.boundingBox();
      const kittyBox = await kitty.boundingBox();
      expect(treeBox).not.toBeNull();
      expect(kittyBox).not.toBeNull();
      expect(treeBox!.y).toBeGreaterThanOrEqual(heroBox!.y);
      expect(treeBox!.y + treeBox!.height).toBeLessThanOrEqual(heroBox!.y + heroBox!.height - 4);
      expect(kittyBox!.y).toBeGreaterThanOrEqual(heroBox!.y);
      expect(kittyBox!.y + kittyBox!.height).toBeLessThanOrEqual(heroBox!.y + heroBox!.height - 4);

      if (vp.name === 'mobile-360') {
        expect(heroBox!.height).toBeLessThanOrEqual(435);
        expect(treeBox!.y).toBeGreaterThanOrEqual(titleBox!.y + titleBox!.height);
        expect(kittyBox!.y).toBeGreaterThanOrEqual(titleBox!.y + titleBox!.height);
      }

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

      const heroShot = testInfo.outputPath(`xmas-hero-${vp.name}.png`);
      await hero.screenshot({ path: heroShot });
      await testInfo.attach(`xmas-hero-${vp.name}`, {
        path: heroShot,
        contentType: 'image/png',
      });
    });
  }

  test('mounts full hero and notice skeletons during load, transitions atomically to animated Christmas assets, and never flashes standard assets', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const obs = {
        sawHeroSkeleton: false,
        sawNoticeSkeleton: false,
        heroLogoSrcs: [] as string[],
        sawSoloShippingNotice: false,
      };
      (window as unknown as { __STARTUP_OBSERVATIONS__?: typeof obs }).__STARTUP_OBSERVATIONS__ =
        obs;

      const recordLogo = (node: Node) => {
        if (!(node instanceof HTMLImageElement)) return;
        if (node.classList.contains('hero-logo')) {
          const src = node.getAttribute('src') ?? node.currentSrc;
          if (src) obs.heroLogoSrcs.push(src);
        }
      };

      const scanTree = (root: Node) => {
        recordLogo(root);
        if (root instanceof Element || root instanceof Document || root instanceof DocumentFragment) {
          root.querySelectorAll('img.hero-logo').forEach(recordLogo);
        }
      };

      const checkDomState = () => {
        if (document.querySelector('.catalog-hero--skeleton')) obs.sawHeroSkeleton = true;
        if (document.querySelector('.notice-carousel--skeleton')) obs.sawNoticeSkeleton = true;
        if (document.querySelector('.catalog-shipping') && !document.querySelector('.xmas-notice')) {
          obs.sawSoloShippingNotice = true;
        }
      };

      const observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.type === 'attributes') {
            recordLogo(m.target);
          } else if (m.type === 'childList') {
            m.addedNodes.forEach(scanTree);
          }
        }
        checkDomState();
      });

      observer.observe(document, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['src', 'class'],
      });
    });

    await mockCatalogApi(page);
    await page.route('**/api/settings', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 300));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'Cache-Control': 'public, max-age=15' },
        body: JSON.stringify({ success: true, data: CHRISTMAS_HERO_SETTINGS }),
      });
    });

    await page.goto('/');

    const hero = page.locator('header.catalog-hero:not(.catalog-hero--skeleton)');
    await expect(hero).toBeVisible();
    await expect(hero).toHaveClass(/catalog-hero--christmas/);
    await expect(hero).not.toHaveAttribute('data-offscreen', 'true');
    await expect(hero.locator('.hero-bg')).toHaveCount(0);
    await expect(hero.locator('.hero-aurora')).toHaveCount(0);
    await expect(hero.locator('.xmas-hero-drift')).toBeVisible();

    const heroLogo = hero.locator('img.hero-logo');
    await expect(heroLogo).toHaveAttribute('src', /tokki_holiday/);

    for (const selector of [
      'img.hero-logo',
      '.xmas-hero-wreath',
      '.xmas-hero-tree',
      '.xmas-hero-kitty',
      '.hero-cherry',
      '.hero-branch',
    ]) {
      await expect(hero.locator(selector)).toHaveAttribute('data-loaded', 'true');
    }

    const observations = await page.evaluate(
      () =>
        (
          window as unknown as {
            __STARTUP_OBSERVATIONS__?: {
              sawHeroSkeleton: boolean;
              sawNoticeSkeleton: boolean;
              heroLogoSrcs: string[];
              sawSoloShippingNotice: boolean;
            };
          }
        ).__STARTUP_OBSERVATIONS__,
    );

    expect(observations?.sawHeroSkeleton).toBe(true);
    expect(observations?.sawNoticeSkeleton).toBe(true);
    expect(observations?.sawSoloShippingNotice).toBe(false);
    expect(observations?.heroLogoSrcs.length ?? 0).toBeGreaterThan(0);
    expect(observations?.heroLogoSrcs.some((src) => /tokki_holiday/.test(src))).toBe(true);
    expect(observations?.heroLogoSrcs.some((src) => /tokki_logo/.test(src))).toBe(false);

    const animations = await hero.evaluate((el) => {
      const anim = (selector: string) => {
        const node = el.querySelector(selector);
        return node ? getComputedStyle(node).animationName : '';
      };
      return {
        logo: anim('img.hero-logo'),
        wreath: anim('.xmas-hero-wreath'),
        tree: anim('.xmas-hero-tree'),
        kitty: anim('.xmas-hero-kitty'),
        cherry: anim('.hero-cherry'),
        branch: anim('.hero-branch'),
        drift: anim('.xmas-hero-drift'),
      };
    });

    expect(animations.logo).toContain('logo-drop');
    expect(animations.wreath).toContain('xmas-wreath-drop');
    expect(animations.tree).toContain('xmas-ornament-pop');
    expect(animations.kitty).toContain('xmas-ornament-pop');
    expect(animations.cherry).toContain('hero-deco-bloom');
    expect(animations.branch).toContain('hero-deco-bloom');
    expect(animations.drift).toContain('xmas-drift-rise');

    // Scroll down past the hero and verify offscreen pausing attribute toggles cleanly
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await expect(hero).toHaveAttribute('data-offscreen', 'true');

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(hero).not.toHaveAttribute('data-offscreen', 'true');
  });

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
      },
    ]);
    await expect(christmasBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(standardBtn).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('status')).toContainText(/Navidad/i);

    const heroSwitch = page.getByRole('switch', { name: /Banner de bienvenida/i });
    await expect(heroSwitch).toHaveAttribute('aria-checked', 'false');
    const heroPatch = page.waitForResponse(
      (res) => res.url().includes('/api/settings') && res.request().method() === 'PATCH',
    );
    await heroSwitch.click();
    await heroPatch;

    expect(settingsMock.patchBodies[1]).toEqual({
      event_surfaces: { notice: true, hero: true },
    });
    await expect(heroSwitch).toHaveAttribute('aria-checked', 'true');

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
    await expect(page.locator('.xmas-hero-drift')).toBeVisible();
    await expect(page.locator('img.hero-logo')).toHaveAttribute('src', /tokki_holiday/);

    await page.goto('/tokki-admin/dev');
    await expect(christmasBtn).toHaveAttribute('aria-pressed', 'true');

    const deactivatePatch = page.waitForResponse(
      (res) => res.url().includes('/api/settings') && res.request().method() === 'PATCH',
    );
    await standardBtn.click();
    await deactivatePatch;

    expect(settingsMock.patchBodies[2]).toEqual({ active_event: null });
    await expect(standardBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(christmasBtn).toHaveAttribute('aria-pressed', 'false');
  });
});
