import { memo, Profiler } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CartProvider, useCart, useCartActions } from './CartContext';
import { fetchAllProducts } from '../api/products';
import { loadCart } from '../store/localStore';
import { describeStockAdjustment, type StockAdjustment } from '../utils/stock';
import type { Product } from '../types';

vi.mock('../api/products', () => ({
  fetchAllProducts: vi.fn(),
}));

const mockFetchAllProducts = vi.mocked(fetchAllProducts);

const p1: Product = {
  product_id: 1,
  product_name: 'Bálsamo de Fresa',
  product_price: '3.50',
  product_description: 'Bálsamo labial hidratante.',
  qty_available: 45,
  in_stock: true,
  category: 'Maquillaje',
};

const p2: Product = {
  product_id: 2,
  product_name: 'Butterfly Gloss',
  product_price: '5.00',
  product_description: 'Gloss labial brillante.',
  qty_available: 30,
  in_stock: true,
  category: 'Maquillaje',
};

function freshProduct(product: Product, patch: Partial<Product> = {}): Product {
  return { ...product, ...patch };
}

function seedCart(items: { product: Product; quantity: number }[]) {
  window.localStorage.setItem('tokki_cart_v1', JSON.stringify(items));
}

/** Probe that renders the reconciled cart state and triggers reconcileStock. */
function ReconcileProbe({ products }: { products: Product[] }) {
  const { items, reconcileStock } = useCart();
  return (
    <div>
      <button onClick={() => reconcileStock(products)}>reconciliar</button>
      <ul>
        {items.map(i => (
          <li key={i.product.product_id}>
            {i.product.product_name} x{i.quantity}
          </li>
        ))}
      </ul>
    </div>
  );
}

async function renderProbe(products: Product[]) {
  const user = userEvent.setup();
  render(
    <CartProvider>
      <ReconcileProbe products={products} />
    </CartProvider>,
  );
  const button = await screen.findByRole('button', { name: /reconciliar/i });
  return { user, button };
}

describe('CartContext — reconcileStock', () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockFetchAllProducts.mockReset();
    mockFetchAllProducts.mockRejectedValue(new Error('offline'));
  });

  it('reduce la cantidad al stock disponible cuando el inventario bajó', async () => {
    seedCart([{ product: p1, quantity: 5 }]);
    const { user, button } = await renderProbe([
      freshProduct(p1, { qty_available: 2 }),
    ]);

    await user.click(button);

    expect(screen.getByText(`${p1.product_name} x2`)).toBeInTheDocument();
  });

  it('elimina la línea cuyo producto se quedó sin stock', async () => {
    seedCart([{ product: p1, quantity: 3 }]);
    const { user, button } = await renderProbe([
      freshProduct(p1, { qty_available: 0, in_stock: false }),
    ]);

    await user.click(button);

    expect(screen.queryByText(new RegExp(p1.product_name))).not.toBeInTheDocument();
  });

  it('elimina la línea cuyo producto ya no existe en el catálogo', async () => {
    seedCart([
      { product: p1, quantity: 1 },
      { product: p2, quantity: 2 },
    ]);
    // El catálogo fresco ya no trae p2 (archivado/borrado).
    const { user, button } = await renderProbe([freshProduct(p1)]);

    await user.click(button);

    expect(screen.getByText(`${p1.product_name} x1`)).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(p2.product_name))).not.toBeInTheDocument();
  });

  it('es un no-op cuando todas las líneas siguen vigentes', async () => {
    seedCart([
      { product: p1, quantity: 2 },
      { product: p2, quantity: 4 },
    ]);
    const { user, button } = await renderProbe([freshProduct(p1), freshProduct(p2)]);

    await user.click(button);

    expect(screen.getByText(`${p1.product_name} x2`)).toBeInTheDocument();
    expect(screen.getByText(`${p2.product_name} x4`)).toBeInTheDocument();
  });

  it('calcula total con descuento y actualiza descuentos/precios al reconciliar catálogo', async () => {
    seedCart([
      { product: p1, quantity: 2 }, // $3.50 * 2 = $7.00
    ]);

    function TotalProbe({ products }: { products: Product[] }) {
      const { total, reconcileStock } = useCart();
      return (
        <div>
          <span data-testid="cart-total">{total.toFixed(2)}</span>
          <button onClick={() => reconcileStock(products)}>reconciliar</button>
        </div>
      );
    }

    const user = userEvent.setup();
    render(
      <CartProvider>
        <TotalProbe products={[freshProduct(p1, { product_price: '10.00', discount_percent: 20 })]} />
      </CartProvider>,
    );

    expect(screen.getByTestId('cart-total')).toHaveTextContent('7.00');
    await user.click(screen.getByRole('button', { name: /reconciliar/i }));
    // 2 * ($10.00 @ 20% off = $8.00) = $16.00
    expect(screen.getByTestId('cart-total')).toHaveTextContent('16.00');
  });
});

