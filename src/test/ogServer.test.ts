import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  CRAWLER_RE,
  PRODUCT_RE,
  KNOWN_CATEGORY_SLUGS,
  SECURITY_HEADERS,
  MIME_TYPES,
  escapeHtml,
  ogFormatPrice,
  resolveImageUrl,
  buildProductOgHtml,
  buildFallbackOgHtml,
  buildProductJsonLd,
  serializeJsonLd,
  classifySpaRoute,
  rewriteIndexHtml,
  clearSitemapCache,
  clearProductMetaCache,
  clearStaticFileCache,
  serveStaticFile,
  handleRequest,
} from '../../server/og-server.mjs';
import { CATEGORIES, slugify } from '../constants';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { EventEmitter } from 'node:events';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';

describe('server/og-server.mjs — Crawler & Route Matchers', () => {
  it('detecta correctamente User-Agents de crawlers sociales (WhatsApp, Facebook, Twitter, etc.) sin interceptar motores de búsqueda', () => {
    const crawlers = [
      'WhatsApp/2.21.12.21 i',
      'WhatsApp/0.3.4479 N',
      'facebookexternalhit/1.1 (+https://www.facebook.com/externalhit_uatext.php)',
      'Facebot',
      'Twitterbot/1.0',
      'TelegramBot (like TwitterBot)',
      'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)',
      'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)',
      'LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)',
      'Pinterest/0.2 (+http://www.pinterest.com/bot.html)',
    ];

    for (const ua of crawlers) {
      expect(CRAWLER_RE.test(ua)).toBe(true);
    }

    // Search engine renderers must receive the real SPA HTML (no self-redirect loop)
    expect(CRAWLER_RE.test('google-pagerenderer')).toBe(false);
    expect(
      CRAWLER_RE.test('Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)'),
    ).toBe(false);
  });

  it('mantiene sincronizados los slugs conocidos de categorías con src/constants', () => {
    const expected = new Set(CATEGORIES.map((c) => slugify(c.name)));
    expect(KNOWN_CATEGORY_SLUGS).toEqual(expected);
  });

  it('no confunde navegadores estándar de usuarios con crawlers', () => {
    const browsers = [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Mobile/15E148 Safari/604.1',
      'Mozilla/5.0 (Linux; Android 13; SM-S901B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Mobile Safari/537.36',
    ];

    for (const ua of browsers) {
      expect(CRAWLER_RE.test(ua)).toBe(false);
    }
  });

  it('valida rutas canónicas de productos /products/:id', () => {
    expect(PRODUCT_RE.test('/products/1')).toBe(true);
    expect(PRODUCT_RE.test('/products/30')).toBe(true);
    expect(PRODUCT_RE.test('/products/99999')).toBe(true);

    expect(PRODUCT_RE.test('/products')).toBe(false);
    expect(PRODUCT_RE.test('/products/')).toBe(false);
    expect(PRODUCT_RE.test('/products/abc')).toBe(false);
    expect(PRODUCT_RE.test('/products/1/edit')).toBe(false);
    expect(PRODUCT_RE.test('/categorias/maquillaje')).toBe(false);
  });
});

describe('server/og-server.mjs — Helpers de Formato & Escapado', () => {
  it('escapa caracteres especiales en HTML', () => {
    expect(escapeHtml('Tinta & Brillo <script>alert("xss")</script> \'Kawaii\'')).toBe(
      'Tinta &amp; Brillo &lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &#39;Kawaii&#39;',
    );
    expect(escapeHtml('')).toBe('');
    expect(escapeHtml(null as unknown as string)).toBe('');
  });

  it('formatea precios monetarios correctamente', () => {
    expect(ogFormatPrice(4.8)).toBe('$4.80');
    expect(ogFormatPrice('4.80')).toBe('$4.80');
    expect(ogFormatPrice('0')).toBe('$0.00');
    expect(ogFormatPrice('invalido')).toBe('$0.00');
  });

  it('resuelve URLs de imágenes relativas y absolutas', () => {
    const siteUrl = 'https://www.tokkishopve.com';
    expect(resolveImageUrl('/images/products/tint.webp', siteUrl)).toBe(
      'https://www.tokkishopve.com/images/products/tint.webp',
    );
    expect(resolveImageUrl('https://cdn.example.com/item.png', siteUrl)).toBe(
      'https://cdn.example.com/item.png',
    );
    expect(resolveImageUrl(undefined, siteUrl)).toBe(
      'https://www.tokkishopve.com/tokki_logo.png',
    );
    expect(resolveImageUrl('', siteUrl)).toBe(
      'https://www.tokkishopve.com/tokki_logo.png',
    );
  });
});

