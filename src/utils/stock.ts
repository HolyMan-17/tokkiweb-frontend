// ─── Stock availability & reconciliation utilities ────────────────────
import type { Product } from '../types';

export type StockAdjustmentType = 'clamped' | 'removed';

export interface StockAdjustment {
  productId: number;
  productName: string;
  type: StockAdjustmentType;
  previousQty?: number;
  newQty?: number;
}

/** True when a product is actively in stock and has positive available quantity. */
export function isProductAvailable(
  product: Pick<Product, 'in_stock' | 'qty_available'>,
): boolean {
  return Boolean(product.in_stock) && product.qty_available > 0;
}

/** Filters a product list down to storefront-available items, preserving order. */
export function filterAvailableProducts(products: readonly Product[]): Product[] {
  return products.filter(isProductAvailable);
}

/** Spanish, user-facing description of a single cart adjustment. */
export function describeStockAdjustment(a: StockAdjustment): string {
  if (a.type === 'clamped') {
    return `'${a.productName}' ahora tiene solo ${a.newQty} disponible${a.newQty === 1 ? '' : 's'}`;
  }
  return `'${a.productName}' ya no está disponible`;
}
