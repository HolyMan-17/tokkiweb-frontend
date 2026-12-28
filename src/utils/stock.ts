// ─── Stock availability & reconciliation utilities ────────────────────
import type { CartItem, Product } from '../types';
import { normalizeDiscountPercent } from './pricing';

export type StockAdjustmentType = 'clamped' | 'removed';

export interface StockAdjustment {
  productId: number;
  productName: string;
  type: StockAdjustmentType;
  previousQty?: number;
  newQty?: number;
}

export interface StockReconciliationResult {
  nextItems: CartItem[];
  adjustments: StockAdjustment[];
  changed: boolean;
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

/** Reconciles persisted cart items against a fresh catalog snapshot. */
export function computeStockReconciliation(
  items: readonly CartItem[],
  products: readonly Product[],
): StockReconciliationResult {
  const byId = new Map(products.map(p => [p.product_id, p]));
  const adjustments: StockAdjustment[] = [];
  let changed = false;
  const nextItems: CartItem[] = [];

  for (const item of items) {
    const { product, quantity } = item;
    const { product_id, product_name } = product;
    const fresh = byId.get(product_id);
    if (!fresh || !isProductAvailable(fresh)) {
      adjustments.push({
        productId: product_id,
        productName: product_name,
        type: 'removed',
      });
      changed = true;
      continue;
    }
    if (quantity > fresh.qty_available) {
      adjustments.push({
        productId: product_id,
        productName: product_name,
        type: 'clamped',
        previousQty: quantity,
        newQty: fresh.qty_available,
      });
      nextItems.push({ ...item, product: fresh, quantity: fresh.qty_available });
      changed = true;
      continue;
    }
    const snapshotChanged =
      fresh.product_price !== product.product_price ||
      normalizeDiscountPercent(fresh.discount_percent) !==
        normalizeDiscountPercent(product.discount_percent) ||
      fresh.qty_available !== product.qty_available ||
      fresh.product_name !== product.product_name;
    if (snapshotChanged) {
      nextItems.push({ ...item, product: fresh });
      changed = true;
      continue;
    }
    nextItems.push(item);
  }

  return { nextItems, adjustments, changed };
}

/** Merges stock adjustments by productId so repeated syncs never duplicate notice rows. */
export function mergeStockAdjustments(
  prev: readonly StockAdjustment[],
  incoming: readonly StockAdjustment[],
): StockAdjustment[] {
  if (incoming.length === 0) return prev.slice();
  const byId = new Map<number, StockAdjustment>();
  for (const adj of prev) byId.set(adj.productId, adj);
  for (const adj of incoming) byId.set(adj.productId, adj);
  return Array.from(byId.values());
}

/** Spanish, user-facing description of a single cart adjustment. */
export function describeStockAdjustment(a: StockAdjustment): string {
  if (a.type === 'clamped') {
    return `'${a.productName}' ahora tiene solo ${a.newQty} disponible${a.newQty === 1 ? '' : 's'}`;
  }
  return `'${a.productName}' ya no está disponible`;
}
