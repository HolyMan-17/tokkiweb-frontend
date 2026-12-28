/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import type { Product, CartItem } from '../types';
import { fetchAllProducts } from '../api/products';
import { loadCart, saveCart } from '../store/localStore';
import { getEffectivePriceCents } from '../utils/pricing';
import {
  computeStockReconciliation,
  isProductAvailable,
  mergeStockAdjustments,
  type StockAdjustment,
  type StockAdjustmentType,
} from '../utils/stock';

export type { StockAdjustment, StockAdjustmentType };

interface CartActionsContextType {
  addItem: (product: Product, qty?: number) => void;
  updateQuantity: (productId: number, qty: number) => void;
  removeItem: (productId: number) => void;
  clearCart: () => void;
}

interface CartContextType extends CartActionsContextType {
  items: CartItem[];
  itemCount: number;
  total: number;
  stockChanges: StockAdjustment[];
  dismissStockChanges: () => void;
  reconcileStock: (products: Product[]) => StockAdjustment[];
  syncStock: () => Promise<StockAdjustment[]>;
}

const CartContext = createContext<CartContextType | null>(null);
const CartActionsContext = createContext<CartActionsContextType | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(loadCart);
  const [stockChanges, setStockChanges] = useState<StockAdjustment[]>([]);
  const itemsRef = useRef<CartItem[]>(items);
  const syncPromiseRef = useRef<Promise<StockAdjustment[]> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Keep ref in sync and persist every cart change to localStorage.
  useEffect(() => {
    itemsRef.current = items;
    saveCart(items);
  }, [items]);

  const addItem = useCallback((product: Product, qty = 1) => {
    if (!isProductAvailable(product) || qty <= 0) return;
    setItems(prev => {
      const existing = prev.find(i => i.product.product_id === product.product_id);
      if (existing) {
        const newQty = Math.min(existing.quantity + qty, product.qty_available);
        return prev.map(i =>
          i.product.product_id === product.product_id
            ? { ...i, product, quantity: newQty }
            : i
        );
      }
      return [...prev, { product, quantity: Math.min(qty, product.qty_available) }];
    });
  }, []);

  const updateQuantity = useCallback((productId: number, qty: number) => {
    if (qty <= 0) {
      setItems(prev => prev.filter(i => i.product.product_id !== productId));
      return;
    }
    setItems(prev =>
      prev.map(i =>
        i.product.product_id === productId
          ? { ...i, quantity: Math.min(qty, i.product.qty_available) }
          : i
      ),
    );
  }, []);

  const removeItem = useCallback((productId: number) => {
    setItems(prev => prev.filter(i => i.product.product_id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    itemsRef.current = [];
    setItems([]);
    setStockChanges([]);
  }, []);

  const dismissStockChanges = useCallback(() => {
    setStockChanges([]);
  }, []);

  // Reconciles every cart line against fresh catalog data in ONE state
  // update: clamps quantities down to real stock and drops lines whose
  // product is gone or out of stock. Uses itemsRef for a stable identity.
  const reconcileStock = useCallback((products: Product[]): StockAdjustment[] => {
    const { nextItems, adjustments, changed } = computeStockReconciliation(
      itemsRef.current,
      products,
    );
    if (changed) {
      itemsRef.current = nextItems;
      if (mountedRef.current) {
        setItems(nextItems);
      } else {
        saveCart(nextItems);
      }
    }
    if (adjustments.length > 0 && mountedRef.current) {
      setStockChanges(prev => mergeStockAdjustments(prev, adjustments));
    }
    return adjustments;
  }, []);

  // Always hits uncached live stock and deduplicates concurrent in-flight syncs.
  const syncStock = useCallback(async (): Promise<StockAdjustment[]> => {
    if (itemsRef.current.length === 0) return [];
    if (syncPromiseRef.current) return syncPromiseRef.current;

    const promise = fetchAllProducts()
      .then(products => reconcileStock(products))
      .finally(() => {
        syncPromiseRef.current = null;
      });

    syncPromiseRef.current = promise;
    return promise;
  }, [reconcileStock]);

  // Automatically reconcile persisted localStorage cart items on app load so
  // depleted items disappear from state, localStorage, and the nav badge right away.
  useEffect(() => {
    if (itemsRef.current.length === 0) return;
    syncStock().catch(() => {});
  }, [syncStock]);

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const total =
    items.reduce(
      (sum, i) => sum + getEffectivePriceCents(i.product) * i.quantity,
      0,
    ) / 100;

  const actionsValue = useMemo<CartActionsContextType>(
    () => ({
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [addItem, updateQuantity, removeItem, clearCart],
  );

  const contextValue = useMemo<CartContextType>(
    () => ({
      items,
      itemCount,
      total,
      stockChanges,
      dismissStockChanges,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      reconcileStock,
      syncStock,
    }),
    [
      items,
      itemCount,
      total,
      stockChanges,
      dismissStockChanges,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      reconcileStock,
      syncStock,
    ],
  );

  return (
    <CartActionsContext.Provider value={actionsValue}>
      <CartContext.Provider value={contextValue}>
        {children}
      </CartContext.Provider>
    </CartActionsContext.Provider>
  );
}

export function useCart(): CartContextType {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within a CartProvider');
  return ctx;
}

export function useCartActions(): CartActionsContextType {
  const ctx = useContext(CartActionsContext);
  if (!ctx) throw new Error('useCartActions must be used within a CartProvider');
  return ctx;
}