describe('server/og-server.mjs — Generación HTML de Open Graph', () => {
  const mockProduct = {
    product_id: 42,
    product_name: 'Gloss Conejito Rosa',
    product_price: '5.50',
    product_description: 'Brillo labial hidratante con empaque kawaii',
    in_stock: true,
    qty_available: 10,
    product_image_url: '/images/products/gloss.webp',
  };

  it('genera etiquetas Open Graph completas para un producto en stock', () => {
    const html = buildProductOgHtml(mockProduct, {
      siteUrl: 'https://www.tokkishopve.com',
    });

    expect(html).toContain('<title>Gloss Conejito Rosa — $5.50 | Tokki Shop</title>');
    expect(html).toContain('<meta property="og:type" content="product" />');
    expect(html).toContain('<meta property="og:title" content="Gloss Conejito Rosa — $5.50 | Tokki Shop" />');
    expect(html).toContain('<meta property="og:url" content="https://www.tokkishopve.com/products/42" />');
    expect(html).toContain('<meta property="og:image" content="https://www.tokkishopve.com/images/products/gloss.webp" />');
    expect(html).toContain('<meta property="product:price:amount" content="5.50" />');
    expect(html).toContain('<meta property="product:price:currency" content="USD" />');
    expect(html).toContain('<meta property="product:availability" content="in stock" />');
    expect(html).not.toContain('http-equiv="refresh"');
    expect(html).not.toContain('window.location.replace');
  });

  it('incluye redirección cliente solo cuando includeRedirect es true (endpoint heredado /api/og-product)', () => {
    const html = buildProductOgHtml(mockProduct, {
      siteUrl: 'https://www.tokkishopve.com',
      includeRedirect: true,
    });
    expect(html).toContain('http-equiv="refresh"');
    expect(html).toContain('window.location.replace("https://www.tokkishopve.com/products/42")');
  });

  it('marca producto como "out of stock" cuando qty_available es 0 o in_stock es false', () => {
    const outOfStockProduct = {
      ...mockProduct,
      in_stock: false,
      qty_available: 0,
    };
    const html = buildProductOgHtml(outOfStockProduct);
    expect(html).toContain('<meta property="product:availability" content="out of stock" />');
  });

  it('genera HTML de fallback con noindex cuando el producto no se encuentra', () => {
    const html = buildFallbackOgHtml('https://www.tokkishopve.com/products/999', { noindex: true });
    expect(html).toContain('<title>Tokki Shop — Accesorios y Dulces Coreanos</title>');
    expect(html).toContain('<meta property="og:type" content="website" />');
    expect(html).toContain('<meta property="og:image" content="https://www.tokkishopve.com/tokki_logo.png" />');
    expect(html).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(html).not.toContain('<link rel="canonical"');
    expect(html).not.toContain('window.location.replace');
  });

  it('embebe JSON-LD Product + Offer + BreadcrumbList en buildProductOgHtml y escapa </script> contra XSS', () => {
    const galleryProduct = {
      ...mockProduct,
      product_name: 'Gloss </script><script>alert(1)</script>',
      category: 'Maquillaje',
      product_image_url: '/images/products/gloss-1.webp',
      product_image_urls: [
        '/images/products/gloss-1.webp',
        'https://api.tokkishopve.com/images/products/gloss-2.webp',
      ],
    };

    const rawSerialized = serializeJsonLd(buildProductJsonLd(galleryProduct, 'https://www.tokkishopve.com'));
    expect(rawSerialized).not.toContain('</script>');
    expect(rawSerialized).toContain('\\u003c/script\\u003e');

    const html = buildProductOgHtml(galleryProduct, { siteUrl: 'https://www.tokkishopve.com' });
    expect(html).toContain('<meta property="og:image" content="https://www.tokkishopve.com/images/products/gloss-1.webp" />');

    const ldMatch = html.match(
      /<script\s+type="application\/ld\+json"\s+data-tokki-jsonld="route">([\s\S]*?)<\/script>/i,
    );
    expect(ldMatch).not.toBeNull();
    const parsed = JSON.parse(ldMatch![1]) as {
      '@context': string;
      '@graph': Array<Record<string, unknown>>;
    };
    expect(parsed['@context']).toBe('https://schema.org');
    const productNode = parsed['@graph'].find((n) => n['@type'] === 'Product');
    expect(productNode?.name).toBe('Gloss </script><script>alert(1)</script>');
    expect(productNode?.image).toEqual([
      'https://www.tokkishopve.com/images/products/gloss-1.webp',
      'https://api.tokkishopve.com/images/products/gloss-2.webp',
    ]);
    const offer = productNode?.offers as Record<string, unknown>;
    expect(offer.price).toBe('5.50');
    expect(offer.priceCurrency).toBe('USD');
    expect(offer.availability).toBe('https://schema.org/InStock');
  });

  it('usa el precio rebajado en OG meta tags y JSON-LD cuando el producto tiene discount_percent', () => {
    const discounted = {
      ...mockProduct,
      product_price: '10.00',
      discount_percent: 20,
    };

    const html = buildProductOgHtml(discounted, { siteUrl: 'https://www.tokkishopve.com' });
    expect(html).toContain('<title>Gloss Conejito Rosa — $8.00 | Tokki Shop</title>');
    expect(html).toContain('<meta property="product:price:amount" content="8.00" />');

    const ld = buildProductJsonLd(discounted, 'https://www.tokkishopve.com') as {
      '@graph': Array<Record<string, unknown>>;
    };
    const productNode = ld['@graph'].find((n) => n['@type'] === 'Product');
    expect((productNode?.offers as Record<string, unknown>)?.price).toBe('8.00');
  });
});

