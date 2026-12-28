import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  listProducts,
  fetchAllProducts,
  getProduct,
  createProduct,
  updateProduct,
  archiveProduct,
  depleteAllStock,
  uploadProductImage,
  addProductImage,
  removeProductImage,
  removeProductImageByUrl,
  reorderProductImages,
} from './products';
import { invalidateCatalogCache } from './catalogCache';

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  invalidateCatalogCache();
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

describe('listProducts', () => {
  test('GETs /products and maps rows to the frontend Product shape', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: [
          {
            product_id: 1,
            product_name: 'Pin Ranita',
            product_price: '2.50',
            product_description: 'Pin metálico',
            category: 'Pines & Chapas',
            qty_available: 10,
            in_stock: true,
            product_image: null,
            product_image_url: null,
          },
          {
            product_id: 2,
            product_name: 'Tote',
            product_price: '8.00',
            product_description: 'Bolsa',
            category: 'Otros',
            qty_available: 0,
            in_stock: false,
            product_image: 'products/abc.webp',
            product_image_url: 'http://localhost:3000/images/products/abc.webp',
          },
        ],
      }),
    );

    const result = await listProducts();
    expect(fetchMock).toHaveBeenCalledWith('/api/products', expect.any(Object));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toHaveLength(2);
    expect(result.data[1].product_image_url).toBe('http://localhost:3000/images/products/abc.webp');
  });

  test('maps the ordered gallery into Product.product_image_urls with cover alias', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: [
          {
            product_id: 3,
            product_name: 'Gloss',
            product_price: '4.50',
            product_description: 'Gloss fresa',
            category: 'Maquillaje',
            qty_available: 5,
            in_stock: true,
            product_image_urls: [
              'http://localhost:3000/images/products/cover.webp',
              'http://localhost:3000/images/products/second.webp',
            ],
            product_image_url: 'http://localhost:3000/images/products/cover.webp',
          },
        ],
      }),
    );

    const result = await listProducts();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data[0].product_image_urls).toEqual([
      'http://localhost:3000/images/products/cover.webp',
      'http://localhost:3000/images/products/second.webp',
    ]);
    expect(result.data[0].product_image_url).toBe('http://localhost:3000/images/products/cover.webp');
  });

  test('empty-catalog quirk resolves ok with empty array', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ success: 'true', message: "There's no registered products." }),
    );
    const result = await listProducts();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toEqual([]);
  });
});

describe('createProduct / updateProduct / archiveProduct', () => {
  test('create POSTs JSON payload with numeric price and qty', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        row: { product_id: 9, product_name: 'X', product_price: '1.00', product_description: '', category: 'Otros', qty_available: 1, in_stock: true },
      }),
    );

    await createProduct(
      { product_name: 'X', product_price: 1, product_description: '', category: 'Otros', qty_available: 1 },
      { getToken: async () => 'clerk-token' },
    );

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/products');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer clerk-token');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toMatchObject({ product_price: 1, qty_available: 1 });
  });

  test('update PATCHes only provided fields', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, updated_row: {} }));
    await updateProduct(7, { product_name: 'Nuevo nombre' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/products/7');
    expect(init.method).toBe('PATCH');
    expect(init.headers.Authorization).toBeUndefined();
    expect(JSON.parse(init.body)).toEqual({ product_name: 'Nuevo nombre' });
  });

  test('archive DELETEs the product resource', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ success: true }));
    await archiveProduct(3, { getToken: async () => 't' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/products/3');
    expect(init.method).toBe('DELETE');
  });
});

describe('image endpoints (multipart, exact backend contract)', () => {
  test('upload posts FormData with "image" field, no manual content-type, bearer when present', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ success: true, data: { product_image_url: 'http://x/images/products/a.webp' } }),
    );
    const file = new File(['bytes'], 'foto.png', { type: 'image/png' });

    const result = await uploadProductImage(5, file, { getToken: async () => 'clerk-token' });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/products/5/image');
    expect(init.method).toBe('POST');
    expect(init.body).toBeInstanceOf(FormData);
    expect(init.body.get('image')).toBe(file);
    // Browser must set multipart boundary itself
    expect(init.headers['Content-Type']).toBeUndefined();
    expect(init.headers.Authorization).toBe('Bearer clerk-token');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data?.product_image_url).toContain('/images/products/');
  });

  test('remove DELETEs the image endpoint (idempotent)', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ success: true }));
    await removeProductImage(5, { getToken: async () => 'tok' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/products/5/image');
    expect(init.method).toBe('DELETE');
    expect(init.headers.Authorization).toBe('Bearer tok');
  });

  test('surfaces backend rejection (e.g. >5MB) as ok:false with its message', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ success: false, message: 'Image exceeds the 5 MB size limit.' }, 400),
    );
    const file = new File(['x'], 'big.png', { type: 'image/png' });
    const result = await uploadProductImage(5, file, { getToken: async () => 'tok' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.message).toBe('Image exceeds the 5 MB size limit.');
  });
});

