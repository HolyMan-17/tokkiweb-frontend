// ─── LocalStorage store — cart persistence ────────────────
// Products and orders now talk directly to the real backend via
// src/api/products.ts and src/api/orders.ts.
// This module handles client-side cart persistence across sessions.

import type { CartItem } from '../types';
import { isProductAvailable } from '../utils/stock';

const CART_KEY = 'tokki_cart_v1';

/**
 * Load cart items from localStorage.
 * Filters out structurally invalid or already-unavailable snapshots and
 * clamps quantities to the snapshot's available stock.
 */
export function loadCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return (parsed as CartItem[])
      .filter(
        i =>
          i &&
          i.product &&
          Number.isFinite(i.product.product_id) &&
          typeof i.product.product_price === 'string' &&
          Number.isInteger(i.quantity) &&
          i.quantity > 0 &&
          isProductAvailable(i.product),
      )
      .map(i => ({
        ...i,
        quantity: Math.min(i.quantity, i.product.qty_available),
      }));
  } catch {
    return [];
  }
}

/**
 * Persist cart items to localStorage.
 */
export function saveCart(items: CartItem[]): void {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
  } catch {
    /* quota / private mode — ignore */
  }
}
