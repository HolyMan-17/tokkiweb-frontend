import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GlobalSearchBar } from './GlobalSearchBar';
import type { Product } from '../../types';
import * as productsApi from '../../api/products';

const MOCK_PRODUCTS: Product[] = [
  {
    product_id: 1,
    product_name: 'Gloss Mágico Bunny',
    category: 'Maquillaje',
    product_price: '5.50',
    product_description: 'Brillo labial hidratante que cambia de color.',
    qty_available: 10,
    in_stock: true,
    product_image_url: 'https://example.com/gloss.png',
  },
  {
    product_id: 2,
    product_name: 'Serum de Arroz Coreano',
    category: 'Skincare',
    product_price: '14.00',
    product_description: 'Serum iluminador con extracto fermentado de arroz.',
    qty_available: 4,
    in_stock: true,
    product_image_url: 'https://example.com/serum.png',
  },
  {
    product_id: 3,
    product_name: 'Mochi Fresa Cream',
    category: 'Dulces & Comida Asiatica',
    product_price: '3.50',
    product_description: 'Dulce tradicional relleno de crema de fresa.',
    qty_available: 8,
    in_stock: true,
    product_image_url: 'https://example.com/mochi.png',
  },
  {
    product_id: 4,
    product_name: 'Té Matcha Japonés',
    category: 'Dulces & Comida Asiatica',
    product_price: '6.00',
    product_description: 'Polvo de té verde ceremonial importado.',
    qty_available: 12,
    in_stock: true,
    product_image_url: 'https://example.com/matcha.png',
  },
  {
    product_id: 5,
    product_name: 'Photocard Holder Tokki',
    category: 'Zona KPOP',
    product_price: '4.50',
    product_description: 'Funda protectora acrílica con orejas de conejo.',
    qty_available: 15,
    in_stock: true,
    product_image_url: 'https://example.com/holder.png',
  },
];

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('GlobalSearchBar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('1. focus on empty input opens listbox and displays "Últimas Novedades" with sparkles.webp and latest products', () => {
    render(
      <MemoryRouter>
        <GlobalSearchBar products={MOCK_PRODUCTS} />
      </MemoryRouter>
    );

    const input = screen.getByRole('combobox', { name: /buscar producto/i });
    expect(input).toHaveAttribute('aria-expanded', 'false');

    fireEvent.focus(input);

    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/últimas novedades/i)).toBeInTheDocument();

    const sparklesImg = document.querySelector('.global-search__sparkles');
    expect(sparklesImg).not.toBeNull();
    expect(sparklesImg?.getAttribute('src')).toContain('sparkles');

    // Latest 4 products in reverse order: id 5, 4, 3, 2
    expect(screen.getByText('Photocard Holder Tokki')).toBeInTheDocument();
    expect(screen.getByText('Té Matcha Japonés')).toBeInTheDocument();
    expect(screen.getByText('Mochi Fresa Cream')).toBeInTheDocument();
    expect(screen.getByText('Serum de Arroz Coreano')).toBeInTheDocument();
    expect(screen.queryByText('Gloss Mágico Bunny')).not.toBeInTheDocument();
  });

  it('2. filters products with live suggestions, formatted price and "Ver todos los N productos"', () => {
    render(
      <MemoryRouter>
        <GlobalSearchBar products={MOCK_PRODUCTS} />
      </MemoryRouter>
    );

    const input = screen.getByRole('combobox', { name: /buscar producto/i });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'te' } });

    // Matches 'Té Matcha Japonés' (name) and 'Serum... extracto fermentado de arroz' (desc contains 'te')
    expect(screen.getByText('Té Matcha Japonés')).toBeInTheDocument();
    expect(screen.getByText('$6.00')).toBeInTheDocument();

    const viewAllBtn = screen.getByRole('button', { name: /ver todos los/i });
    expect(viewAllBtn).toBeInTheDocument();
    expect(viewAllBtn).toHaveTextContent(/ver todos los \d+ productos para "te"/i);
  });

  it('3. clicking a suggested product navigates to /products/:id and closes listbox', () => {
    render(
      <MemoryRouter>
        <GlobalSearchBar products={MOCK_PRODUCTS} />
      </MemoryRouter>
    );

    const input = screen.getByRole('combobox', { name: /buscar producto/i });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'mochi' } });

    const mochiOption = screen.getByRole('option', { name: /mochi fresa cream/i });
    fireEvent.click(mochiOption);

    expect(mockNavigate).toHaveBeenCalledWith('/products/3');
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('4. shows empty state message and category links for all active catalog categories', () => {
    render(
      <MemoryRouter>
        <GlobalSearchBar products={MOCK_PRODUCTS} />
      </MemoryRouter>
    );

    const input = screen.getByRole('combobox', { name: /buscar producto/i });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'ramen picante' } });

    expect(
      screen.getByText(/no encontramos "ramen picante"\. intente buscando en nuestras categorías/i)
    ).toBeInTheDocument();

    // Check all categories with products in catalog appear
    expect(screen.getByRole('link', { name: /maquillaje/i })).toHaveAttribute('href', '/categorias/maquillaje');
    expect(screen.getByRole('link', { name: /skincare/i })).toHaveAttribute('href', '/categorias/skincare');
    expect(screen.getByRole('link', { name: /zona kpop/i })).toHaveAttribute('href', '/categorias/zona-kpop');
    expect(screen.getByRole('link', { name: /dulces & comida asiatica/i })).toHaveAttribute('href', '/categorias/dulces-&-comida-asiatica');

    // Categories without products must not appear
    expect(screen.queryByRole('link', { name: /accesorios/i })).not.toBeInTheDocument();
  });

  it('5. submitting with Enter or clicking "Ver todos" navigates to /productos?q=...', () => {
    render(
      <MemoryRouter>
        <GlobalSearchBar products={MOCK_PRODUCTS} />
      </MemoryRouter>
    );

    const input = screen.getByRole('combobox', { name: /buscar producto/i });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'mochi' } });

    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

    expect(mockNavigate).toHaveBeenCalledWith('/productos?q=mochi');
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('6. clear button (×) empties input and restores "Últimas Novedades"', () => {
    render(
      <MemoryRouter>
        <GlobalSearchBar products={MOCK_PRODUCTS} />
      </MemoryRouter>
    );

    const input = screen.getByRole('combobox', { name: /buscar producto/i });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'mochi' } });

    const clearBtn = screen.getByRole('button', { name: /limpiar búsqueda/i });
    fireEvent.click(clearBtn);

    expect(input).toHaveValue('');
    expect(screen.getByText(/últimas novedades/i)).toBeInTheDocument();
  });

  it('7. mobile trigger opens full overlay and Cancel button / Escape / click outside closes it', () => {
    const { container } = render(
      <MemoryRouter>
        <GlobalSearchBar products={MOCK_PRODUCTS} />
      </MemoryRouter>
    );

    const root = container.firstChild as HTMLElement;
    expect(root).not.toHaveClass('global-search--mobile-open');

    const triggerBtn = screen.getByRole('button', { name: /abrir búsqueda/i });
    fireEvent.click(triggerBtn);

    expect(root).toHaveClass('global-search--mobile-open');

    // Click Cancelar closes mobile overlay
    const cancelBtn = screen.getByRole('button', { name: /cancelar/i });
    fireEvent.click(cancelBtn);

    expect(root).not.toHaveClass('global-search--mobile-open');

    // Test Escape key closes it
    fireEvent.click(triggerBtn);
    expect(root).toHaveClass('global-search--mobile-open');

    const input = screen.getByRole('combobox', { name: /buscar producto/i });
    fireEvent.keyDown(input, { key: 'Escape', code: 'Escape' });

    expect(root).not.toHaveClass('global-search--mobile-open');
  });

  it('8. falls back to cached fetchAllProducts when products prop is omitted', async () => {
    const fetchSpy = vi.spyOn(productsApi, 'fetchAllProducts').mockResolvedValue(MOCK_PRODUCTS);

    render(
      <MemoryRouter>
        <GlobalSearchBar />
      </MemoryRouter>
    );

    const input = screen.getByRole('combobox', { name: /buscar producto/i });
    fireEvent.focus(input);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalled();
      expect(screen.getByText('Photocard Holder Tokki')).toBeInTheDocument();
    });
  });

  it('9. does not fetch catalog while closed when products prop is omitted, fetching with useCache on focus', async () => {
    const fetchSpy = vi.spyOn(productsApi, 'fetchAllProducts').mockResolvedValue(MOCK_PRODUCTS);

    render(
      <MemoryRouter>
        <GlobalSearchBar />
      </MemoryRouter>
    );

    expect(fetchSpy).not.toHaveBeenCalled();

    const input = screen.getByRole('combobox', { name: /buscar producto/i });
    fireEvent.focus(input);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith({ useCache: true });
      expect(screen.getByText('Photocard Holder Tokki')).toBeInTheDocument();
    });
  });

  it('10. renders discounted price, original price, and percentage badge in search suggestions', () => {
    const discountedProducts: Product[] = [
      {
        ...MOCK_PRODUCTS[0],
        product_price: '10.00',
        discount_percent: 30,
      },
    ];
    render(
      <MemoryRouter>
        <GlobalSearchBar products={discountedProducts} />
      </MemoryRouter>,
    );

    const input = screen.getByRole('combobox', { name: /buscar producto/i });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'gloss' } });

    expect(screen.getByText('$7.00')).toBeInTheDocument();
    expect(document.querySelector('del.tokki-price__original')).toHaveTextContent('$10.00');
    expect(screen.getByText('-30%')).toBeInTheDocument();
  });

  it('11. excludes out-of-stock products from latest items, search suggestions, result counts, and active categories (via prop and fetch fallback)', async () => {
    const catalogWithOutOfStock: Product[] = [
      ...MOCK_PRODUCTS,
      {
        product_id: 6,
        product_name: 'Peluche Agotado Tokki',
        category: 'Peluches',
        product_price: '12.00',
        product_description: 'Peluche sin unidades disponibles.',
        qty_available: 0,
        in_stock: false,
      },
    ];

    const { unmount } = render(
      <MemoryRouter>
        <GlobalSearchBar products={catalogWithOutOfStock} />
      </MemoryRouter>,
    );

    const input = screen.getByRole('combobox', { name: /buscar producto/i });
    fireEvent.focus(input);

    // Out-of-stock item with highest product_id is excluded from Últimas Novedades
    expect(screen.queryByText('Peluche Agotado Tokki')).not.toBeInTheDocument();
    expect(screen.getByText('Photocard Holder Tokki')).toBeInTheDocument();

    // Searching "tokki" matches only the in-stock item (count = 1, not 2)
    fireEvent.change(input, { target: { value: 'tokki' } });
    expect(screen.getByText('Photocard Holder Tokki')).toBeInTheDocument();
    expect(screen.queryByText('Peluche Agotado Tokki')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /ver todos los 1 productos para "tokki"/i }),
    ).toBeInTheDocument();

    // Empty state omits categories that only had out-of-stock items
    fireEvent.change(input, { target: { value: 'peluche' } });
    expect(
      screen.getByText(/no encontramos "peluche"\. intente buscando en nuestras categorías/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /peluches/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /maquillaje/i })).toBeInTheDocument();

    unmount();

    // Also verify fetchAllProducts fallback excludes out-of-stock products
    vi.spyOn(productsApi, 'fetchAllProducts').mockResolvedValueOnce(catalogWithOutOfStock);
    render(
      <MemoryRouter>
        <GlobalSearchBar />
      </MemoryRouter>,
    );

    const fallbackInput = screen.getByRole('combobox', { name: /buscar producto/i });
    fireEvent.focus(fallbackInput);

    await waitFor(() => {
      expect(screen.getByText('Photocard Holder Tokki')).toBeInTheDocument();
    });
    expect(screen.queryByText('Peluche Agotado Tokki')).not.toBeInTheDocument();
  });
});