describe('gallery endpoints (max 5 images per product)', () => {
  test('addProductImage posts multipart "image" to /products/:id/images and returns the gallery', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: {
          product_id: 5,
          product_image_urls: ['http://x/images/products/a.webp', 'http://x/images/products/b.webp'],
          product_image_url: 'http://x/images/products/a.webp',
        },
      }),
    );
    const file = new File(['bytes'], 'foto2.png', { type: 'image/png' });

    const result = await addProductImage(5, file, { getToken: async () => 'clerk-token' });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/products/5/images');
    expect(init.method).toBe('POST');
    expect(init.body).toBeInstanceOf(FormData);
    expect(init.body.get('image')).toBe(file);
    expect(init.headers['Content-Type']).toBeUndefined();
    expect(init.headers.Authorization).toBe('Bearer clerk-token');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data?.product_image_urls).toHaveLength(2);
    expect(result.data?.product_image_url).toBe('http://x/images/products/a.webp');
  });

  test('addProductImage surfaces the 409 cap as ok:false with its message', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        { success: false, message: 'This product already has the maximum of 5 images.' },
        409,
      ),
    );
    const file = new File(['x'], 'foto6.png', { type: 'image/png' });

    const result = await addProductImage(5, file, { getToken: async () => 'tok' });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.message).toBe('This product already has the maximum of 5 images.');
  });

  test('removeProductImageByUrl DELETEs /products/:id/images?url= (URL-encoded, bearer)', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: { product_id: 5, product_image_urls: [], product_image_url: null },
      }),
    );

    const result = await removeProductImageByUrl(
      5,
      'http://x/images/products/a.webp',
      { getToken: async () => 'tok' },
    );

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      `/api/products/5/images?url=${encodeURIComponent('http://x/images/products/a.webp')}`,
    );
    expect(init.method).toBe('DELETE');
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data?.product_image_urls).toEqual([]);
  });

  test('reorderProductImages PUTs the ordered url list as JSON', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: {
          product_id: 5,
          product_image_urls: ['http://x/images/products/b.webp', 'http://x/images/products/a.webp'],
          product_image_url: 'http://x/images/products/b.webp',
        },
      }),
    );
    const urls = ['http://x/images/products/b.webp', 'http://x/images/products/a.webp'];

    const result = await reorderProductImages(5, urls, { getToken: async () => 'tok' });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/products/5/images/order');
    expect(init.method).toBe('PUT');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(JSON.parse(init.body)).toEqual({ urls });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data?.product_image_url).toBe('http://x/images/products/b.webp');
  });
});

describe('catalog deduplication, TTL cache & getProduct normalization', () => {
  test('deduplicates concurrent fetchAllProducts calls into a single HTTP request', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: [
          {
            product_id: 1,
            product_name: 'Sticker',
            product_price: '1.00',
            product_description: 'Cute',
            category: 'Otros',
            qty_available: 10,
            in_stock: true,
          },
        ],
      }),
    );

    const [a, b] = await Promise.all([fetchAllProducts(), fetchAllProducts()]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(a).toEqual(b);
    expect(a).toHaveLength(1);
  });

  test('fetchAllProducts({ useCache: true }) returns cached catalog with zero extra requests', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: [
          {
            product_id: 2,
            product_name: 'Gloss',
            product_price: '4.50',
            product_description: 'Brillo',
            category: 'Maquillaje',
            qty_available: 5,
            in_stock: true,
          },
        ],
      }),
    );

    const first = await fetchAllProducts();
    const second = await fetchAllProducts({ useCache: true });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(second).toEqual(first);
  });

  test('mutations invalidate cached catalog so next useCache read refetches', async () => {
    const initialRow = {
      product_id: 2,
      product_name: 'Gloss',
      product_price: '4.50',
      product_description: 'Brillo',
      category: 'Maquillaje',
      qty_available: 5,
      in_stock: true,
    };

    // Seed cache -> createProduct -> refetch
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ success: true, data: [initialRow] }))
      .mockResolvedValueOnce(jsonResponse({ success: true, row: initialRow }))
      .mockResolvedValueOnce(jsonResponse({ success: true, data: [initialRow] }))
      .mockResolvedValueOnce(jsonResponse({ success: true, updated_row: initialRow }))
      .mockResolvedValueOnce(jsonResponse({ success: true, data: [initialRow] }))
      .mockResolvedValueOnce(jsonResponse({ success: true }))
      .mockResolvedValueOnce(jsonResponse({ success: true, data: [initialRow] }))
      .mockResolvedValueOnce(jsonResponse({ success: true, data: { product_id: 2, product_image_urls: [] } }))
      .mockResolvedValueOnce(jsonResponse({ success: true, data: [initialRow] }));

    await fetchAllProducts();
    await createProduct({ product_name: 'X', product_price: 1, product_description: '', category: 'Otros', qty_available: 1 });
    await fetchAllProducts({ useCache: true });

    await updateProduct(2, { product_name: 'Gloss 2' });
    await fetchAllProducts({ useCache: true });

    await archiveProduct(2);
    await fetchAllProducts({ useCache: true });

    const file = new File(['bytes'], 'foto.png', { type: 'image/png' });
    await addProductImage(2, file);
    await fetchAllProducts({ useCache: true });

    expect(fetchMock).toHaveBeenCalledTimes(9);
  });

  test('getProduct normalizes ProductRow (price to string, null image to undefined)', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: {
          product_id: 5,
          product_name: 'Pin',
          product_price: 12.5,
          product_description: 'Esmaltado',
          category: 'Pines & Chapas',
          qty_available: 4,
          in_stock: true,
          product_image_url: null,
        },
      }),
    );

    const result = await getProduct(5);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.product_price).toBe('12.5');
    expect(result.data.product_image_url).toBeUndefined();
  });
});