describe('server/og-server.mjs — Request Handler & Endpoints', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    clearSitemapCache();
    clearProductMetaCache();
    clearStaticFileCache();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearSitemapCache();
    clearProductMetaCache();
    clearStaticFileCache();
  });

  function createMockRes() {
    const headers: Record<string, string> = {};
    let statusCode = 200;
    const chunks: Buffer[] = [];

    const res = {
      statusCode: 200,
      headersSent: false,
      setHeader(name: string, value: string) {
        headers[name] = value;
      },
      writeHead(code: number, hdrs?: Record<string, string>) {
        statusCode = code;
        res.statusCode = code;
        res.headersSent = true;
        if (hdrs) Object.assign(headers, hdrs);
      },
      end(chunk?: string | Buffer) {
        if (chunk) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        res.headersSent = true;
      },
      _getBuffer() {
        return Buffer.concat(chunks);
      },
      _getBody() {
        return Buffer.concat(chunks).toString('utf8');
      },
      _getHeaders() {
        return headers;
      },
      _getStatusCode() {
        return statusCode;
      },
    } as unknown as ServerResponse & {
      _getBuffer: () => Buffer;
      _getBody: () => string;
      _getHeaders: () => Record<string, string>;
      _getStatusCode: () => number;
    };

    return res;
  }

  function createMockReq(options: {
    url: string;
    method?: string;
    headers?: Record<string, string>;
  }) {
    const emitter = new EventEmitter();
    const req = Object.assign(emitter, {
      url: options.url,
      method: options.method || 'GET',
      headers: options.headers || {},
      pipe(dest: unknown) {
        return dest;
      },
    }) as unknown as IncomingMessage;
    return req;
  }

  it('responde 200 al endpoint de salud /health con status ok para Coolify', async () => {
    const req = createMockReq({ url: '/health' });
    const res = createMockRes();

    await handleRequest(req, res);

    expect(res._getStatusCode()).toBe(200);
    expect(res._getHeaders()['Content-Type']).toBe('application/json');
    const parsed = JSON.parse(res._getBody());
    expect(parsed.status).toBe('ok');
  });

  it('responde 200 al endpoint de salud alternativo /healthz', async () => {
    const req = createMockReq({ url: '/healthz' });
    const res = createMockRes();

    await handleRequest(req, res);

    expect(res._getStatusCode()).toBe(200);
    const parsed = JSON.parse(res._getBody());
    expect(parsed.status).toBe('ok');
  });

  it('intercepta a un crawler de WhatsApp en /products/:id y sirve HTML con Open Graph', async () => {
    const mockProductData = {
      product_id: 30,
      product_name: 'POPSOCKET JUNGKOOK',
      product_price: '4.80',
      product_description: 'Popsocket acrílico BTS',
      in_stock: true,
      qty_available: 5,
      product_image_url: 'https://api.tokkishopve.com/images/products/jungkook.webp',
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: mockProductData }),
    }) as unknown as typeof fetch;

    const req = createMockReq({
      url: '/products/30',
      headers: {
        'user-agent': 'WhatsApp/2.21.12.21 i',
      },
    });
    const res = createMockRes();

    await handleRequest(req, res);

    expect(res._getStatusCode()).toBe(200);
    expect(res._getHeaders()['Content-Type']).toContain('text/html');
    expect(res._getHeaders()['Cache-Control']).toContain('s-maxage=3600');
    expect(res._getHeaders()['X-Content-Type-Options']).toBe('nosniff');
    expect(res._getHeaders()['X-Frame-Options']).toBe('DENY');

    const html = res._getBody();
    expect(html).toContain('POPSOCKET JUNGKOOK — $4.80 | Tokki Shop');
    expect(html).toContain('https://api.tokkishopve.com/images/products/jungkook.webp');
  });

  it('responde 404 con noindex si el backend responde 404 al crawler en /products/:id', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ success: false, message: 'Not found' }),
    }) as unknown as typeof fetch;

    const req = createMockReq({
      url: '/products/9999',
      headers: {
        'user-agent': 'facebookexternalhit/1.1',
      },
    });
    const res = createMockRes();

    await handleRequest(req, res);

    expect(res._getStatusCode()).toBe(404);
    expect(res._getHeaders()['X-Robots-Tag']).toBe('noindex, nofollow');
    const html = res._getBody();
    expect(html).toContain('Tokki Shop — Accesorios y Dulces Coreanos');
    expect(html).toContain('https://www.tokkishopve.com/tokki_logo.png');
    expect(html).toContain('<meta name="robots" content="noindex, nofollow" />');
  });

  it('permite acceso directo compatible a /api/og-product?id=30', async () => {
    const mockProductData = {
      product_id: 30,
      product_name: 'POPSOCKET JUNGKOOK',
      product_price: '4.80',
      product_description: 'Popsocket',
      in_stock: true,
      qty_available: 5,
      product_image_url: 'https://api.tokkishopve.com/images/products/jungkook.webp',
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: mockProductData }),
    }) as unknown as typeof fetch;

    const req = createMockReq({
      url: '/api/og-product?id=30',
    });
    const res = createMockRes();

    await handleRequest(req, res);

    expect(res._getStatusCode()).toBe(200);
    expect(res._getBody()).toContain('POPSOCKET JUNGKOOK');
  });

  it('sirve la SPA (index.html) para navegadores estándar de usuarios que visitan /products/:id', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: {
          product_id: 30,
          product_name: 'POPSOCKET JUNGKOOK',
          product_price: '4.80',
          product_description: 'Popsocket',
          in_stock: true,
          qty_available: 5,
        },
      }),
    }) as unknown as typeof fetch;

    const req = createMockReq({
      url: '/products/30',
      headers: {
        'user-agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });
    const res = createMockRes();

    await handleRequest(req, res);

    expect(res._getStatusCode()).toBe(200);
    expect(res._getHeaders()['Content-Type']).toContain('text/html');
    // Debe servir el index.html (SPA)
    expect(res._getBody()).toContain('<div id="root"></div>');
  });

  it('bloquea intentos de path traversal y responde 404 seguro sin filtrar archivos internos', async () => {
    const req = createMockReq({
      url: '/../package.json',
      headers: {},
    });
    const res = createMockRes();

    await handleRequest(req, res);

    // No debe devolver el contenido de package.json
    expect(res._getBody()).not.toContain('"name": "tokki-web"');
    // Debe devolver status 404 y noindex sobre el fallback de la SPA
    expect(res._getStatusCode()).toBe(404);
    expect(res._getHeaders()['X-Robots-Tag']).toBe('noindex, nofollow');
    expect(res._getBody()).toContain('<div id="root"></div>');
  });

  it('clasifica rutas SPA y reescribe canonical / og:url / noindex correctamente', async () => {
    expect(classifySpaRoute('/')).toEqual({ status: 200, indexable: true, canonicalPath: '/' });
    expect(classifySpaRoute('/productos')).toEqual({
      status: 200,
      indexable: true,
      canonicalPath: '/productos',
    });
    expect(classifySpaRoute('/categorias/maquillaje')).toEqual({
      status: 200,
      indexable: true,
      canonicalPath: '/categorias/maquillaje',
    });
    expect(classifySpaRoute('/products/30')).toEqual({
      status: 200,
      indexable: true,
      canonicalPath: '/products/30',
    });
    expect(classifySpaRoute('/cart')).toEqual({ status: 200, indexable: false, canonicalPath: null });
    expect(classifySpaRoute('/tokki-admin/orders')).toEqual({
      status: 200,
      indexable: false,
      canonicalPath: null,
    });
    expect(classifySpaRoute('/ruta-inexistente')).toEqual({
      status: 404,
      indexable: false,
      canonicalPath: null,
    });

    const sampleHtml =
      '<html><head><link rel="canonical" href="https://www.tokkishopve.com/" /><meta property="og:url" content="https://www.tokkishopve.com/" /></head><body></body></html>';
    const rewroteIndexable = rewriteIndexHtml(sampleHtml, {
      siteUrl: 'https://www.tokkishopve.com',
      canonicalPath: '/categorias/maquillaje',
      indexable: true,
    });
    expect(rewroteIndexable).toContain(
      '<link rel="canonical" href="https://www.tokkishopve.com/categorias/maquillaje" />',
    );
    expect(rewroteIndexable).toContain(
      '<meta property="og:url" content="https://www.tokkishopve.com/categorias/maquillaje" />',
    );
    expect(rewroteIndexable).not.toContain('noindex');

    const rewroteNoindex = rewriteIndexHtml(sampleHtml, {
      siteUrl: 'https://www.tokkishopve.com',
      canonicalPath: null,
      indexable: false,
    });
    expect(rewroteNoindex).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(rewroteNoindex).not.toContain('<link rel="canonical"');

    const fullHtmlShell = `<html><head>
      <title>Tokki Shop — Accesorios y Dulces Coreanos</title>
      <meta name="description" content="Default desc" />
      <link rel="canonical" href="https://www.tokkishopve.com/" />
      <meta property="og:title" content="Tokki Shop — Accesorios y Dulces Coreanos" />
      <meta property="og:description" content="Default desc" />
      <meta property="og:url" content="https://www.tokkishopve.com/" />
      <meta property="og:image" content="https://www.tokkishopve.com/tokki_logo.png" />
      <meta name="twitter:title" content="Tokki Shop — Accesorios y Dulces Coreanos" />
      <meta name="twitter:description" content="Default desc" />
      <meta name="twitter:image" content="https://www.tokkishopve.com/tokki_logo.png" />
    </head><body><div id="root"></div></body></html>`;
    const rewroteProduct = rewriteIndexHtml(fullHtmlShell, {
      siteUrl: 'https://www.tokkishopve.com',
      canonicalPath: '/products/30',
      indexable: true,
      product: {
        product_id: 30,
        product_name: 'Labial $4.80 Special & Cute',
        product_price: '4.80',
        product_description: 'Precio $4.80 USD',
        category: 'Maquillaje',
        in_stock: true,
        qty_available: 5,
        product_image_url: 'https://api.tokkishopve.com/images/products/labial.webp',
      },
    });
    expect(rewroteProduct).toContain('<title>Labial $4.80 Special &amp; Cute — $4.80 | Tokki Shop</title>');
    expect(rewroteProduct).toContain('content="Precio $4.80 USD • Envíos a toda Venezuela 🐰"');
    expect(rewroteProduct).toContain('<meta property="og:image" content="https://api.tokkishopve.com/images/products/labial.webp" />');
    expect(rewroteProduct).toContain('<meta name="twitter:image" content="https://api.tokkishopve.com/images/products/labial.webp" />');
    expect(rewroteProduct).toContain('<script type="application/ld+json" data-tokki-jsonld="route">');
  });

  it('inyecta JSON-LD Product y meta tags de producto en la SPA para Googlebot/navegadores y responde 404 si no existe', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: {
          product_id: 30,
          product_name: 'POPSOCKET JUNGKOOK',
          product_price: '4.80',
          product_description: 'Popsocket acrílico BTS',
          category: 'Zona KPOP',
          in_stock: true,
          qty_available: 5,
          product_image_url: 'https://api.tokkishopve.com/images/products/jungkook.webp',
        },
      }),
    }) as unknown as typeof fetch;

    const req = createMockReq({
      url: '/products/30',
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      },
    });
    const res = createMockRes();
    await handleRequest(req, res);

    expect(res._getStatusCode()).toBe(200);
    const body = res._getBody();
    expect(body).toContain('<div id="root"></div>');
    expect(body).toContain('<title>POPSOCKET JUNGKOOK — $4.80 | Tokki Shop</title>');
    expect(body).toContain('https://api.tokkishopve.com/images/products/jungkook.webp');
    expect(body).toContain(
      '<link rel="preload" as="image" href="https://api.tokkishopve.com/images/products/jungkook.webp" fetchpriority="high" />',
    );
    expect(body).toContain('<script data-tokki-bootstrap="product">window.__TOKKI_INITIAL_PRODUCT__=');
    expect(body).toContain('"product_id":30');

    const ldMatch = body.match(
      /<script\s+type="application\/ld\+json"\s+data-tokki-jsonld="route">([\s\S]*?)<\/script>/i,
    );
    expect(ldMatch).not.toBeNull();
    const ld = JSON.parse(ldMatch![1]) as { '@graph': Array<Record<string, unknown>> };
    const productNode = ld['@graph'].find((n) => n['@type'] === 'Product');
    expect((productNode?.offers as Record<string, unknown>)?.price).toBe('4.80');
    expect((productNode?.offers as Record<string, unknown>)?.priceCurrency).toBe('USD');
    expect((productNode?.offers as Record<string, unknown>)?.availability).toBe(
      'https://schema.org/InStock',
    );

    // Backend 404 -> SPA shell with HTTP 404 + noindex
    clearProductMetaCache();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ success: false }),
    }) as unknown as typeof fetch;

    const req404 = createMockReq({ url: '/products/9999' });
    const res404 = createMockRes();
    await handleRequest(req404, res404);
    expect(res404._getStatusCode()).toBe(404);
    expect(res404._getHeaders()['X-Robots-Tag']).toBe('noindex, nofollow');
    expect(res404._getBody()).toContain('<meta name="robots" content="noindex, nofollow" />');
  });

  it('sirve canonical dinámico en rutas indexables y noindex en utilitarias/admin/404', async () => {
    const reqCat = createMockReq({ url: '/categorias/maquillaje' });
    const resCat = createMockRes();
    await handleRequest(reqCat, resCat);
    expect(resCat._getStatusCode()).toBe(200);
    expect(resCat._getHeaders()['X-Robots-Tag']).toBeUndefined();
    expect(resCat._getHeaders()['Cache-Control']).toBe(
      'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
    );
    expect(resCat._getBody()).toContain(
      '<link rel="canonical" href="https://www.tokkishopve.com/categorias/maquillaje" />',
    );

    const reqAdmin = createMockReq({ url: '/tokki-admin/orders' });
    const resAdmin = createMockRes();
    await handleRequest(reqAdmin, resAdmin);
    expect(resAdmin._getStatusCode()).toBe(200);
    expect(resAdmin._getHeaders()['X-Robots-Tag']).toBe('noindex, nofollow');
    expect(resAdmin._getHeaders()['Cache-Control']).toBe('no-cache');
    expect(resAdmin._getBody()).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(resAdmin._getBody()).not.toContain('<link rel="canonical"');

    const reqMissing = createMockReq({ url: '/ruta-inexistente' });
    const resMissing = createMockRes();
    await handleRequest(reqMissing, resMissing);
    expect(resMissing._getStatusCode()).toBe(404);
    expect(resMissing._getHeaders()['X-Robots-Tag']).toBe('noindex, nofollow');
    expect(resMissing._getHeaders()['Cache-Control']).toBe('no-cache');
    expect(resMissing._getBody()).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(resMissing._getBody()).toContain('<div id="root"></div>');
  });

  it('normaliza trailing slashes con redirección 301', async () => {
    const req = createMockReq({ url: '/categorias/maquillaje/?sort=price' });
    const res = createMockRes();
    await handleRequest(req, res);

    expect(res._getStatusCode()).toBe(301);
    expect(res._getHeaders()['Location']).toBe('/categorias/maquillaje?sort=price');
  });

  it('genera /sitemap.xml dinámico con productos y categorías pobladas, excluye agotados y hace fallback si falla el backend', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: [
          { product_id: 10, category: 'Maquillaje', in_stock: true, qty_available: 5 },
          { product_id: 25, category: 'Dulces & Comida Asiatica', in_stock: true, qty_available: 5 },
          { product_id: 30, category: 'Skincare', in_stock: false, qty_available: 0 },
          { product_id: 31, category: 'Maquillaje', in_stock: true, qty_available: 0 },
        ],
      }),
    }) as unknown as typeof fetch;

    const req = createMockReq({ url: '/sitemap.xml' });
    const res = createMockRes();
    await handleRequest(req, res);

    expect(res._getStatusCode()).toBe(200);
    expect(res._getHeaders()['Content-Type']).toBe('application/xml; charset=utf-8');
    const xml = res._getBody();
    expect(xml).toContain('<loc>https://www.tokkishopve.com/</loc>');
    expect(xml).toContain('<loc>https://www.tokkishopve.com/productos</loc>');
    expect(xml).toContain('<loc>https://www.tokkishopve.com/categorias/maquillaje</loc>');
    expect(xml).toContain(
      '<loc>https://www.tokkishopve.com/categorias/dulces-&amp;-comida-asiatica</loc>',
    );
    expect(xml).toContain('<loc>https://www.tokkishopve.com/products/25</loc>');
    expect(xml).toContain('<loc>https://www.tokkishopve.com/products/10</loc>');
    expect(xml).not.toContain('/products/30');
    expect(xml).not.toContain('/products/31');
    expect(xml).not.toContain('/categorias/skincare');

    // Fallback to static sitemap when backend fails and cache is empty
    clearSitemapCache();
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('timeout')) as unknown as typeof fetch;
    const reqFallback = createMockReq({ url: '/sitemap.xml' });
    const resFallback = createMockRes();
    await handleRequest(reqFallback, resFallback);

    expect(resFallback._getStatusCode()).toBe(200);
    expect(resFallback._getBody()).toContain('<urlset');
  });

  it('sirve un archivo estático existente con su tipo MIME correspondiente', async () => {
    const res = createMockRes();
    const served = await serveStaticFile('/index.html', res);
    expect(served).toBe(true);
    expect(res._getStatusCode()).toBe(200);
    expect(res._getHeaders()['Content-Type']).toContain('text/html');
    expect(res._getHeaders()['Cache-Control']).toBe('public, max-age=3600');
  });

  it('retorna false para archivos que no existen en dist', async () => {
    const res = createMockRes();
    const served = await serveStaticFile('/no-existe-archivo.txt', res);
    expect(served).toBe(false);
  });

  it('sirve iconos, favicons y manifest con Cache-Control de larga duración (30 días)', async () => {
    const fs = await import('node:fs/promises');
    const os = await import('node:os');
    const path = await import('node:path');
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'tokki-og-static-'));
    try {
      await fs.writeFile(path.join(tmpDir, 'favicon-48x48.png'), Buffer.from([137, 80, 78, 71]));
      await fs.writeFile(path.join(tmpDir, 'site.webmanifest'), JSON.stringify({ name: 'Tokki' }));

      const resPng = createMockRes();
      expect(await serveStaticFile('/favicon-48x48.png', resPng, tmpDir)).toBe(true);
      expect(resPng._getHeaders()['Cache-Control']).toBe('public, max-age=2592000');

      const resManifest = createMockRes();
      expect(await serveStaticFile('/site.webmanifest', resManifest, tmpDir)).toBe(true);
      expect(resManifest._getHeaders()['Cache-Control']).toBe('public, max-age=2592000');
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });

  it('emite preload responsivo con imagesrcset y imagesizes cuando la portada del producto es WebP UUID', () => {
    const uuidUrl = 'https://api.tokkishopve.com/images/products/aaaaaaaa-1111-4111-8111-111111111111.webp';
    const html = rewriteIndexHtml(
      '<!doctype html><html><head><title>x</title><link rel="canonical" href="/" /><meta property="og:url" content="/" /><meta name="description" content="" /><meta property="og:title" content="" /><meta property="og:description" content="" /><meta property="og:image" content="" /><meta name="twitter:title" content="" /><meta name="twitter:description" content="" /><meta name="twitter:image" content="" /></head><body><div id="root"></div></body></html>',
      {
        siteUrl: 'https://www.tokkishopve.com',
        canonicalPath: '/products/99',
        indexable: true,
        product: {
          product_id: 99,
          product_name: 'Serum Matcha',
          product_price: '7.50',
          product_description: 'Desc',
          in_stock: true,
          qty_available: 3,
          product_image_url: uuidUrl,
        },
      },
    );

    expect(html).toContain(`<meta property="og:image" content="${uuidUrl}" />`);
    expect(html).toContain(
      `<link rel="preload" as="image" href="${uuidUrl}?w=800" imagesrcset="${uuidUrl}?w=400 400w, ${uuidUrl}?w=800 800w, ${uuidUrl} 1600w" imagesizes="(min-width: 768px) 480px, 100vw" fetchpriority="high" />`,
    );
  });

  it('comprime archivos estáticos y HTML SPA con brotli o gzip cuando el cliente lo solicita', async () => {
    const resBr = createMockRes();
    const servedBr = await serveStaticFile('/index.html', resBr, undefined, 'gzip, deflate, br');
    expect(servedBr).toBe(true);
    expect(resBr._getHeaders()['Content-Encoding']).toBe('br');
    expect(resBr._getHeaders()['Vary']).toBe('Accept-Encoding');
    expect(brotliDecompressSync(resBr._getBuffer()).toString('utf8')).toContain('<div id="root"></div>');

    const resGzip = createMockRes();
    const servedGzip = await serveStaticFile('/index.html', resGzip, undefined, 'gzip');
    expect(servedGzip).toBe(true);
    expect(resGzip._getHeaders()['Content-Encoding']).toBe('gzip');
    expect(gunzipSync(resGzip._getBuffer()).toString('utf8')).toContain('<div id="root"></div>');

    const reqSpa = createMockReq({
      url: '/',
      headers: { 'accept-encoding': 'br, gzip' },
    });
    const resSpa = createMockRes();
    await handleRequest(reqSpa, resSpa);
    expect(resSpa._getStatusCode()).toBe(200);
    expect(resSpa._getHeaders()['Content-Encoding']).toBe('br');
    expect(resSpa._getHeaders()['Vary']).toBe('Accept-Encoding');
    expect(brotliDecompressSync(resSpa._getBuffer()).toString('utf8')).toContain(
      '<link rel="canonical" href="https://www.tokkishopve.com/" />',
    );
  });

  it('escapa </script> dentro del bootstrap window.__TOKKI_INITIAL_PRODUCT__', () => {
    const html = rewriteIndexHtml(
      '<!doctype html><html><head><title>x</title><link rel="canonical" href="/" /><meta property="og:url" content="/" /><meta name="description" content="" /><meta property="og:title" content="" /><meta property="og:description" content="" /><meta property="og:image" content="" /><meta name="twitter:title" content="" /><meta name="twitter:description" content="" /><meta name="twitter:image" content="" /></head><body><div id="root"></div></body></html>',
      {
        siteUrl: 'https://www.tokkishopve.com',
        canonicalPath: '/products/5',
        indexable: true,
        product: {
          product_id: 5,
          product_name: 'Test </script><script>alert(1)</script>',
          product_price: '2.00',
          product_description: 'Desc',
          in_stock: true,
          qty_available: 1,
        },
      },
    );
    expect(html).not.toContain('Test </script>');
    expect(html).toContain('Test \\u003c/script\\u003e');
  });

  it('aplica todas las cabeceras de seguridad requeridas en las respuestas', () => {
    expect(SECURITY_HEADERS['X-Content-Type-Options']).toBe('nosniff');
    expect(SECURITY_HEADERS['X-Frame-Options']).toBe('DENY');
    expect(SECURITY_HEADERS['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(SECURITY_HEADERS['Permissions-Policy']).toBe('camera=(), microphone=(), geolocation=()');
  });

  it('provee los tipos MIME esperados para recursos estáticos', () => {
    expect(MIME_TYPES['.html']).toBe('text/html; charset=utf-8');
    expect(MIME_TYPES['.js']).toBe('application/javascript; charset=utf-8');
    expect(MIME_TYPES['.woff2']).toBe('font/woff2');
    expect(MIME_TYPES['.webp']).toBe('image/webp');
    expect(MIME_TYPES['.avif']).toBe('image/avif');
  });
});
