import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import CartPage from './CartPage';
import { CartProvider } from '../../context/CartContext';
import { fetchAllProducts } from '../../api/products';
import type { Product } from '../../types';

vi.mock('../../api/products', () => ({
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

const p3: Product = {
  product_id: 3,
  product_name: 'Sombras Pastel',
  product_price: '7.50',
  product_description: 'Paleta de sombras pastel.',
  qty_available: 12,
  in_stock: true,
  category: 'Maquillaje',
};

function freshCatalog(): Product[] {
  return [
    // p1 bajó de stock a 2 unidades; p2 ya no existe en el catálogo.
    { ...p1, qty_available: 2 },
    p3,
  ];
}

function seedCart() {
  window.localStorage.setItem(
    'tokki_cart_v1',
    JSON.stringify([
      { product: p1, quantity: 5 },
      { product: p2, quantity: 1 },
    ]),
  );
}

function renderPage(initialEntry = '/cart') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <CartProvider>
        <CartPage />
      </CartProvider>
    </MemoryRouter>,
  );
}

describe('CartPage — reconciliación de stock al montar', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    mockFetchAllProducts.mockResolvedValue(freshCatalog());
  });

  it('muestra un aviso con los productos ajustados y las cantidades nuevas', async () => {
    seedCart();
    renderPage();

    expect(await screen.findByRole('status')).toHaveTextContent(
      /Ajustamos tu carrito/i,
    );
    expect(screen.getByText(/ahora tiene solo 2 disponibles/i)).toBeInTheDocument();
  });

  it('elimina del carrito la línea cuyo producto ya no existe', async () => {
    seedCart();
    renderPage();

    await screen.findByRole('status');
    expect(screen.getByText(/ya no está disponible/i)).toBeInTheDocument();
    expect(screen.queryByText(p2.product_name)).not.toBeInTheDocument();
    expect(screen.getByText(p1.product_name)).toBeInTheDocument();
  });

  it('no muestra ningún aviso cuando el stock sigue vigente', async () => {
    window.localStorage.setItem(
      'tokki_cart_v1',
      JSON.stringify([{ product: p1, quantity: 1 }]),
    );
    renderPage();

    // Espera a que la reconciliación (best-effort) termine.
    await screen.findByText('Mi Carrito');
    expect(mockFetchAllProducts).toHaveBeenCalledWith();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByText(p1.product_name)).toBeInTheDocument();
  });

  it('vacía el carrito, limpia localStorage y muestra StockNotice cuando todos los artículos se agotaron', async () => {
    window.localStorage.setItem(
      'tokki_cart_v1',
      JSON.stringify([
        { product: p1, quantity: 2 },
        { product: p2, quantity: 1 },
      ]),
    );
    mockFetchAllProducts.mockResolvedValue([
      { ...p1, qty_available: 0, in_stock: false },
      { ...p2, qty_available: 0, in_stock: false },
    ]);

    renderPage();

    expect(await screen.findByText('Tu carrito está vacío')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/Ajustamos tu carrito/i);
    expect(screen.getByText(new RegExp(`${p1.product_name}.*ya no está disponible`, 'i'))).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`${p2.product_name}.*ya no está disponible`, 'i'))).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem('tokki_cart_v1') ?? '[]')).toEqual([]);
  });
});

describe('CartPage — aviso de costos de envío', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    mockFetchAllProducts.mockResolvedValue([p1]);
  });

  it('muestra en el resumen que Delivery y Envío Nacional se cotizan aparte', async () => {
    window.localStorage.setItem(
      'tokki_cart_v1',
      JSON.stringify([{ product: p1, quantity: 1 }]),
    );
    const { container } = renderPage();

    await screen.findByText('Mi Carrito');
    const note = screen.getByRole('note');
    expect(note).toHaveTextContent(/no est[aá]n incluidos/i);
    expect(container.querySelector('.cart-summary')).toContainElement(note);
  });

  it('no muestra el aviso cuando el carrito está vacío', async () => {
    renderPage();
    await screen.findByText('Tu carrito está vacío');
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('muestra precio rebajado, precio original tachado y subtotal con descuento en productos rebajados', async () => {
    const discounted = { ...p1, product_price: '10.00', discount_percent: 20 };
    mockFetchAllProducts.mockResolvedValue([discounted]);
    window.localStorage.setItem(
      'tokki_cart_v1',
      JSON.stringify([{ product: discounted, quantity: 2 }]),
    );

    const { container } = renderPage();

    await screen.findByText('Mi Carrito');
    expect(screen.getByText('$8.00')).toBeInTheDocument();
    expect(container.querySelector('del.tokki-price__original')).toHaveTextContent('$10.00');
    expect(screen.getByText('-20%')).toBeInTheDocument();
    expect(screen.getAllByText('$16.00')).toHaveLength(2); // line total + summary subtotal
  });
});
