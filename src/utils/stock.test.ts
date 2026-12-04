import { describe, it, expect } from 'vitest';
import type { Product } from '../types';
import {
  describeStockAdjustment,
  filterAvailableProducts,
  isProductAvailable,
} from './stock';

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    product_id: 1,
    product_name: 'Gloss Fresa',
    product_price: '5.00',
    product_description: 'Brillo labial kawaii',
    category: 'Maquillaje',
    qty_available: 10,
    in_stock: true,
    ...overrides,
  };
}

describe('isProductAvailable', () => {
  it('returns true only when in_stock is true and qty_available > 0', () => {
    expect(isProductAvailable(makeProduct({ in_stock: true, qty_available: 1 }))).toBe(true);
    expect(isProductAvailable(makeProduct({ in_stock: true, qty_available: 15 }))).toBe(true);
  });

  it('returns false for out-of-stock, zero, negative, or mismatched stock flags', () => {
    expect(isProductAvailable(makeProduct({ in_stock: false, qty_available: 0 }))).toBe(false);
    expect(isProductAvailable(makeProduct({ in_stock: true, qty_available: 0 }))).toBe(false);
    expect(isProductAvailable(makeProduct({ in_stock: false, qty_available: 5 }))).toBe(false);
    expect(isProductAvailable(makeProduct({ in_stock: true, qty_available: -2 }))).toBe(false);
  });
});

describe('filterAvailableProducts', () => {
  it('returns only available products preserving input order', () => {
    const first = makeProduct({ product_id: 10, product_name: 'Disponible 1', in_stock: true, qty_available: 3 });
    const outZero = makeProduct({ product_id: 11, product_name: 'Agotado', in_stock: false, qty_available: 0 });
    const outFlagMismatch = makeProduct({ product_id: 12, product_name: 'Desfase', in_stock: true, qty_available: 0 });
    const outFalseFlag = makeProduct({ product_id: 13, product_name: 'Falso Flag', in_stock: false, qty_available: 4 });
    const second = makeProduct({ product_id: 14, product_name: 'Disponible 2', in_stock: true, qty_available: 8 });

    expect(
      filterAvailableProducts([first, outZero, outFlagMismatch, outFalseFlag, second]),
    ).toEqual([first, second]);
  });

  it('returns an empty array for empty input', () => {
    expect(filterAvailableProducts([])).toEqual([]);
  });
});

describe('describeStockAdjustment', () => {
  it('formats clamped messages for singular and plural quantities', () => {
    expect(
      describeStockAdjustment({
        productId: 1,
        productName: 'Gloss',
        type: 'clamped',
        previousQty: 3,
        newQty: 1,
      }),
    ).toBe("'Gloss' ahora tiene solo 1 disponible");

    expect(
      describeStockAdjustment({
        productId: 1,
        productName: 'Gloss',
        type: 'clamped',
        previousQty: 5,
        newQty: 2,
      }),
    ).toBe("'Gloss' ahora tiene solo 2 disponibles");
  });

  it('formats removed messages', () => {
    expect(
      describeStockAdjustment({
        productId: 2,
        productName: 'Mochi',
        type: 'removed',
      }),
    ).toBe("'Mochi' ya no está disponible");
  });
});
