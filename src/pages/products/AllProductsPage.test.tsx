import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import AllProductsPage from './AllProductsPage';
import type { Product } from '../../types';

const MOCK_PRODUCTS: Product[] = [
  {
    product_id: 1,
    product_name: 'Mochi Fresa Cream',
    category: 'Dulces & Comida Asiatica',
    product_price: '3.50',
    product_description: 'Delicioso mochi tradicional relleno',
    qty_available: 10,
    in_stock: true,
    product_image_url: 'https://example.com/mochi.jpg',
  },
  {
    product_id: 2,
    product_name: 'Bálsamo Labial Bunny',
    category: 'Maquillaje',
    product_price: '5.00',
    product_description: 'Hidratante con aroma a fresa',
    qty_available: 5,
    in_stock: true,
    product_image_url: 'https://example.com/balsamo.jpg',
  },
  {
    product_id: 3,
    product_name: 'Peluche Conejito Rosa',
    category: 'Peluches',
    product_price: '15.00',
    product_description: 'Peluche suave y esponjoso',
    qty_available: 0,
    in_stock: false,
    product_image_url: 'https://example.com/peluche.jpg',
  },
];

vi.mock('../../api/products', () => ({
  fetchAllProducts: vi.fn().mockImplementation(() => Promise.resolve(MOCK_PRODUCTS)),
}));

vi.mock('../../context/CartContext', () => ({
  useCart: () => ({
    items: [],
    itemCount: 0,
    addItem: vi.fn(),
    removeItem: vi.fn(),
    updateQuantity: vi.fn(),
    clearCart: vi.fn(),
    totalCount: 0,
    totalPrice: 0,
  }),
  useCartActions: () => ({
    addItem: vi.fn(),
    removeItem: vi.fn(),
    updateQuantity: vi.fn(),
    clearCart: vi.fn(),
  }),
}));

describe('AllProductsPage — orden "Más recientes" (default)', () => {
  it('muestra primero el producto disponible con mayor product_id y oculta los agotados', async () => {
    render(
      <MemoryRouter initialEntries={['/productos']}>
        <Routes>
          <Route path="/productos" element={<AllProductsPage />} />
        </Routes>
      </MemoryRouter>
    );

    const select = await screen.findByRole('combobox', { name: 'Ordenar productos' });
    expect(select).toHaveValue('recent');

    const nuevos = await screen.findAllByText('Bálsamo Labial Bunny');
    const viejos = await screen.findAllByText('Mochi Fresa Cream');
    expect(nuevos.length).toBeGreaterThan(0);
    expect(viejos.length).toBeGreaterThan(0);
    expect(screen.queryByText('Peluche Conejito Rosa')).not.toBeInTheDocument();

    // En el DOM, el disponible más nuevo (id 2) debe aparecer ANTES que el más viejo (id 1).
    expect(nuevos[0].compareDocumentPosition(viejos[0])).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
  });
});

describe('AllProductsPage — URL ?q= sync y filtro de agotados', () => {
  it('pre-populates search query and filters products when loaded with ?q=mochi', async () => {
    render(
      <MemoryRouter initialEntries={['/productos?q=mochi']}>
        <Routes>
          <Route path="/productos" element={<AllProductsPage />} />
        </Routes>
      </MemoryRouter>
    );

    // Wait for product card to appear
    expect(await screen.findByText('Mochi Fresa Cream')).toBeInTheDocument();
    expect(screen.queryByText('Bálsamo Labial Bunny')).not.toBeInTheDocument();
    expect(screen.queryByText('Peluche Conejito Rosa')).not.toBeInTheDocument();

    const searchInput = screen.getByRole('textbox', { name: /buscar por nombre o descripción/i });
    expect(searchInput).toHaveValue('mochi');
  });

  it('handles case-insensitive and diacritic-insensitive query from URL like ?q=balsamo', async () => {
    render(
      <MemoryRouter initialEntries={['/productos?q=balsamo']}>
        <Routes>
          <Route path="/productos" element={<AllProductsPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('Bálsamo Labial Bunny')).toBeInTheDocument();
    expect(screen.queryByText('Mochi Fresa Cream')).not.toBeInTheDocument();
  });

  it('no muestra productos agotados aunque coincidan con ?q=peluche', async () => {
    render(
      <MemoryRouter initialEntries={['/productos?q=peluche']}>
        <Routes>
          <Route path="/productos" element={<AllProductsPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('No encontramos productos')).toBeInTheDocument();
    expect(screen.queryByText('Peluche Conejito Rosa')).not.toBeInTheDocument();
    expect(screen.getByText('Mostrando 0 de 2 productos')).toBeInTheDocument();
  });

  it('renders only available products and omits stock filter buttons when no query parameter is present', async () => {
    render(
      <MemoryRouter initialEntries={['/productos']}>
        <Routes>
          <Route path="/productos" element={<AllProductsPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('Mochi Fresa Cream')).toBeInTheDocument();
    expect(screen.getByText('Bálsamo Labial Bunny')).toBeInTheDocument();
    expect(screen.queryByText('Peluche Conejito Rosa')).not.toBeInTheDocument();
    expect(screen.getByText('2 productos')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'En stock ✓' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Todos' })).not.toBeInTheDocument();
  });

  it('updates the filter and clears query when clear button is clicked', async () => {
    render(
      <MemoryRouter initialEntries={['/productos?q=mochi']}>
        <Routes>
          <Route path="/productos" element={<AllProductsPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('Mochi Fresa Cream')).toBeInTheDocument();
    expect(screen.queryByText('Bálsamo Labial Bunny')).not.toBeInTheDocument();

    const clearBtn = screen.getByRole('button', { name: /limpiar búsqueda/i });
    fireEvent.click(clearBtn);

    expect(screen.getByText('Mochi Fresa Cream')).toBeInTheDocument();
    expect(screen.getByText('Bálsamo Labial Bunny')).toBeInTheDocument();
    expect(screen.queryByText('Peluche Conejito Rosa')).not.toBeInTheDocument();
  });
});