describe('describeStockAdjustment', () => {
  it('describe un recorte de cantidad con el nuevo máximo', () => {
    const adj: StockAdjustment = {
      productId: 1,
      productName: 'Bálsamo de Fresa',
      type: 'clamped',
      previousQty: 5,
      newQty: 2,
    };
    expect(describeStockAdjustment(adj)).toBe(
      "'Bálsamo de Fresa' ahora tiene solo 2 disponibles",
    );
  });

  it('describe una línea eliminada como no disponible', () => {
    const adj: StockAdjustment = {
      productId: 2,
      productName: 'Butterfly Gloss',
      type: 'removed',
    };
    expect(describeStockAdjustment(adj)).toBe(
      "'Butterfly Gloss' ya no está disponible",
    );
  });
});

describe('CartActionsContext — render isolation', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('does not re-render memoized consumers of useCartActions when cart items change', async () => {
    const user = userEvent.setup();
    const onActionRender = vi.fn();

    const ActionOnlyCard = memo(function ActionOnlyCard() {
      const { addItem } = useCartActions();
      return (
        <button type="button" onClick={() => addItem(p1, 1)}>
          agregar-aislado
        </button>
      );
    });

    function BadgeReader() {
      const { itemCount } = useCart();
      return <span data-testid="badge-count">{itemCount}</span>;
    }

    render(
      <CartProvider>
        <BadgeReader />
        <Profiler id="action-only" onRender={onActionRender}>
          <ActionOnlyCard />
        </Profiler>
      </CartProvider>,
    );

    expect(onActionRender).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('badge-count')).toHaveTextContent('0');

    await user.click(screen.getByRole('button', { name: 'agregar-aislado' }));

    expect(screen.getByTestId('badge-count')).toHaveTextContent('1');
    expect(onActionRender).toHaveBeenCalledTimes(1);
  });
});

describe('Cart hardening — localStorage, addItem & startup sync', () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockFetchAllProducts.mockReset();
    mockFetchAllProducts.mockRejectedValue(new Error('offline'));
  });

  it('loadCart filters out depleted/unavailable snapshots and clamps quantity to stock', () => {
    window.localStorage.setItem(
      'tokki_cart_v1',
      JSON.stringify([
        { product: { ...p1, qty_available: 0, in_stock: false }, quantity: 2 },
        { product: { ...p2, qty_available: 5, in_stock: false }, quantity: 1 },
        { product: { ...p1, product_id: 3, qty_available: 2, in_stock: true }, quantity: 10 },
      ]),
    );

    const loaded = loadCart();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].product.product_id).toBe(3);
    expect(loaded[0].quantity).toBe(2);
  });

  it('addItem ignores products that are out of stock or have zero qty_available', async () => {
    const user = userEvent.setup();

    function AddProbe() {
      const { items, addItem } = useCart();
      return (
        <div>
          <span data-testid="count">{items.length}</span>
          <button type="button" onClick={() => addItem({ ...p1, qty_available: 0, in_stock: false }, 1)}>
            add-zero
          </button>
          <button type="button" onClick={() => addItem({ ...p2, qty_available: 5, in_stock: false }, 1)}>
            add-out
          </button>
          <button type="button" onClick={() => addItem(p1, 0)}>
            add-invalid-qty
          </button>
        </div>
      );
    }

    render(
      <CartProvider>
        <AddProbe />
      </CartProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'add-zero' }));
    await user.click(screen.getByRole('button', { name: 'add-out' }));
    await user.click(screen.getByRole('button', { name: 'add-invalid-qty' }));

    expect(screen.getByTestId('count')).toHaveTextContent('0');
  });

  it('automatically reconciles persisted items on mount and purges depleted stock from localStorage', async () => {
    seedCart([{ product: p1, quantity: 3 }]);
    mockFetchAllProducts.mockResolvedValueOnce([
      freshProduct(p1, { qty_available: 0, in_stock: false }),
    ]);

    function SyncProbe() {
      const { itemCount, stockChanges } = useCart();
      return (
        <div>
          <span data-testid="badge">{itemCount}</span>
          <span data-testid="changes">{stockChanges.map(c => c.type).join(',')}</span>
        </div>
      );
    }

    render(
      <CartProvider>
        <SyncProbe />
      </CartProvider>,
    );

    expect(await screen.findByText('removed')).toBeInTheDocument();
    expect(screen.getByTestId('badge')).toHaveTextContent('0');
    expect(mockFetchAllProducts).toHaveBeenCalledWith();
    expect(JSON.parse(window.localStorage.getItem('tokki_cart_v1') ?? '[]')).toEqual([]);
  });
});