describe('early /api/products HTML bootstrap consumption', () => {
  test('consumes window.__TOKKI_PRODUCTS_PROMISE__ once and falls back to fetch afterwards', async () => {
    window.__TOKKI_PRODUCTS_PROMISE__ = Promise.resolve({
      success: true,
      data: [
        {
          product_id: 77,
          product_name: 'Llavero Pochacco',
          product_price: '4.00',
          product_description: 'Llavero acrílico',
          category: 'Llaveros',
          qty_available: 6,
          in_stock: true,
        },
      ],
    });

    const first = await listProducts();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.data).toHaveLength(1);
    expect(first.data[0].product_name).toBe('Llavero Pochacco');
    expect(window.__TOKKI_PRODUCTS_PROMISE__).toBeUndefined();

    fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, data: [] }));
    const second = await listProducts();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(second.ok).toBe(true);
  });

  test('falls back to normal /api/products fetch when bootstrap resolves null or rejects', async () => {
    window.__TOKKI_PRODUCTS_PROMISE__ = Promise.resolve(null);
    fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, data: [] }));
    await listProducts();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    window.__TOKKI_PRODUCTS_PROMISE__ = Promise.reject(new Error('network blip'));
    fetchMock.mockResolvedValueOnce(jsonResponse({ success: true, data: [] }));
    const result = await listProducts();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.ok).toBe(true);
  });
});

describe('depleteAllStock', () => {
  test('sends POST /products/deplete-stock with Bearer token and invalidates cache on success', async () => {
    const initialRow = {
      product_id: 2,
      product_name: 'Gloss',
      product_price: '4.50',
      product_description: 'Brillo',
      category: 'Maquillaje',
      qty_available: 5,
      in_stock: true,
    };

    fetchMock
      .mockResolvedValueOnce(jsonResponse({ success: true, data: [initialRow] }))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: { updated_count: 1 },
          message: 'Stock depleted for all products.',
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: [{ ...initialRow, qty_available: 0, in_stock: false }],
        }),
      );

    await fetchAllProducts();
    const result = await depleteAllStock({ getToken: async () => 'tokki-token' });

    expect(result).toEqual({
      ok: true,
      data: { updated_count: 1 },
      message: 'Stock depleted for all products.',
      status: 200,
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/products/deplete-stock',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer tokki-token',
        }),
      }),
    );

    const refetched = await fetchAllProducts({ useCache: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(refetched[0].qty_available).toBe(0);
  });

  test('returns error and preserves catalog cache when request fails', async () => {
    const initialRow = {
      product_id: 2,
      product_name: 'Gloss',
      product_price: '4.50',
      product_description: 'Brillo',
      category: 'Maquillaje',
      qty_available: 5,
      in_stock: true,
    };

    fetchMock
      .mockResolvedValueOnce(jsonResponse({ success: true, data: [initialRow] }))
      .mockResolvedValueOnce(jsonResponse({ success: false, message: 'Forbidden' }, 403));

    await fetchAllProducts();
    const result = await depleteAllStock({ getToken: async () => 'bad-token' });

    expect(result).toEqual({
      ok: false,
      message: 'Forbidden',
      status: 403,
    });

    const cached = await fetchAllProducts({ useCache: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(cached[0].qty_available).toBe(5);
  });
});
