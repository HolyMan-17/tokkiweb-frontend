import { lazy } from 'react';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import CatalogPage from './CatalogPage';

vi.mock('../../events/registry', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../events/registry')>();
  return {
    ...actual,
    resolveActiveEventSurfaces: vi.fn(actual.resolveActiveEventSurfaces),
  };
});

vi.mock('../../api/products', () => ({
  fetchAllProducts: vi.fn().mockResolvedValue([
    {
      product_id: 1,
      product_name: 'Mochi de Fresa',
      category: 'Dulces Asiáticos',
      product_price: '3.50',
      product_description: 'Delicioso mochi tradicional',
      qty_available: 10,
      in_stock: true,
      product_image_url: 'https://example.com/mochi.jpg',
    },
  ]),
}));

vi.mock('../../api/settings', () => {
  const DEFAULT_SITE_SETTINGS = {
    active_event: null,
    event_surfaces: { notice: true, hero: false },
  };
  return {
    DEFAULT_SITE_SETTINGS,
    fetchSiteSettings: vi.fn().mockResolvedValue(DEFAULT_SITE_SETTINGS),
    getCachedSiteSettings: vi.fn(() => null),
  };
});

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

describe('CatalogPage — footer and social links', () => {
  it('renders footer with 2026 copyright and Tokki Shop link pointing to external url', async () => {
    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>
    );

    const devLink = await screen.findByRole('link', { name: /Tokki Shop/i });
    expect(devLink).toBeInTheDocument();
    expect(devLink).toHaveAttribute('href', 'https://oak-dev-11db6.web.app/');
    expect(screen.getByText(/2026/i)).toBeInTheDocument();
  });

  it('links directly to WhatsApp chat number instead of the WhatsApp catalog', async () => {
    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>
    );

    const waLink = await screen.findByRole('link', { name: /WhatsApp/i });
    expect(waLink).toBeInTheDocument();
    expect(waLink).toHaveAttribute('href', 'https://wa.me/584122698243');
  });
});

describe('CatalogPage — carousels sorting & ver mas prompt card', () => {
  it('renders products in descending order of product_id (most recently added first)', async () => {
    const { fetchAllProducts } = await import('../../api/products');
    vi.mocked(fetchAllProducts).mockResolvedValueOnce([
      {
        product_id: 1,
        product_name: 'Producto Antiguo',
        category: 'Maquillaje',
        product_price: '2.00',
        product_description: 'Desc',
        qty_available: 5,
        in_stock: true,
      },
      {
        product_id: 25,
        product_name: 'Producto Reciente',
        category: 'Maquillaje',
        product_price: '5.00',
        product_description: 'Desc 2',
        qty_available: 5,
        in_stock: true,
      },
    ]);

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>
    );

    const recentItems = await screen.findAllByText('Producto Reciente');
    const oldItems = await screen.findAllByText('Producto Antiguo');
    expect(recentItems.length).toBeGreaterThan(0);
    expect(oldItems.length).toBeGreaterThan(0);

    // In the DOM, recent item should appear before the older item in the list
    expect(recentItems[0].compareDocumentPosition(oldItems[0])).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
  });

  it('does NOT render a "Ver más" card in track when category has <= 16 products', async () => {
    // Default mock has only 1 product
    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>
    );

    await screen.findByText('Mochi de Fresa');
    const moreCards = screen.queryAllByRole('link', { name: /Ver todos los productos/i });
    expect(moreCards.length).toBe(0);
  });

  it('renders a "Ver más" card with sparkles gif at the end when track has > 16 products', async () => {
    const { fetchAllProducts } = await import('../../api/products');
    const mock20Products = Array.from({ length: 20 }, (_, i) => ({
      product_id: i + 1,
      product_name: `Producto ${i + 1}`,
      category: 'Maquillaje',
      product_price: '5.00',
      product_description: 'Desc',
      qty_available: 5,
      in_stock: true,
    }));
    vi.mocked(fetchAllProducts).mockResolvedValueOnce(mock20Products);

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>
    );

    const moreCards = await screen.findAllByRole('link', { name: /Ver todos los productos/i });
    expect(moreCards.length).toBeGreaterThanOrEqual(1);
    expect(moreCards[0]).toHaveAttribute('href', '/productos');

    // Verify sparkles gif is rendered inside the card
    const sparklesImgs = moreCards[0].querySelectorAll('img.carousel-more-sparkle');
    expect(sparklesImgs.length).toBe(1);
  });
});

describe('CatalogPage — aviso de envíos nacionales', () => {
  it('muestra el aviso legible de envíos nacionales por ZOOM y Tealca con cobro a destino', async () => {
    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>
    );

    const note = await screen.findByRole('note', { name: /Envíos nacionales/i });
    expect(note).toBeInTheDocument();
    expect(note).toHaveTextContent(/Envíos nacionales/i);
    expect(note).toHaveTextContent(/todos los días/i);
    expect(note).toHaveTextContent(/ZOOM/);
    expect(note).toHaveTextContent(/Tealca/);
    expect(note).toHaveTextContent(/Cobro a destino/i);
  });

  it('ubica el aviso fuera del banner inicial y justo antes de la sección Todos', async () => {
    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>
    );

    await screen.findByRole('heading', { name: 'Todos' });
    const note = screen.getByRole('note', { name: /Envíos nacionales/i });
    const hero = document.querySelector('.catalog-hero');
    const todosSection = document.querySelector('.category-section');

    expect(hero).not.toBeNull();
    expect(todosSection).not.toBeNull();
    expect(hero!.contains(note)).toBe(false);
    expect(hero!.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(note.compareDocumentPosition(todosSection!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('se lee como una frase natural, con el conejito Tokki decorativo y los couriers como stickers', async () => {
    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>
    );

    const note = await screen.findByRole('note', { name: /Envíos nacionales/i });
    expect(note).toHaveTextContent(
      'Envíos nacionales todos los días por ZOOM y Tealca Cobro a destino',
    );

    // Mascot and cash badge are purely decorative: present, but hidden from assistive tech.
    const mascot = note.querySelector('img.catalog-shipping-bunny');
    expect(mascot).not.toBeNull();
    expect(mascot).toHaveAttribute('src', expect.stringMatching(/bunny_dancing/));
    expect(mascot).toHaveAttribute('alt', '');

    const cashBadge = note.querySelector('img.catalog-shipping-cash');
    expect(cashBadge).not.toBeNull();
    expect(cashBadge).toHaveAttribute('src', expect.stringMatching(/cash_flying/));
    expect(cashBadge).toHaveAttribute('alt', '');

    expect(within(note).getByText('ZOOM')).toHaveClass('catalog-shipping-chip');
    expect(within(note).getByText('Tealca')).toHaveClass('catalog-shipping-chip');
    expect(within(note).getByText('Cobro a destino')).toHaveClass('catalog-shipping-stamp-text');
  });
});

describe('CatalogPage — postal de contacto WhatsApp', () => {
  it('renderiza la postal clicable con el enlace de WhatsApp y el texto esperado', async () => {
    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>
    );

    const link = await screen.findByRole('link', { name: /Resolvemos todas tus dudas/i });
    expect(link).toHaveClass('catalog-whatsapp');
    expect(link).toHaveAttribute('href', 'https://wa.me/584122698243');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noreferrer');
    expect(link).toHaveTextContent(
      'Resolvemos todas tus dudas por WhatsApp ¡Escríbenos!',
    );
  });

  it('usa letter_envelope.webp decorativo y deja solo Instagram y TikTok en social-circles', async () => {
    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>
    );

    const link = await screen.findByRole('link', { name: /Resolvemos todas tus dudas/i });
    const envelope = link.querySelector('img.catalog-whatsapp-envelope');
    expect(envelope).not.toBeNull();
    expect(envelope).toHaveAttribute('src', expect.stringMatching(/letter_envelope/));
    expect(envelope).toHaveAttribute('alt', '');

    const carousels = document.querySelector('.carousels-wrapper');
    const socials = document.querySelector('.social-circles');
    expect(carousels).not.toBeNull();
    expect(socials).not.toBeNull();
    expect(carousels!.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(link.compareDocumentPosition(socials!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const socialLinks = within(socials as HTMLElement).getAllByRole('link');
    expect(socialLinks).toHaveLength(2);
    expect(socials!.querySelector('.social-whatsapp')).toBeNull();
    expect(within(socials as HTMLElement).getByRole('link', { name: 'Instagram' })).toBeInTheDocument();
    expect(within(socials as HTMLElement).getByRole('link', { name: 'TikTok' })).toBeInTheDocument();
  });
});

describe('CatalogPage — progressive carousel image loading', () => {
  it('mounts only the first 6 card images in Todos initially and loads the rest when scrolled/clicked', async () => {
    const { fetchAllProducts } = await import('../../api/products');
    const mock12Products = Array.from({ length: 12 }, (_, i) => ({
      product_id: i + 1,
      product_name: `Sticker Kawaii ${i + 1}`,
      category: 'Menos de un dolar',
      product_price: '0.75',
      product_description: 'Desc',
      qty_available: 10,
      in_stock: true,
      product_image_url: `https://example.com/p-${i + 1}.webp`,
    }));
    vi.mocked(fetchAllProducts).mockResolvedValueOnce(mock12Products);

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>
    );

    await screen.findAllByText('Sticker Kawaii 12');

    const todosSection = document.querySelectorAll('.category-section')[0] as HTMLElement;
    expect(todosSection.querySelectorAll('.product-card')).toHaveLength(12);
    expect(todosSection.querySelectorAll('img.card-img')).toHaveLength(6);
    expect(todosSection.querySelectorAll('.card-img-deferred')).toHaveLength(6);

    fireEvent.click(within(todosSection).getByRole('button', { name: 'Siguiente' }));

    expect(todosSection.querySelectorAll('img.card-img')).toHaveLength(12);
    expect(todosSection.querySelectorAll('.card-img-deferred')).toHaveLength(0);
  });

  it('asigna fetchpriority="high" solo a la primera card, loading="eager" a la segunda y "lazy" al resto en Todos', async () => {
    const { fetchAllProducts } = await import('../../api/products');
    const mock6Products = Array.from({ length: 6 }, (_, i) => ({
      product_id: i + 1,
      product_name: `Card Priority ${i + 1}`,
      category: 'Maquillaje',
      product_price: '4.00',
      product_description: 'Desc',
      qty_available: 10,
      in_stock: true,
      product_image_url: `https://example.com/cp-${i + 1}.webp`,
    }));
    vi.mocked(fetchAllProducts).mockResolvedValueOnce(mock6Products);

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    await screen.findAllByText('Card Priority 6');

    const todosSection = document.querySelectorAll('.category-section')[0] as HTMLElement;
    const imgs = todosSection.querySelectorAll('img.card-img');
    expect(imgs).toHaveLength(6);

    expect(imgs[0]).toHaveAttribute('loading', 'eager');
    expect(imgs[0]).toHaveAttribute('fetchpriority', 'high');
    expect(imgs[1]).toHaveAttribute('loading', 'eager');
    expect(imgs[1]).not.toHaveAttribute('fetchpriority');
    for (let i = 2; i < 6; i++) {
      expect(imgs[i]).toHaveAttribute('loading', 'lazy');
      expect(imgs[i]).not.toHaveAttribute('fetchpriority');
    }
  });

  it('monta solo 3 imágenes iniciales en Todos en viewport móvil (<768px) y difiere el resto hasta interactuar', async () => {
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('max-width: 767px'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    try {
      const { fetchAllProducts } = await import('../../api/products');
      const mock8Products = Array.from({ length: 8 }, (_, i) => ({
        product_id: i + 1,
        product_name: `Mobile Card ${i + 1}`,
        category: 'Papeleria',
        product_price: '2.50',
        product_description: 'Desc',
        qty_available: 10,
        in_stock: true,
        product_image_url: `https://example.com/mob-${i + 1}.webp`,
      }));
      vi.mocked(fetchAllProducts).mockResolvedValueOnce(mock8Products);

      render(
        <MemoryRouter>
          <CatalogPage />
        </MemoryRouter>,
      );

      await screen.findAllByText('Mobile Card 8');

      const todosSection = document.querySelectorAll('.category-section')[0] as HTMLElement;
      expect(todosSection.querySelectorAll('img.card-img')).toHaveLength(3);
      expect(todosSection.querySelectorAll('.card-img-deferred')).toHaveLength(5);

      fireEvent.click(within(todosSection).getByRole('button', { name: 'Siguiente' }));
      expect(todosSection.querySelectorAll('img.card-img')).toHaveLength(8);
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      });
    }
  });
});

describe('CatalogPage — category quick-jump pills', () => {
  it('renderiza solo las categorías activas en orden justo entre el aviso de envíos y los carruseles', async () => {
    const { fetchAllProducts } = await import('../../api/products');
    vi.mocked(fetchAllProducts).mockResolvedValueOnce([
      {
        product_id: 1,
        product_name: 'Gloss Mariposa',
        category: 'Maquillaje',
        product_price: '5.00',
        product_description: 'Brillo labial.',
        qty_available: 10,
        in_stock: true,
      },
      {
        product_id: 2,
        product_name: 'Cuaderno Conejito',
        category: 'Papeleria',
        product_price: '4.50',
        product_description: 'Libreta kawaii.',
        qty_available: 8,
        in_stock: true,
      },
      {
        product_id: 3,
        product_name: 'Caja Regalo Pastel',
        category: 'Bolsas o cajas de regalo',
        product_price: '3.00',
        product_description: 'Caja decorada.',
        qty_available: 12,
        in_stock: true,
      },
    ]);

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    await screen.findAllByText('Cuaderno Conejito');

    const jumpNav = screen.getByRole('navigation', { name: 'Ir a una categoría' });
    const pillButtons = Array.from(jumpNav.querySelectorAll('button.category-jump-pill'));
    expect(pillButtons.map((b) => b.textContent?.trim())).toEqual([
      'Maquillaje',
      'Papeleria',
      'Bolsas o cajas de regalo',
    ]);

    expect(within(jumpNav).queryByRole('button', { name: 'Cosplays' })).toBeNull();
    expect(within(jumpNav).queryByRole('button', { name: 'Peluches' })).toBeNull();
    expect(within(jumpNav).queryByRole('button', { name: 'Zona KPOP' })).toBeNull();

    const shippingNote = screen.getByRole('note', { name: /Envíos nacionales/i });
    const carouselsWrapper = document.querySelector('.carousels-wrapper');
    expect(carouselsWrapper).not.toBeNull();
    expect(
      shippingNote.compareDocumentPosition(jumpNav) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      jumpNav.compareDocumentPosition(carouselsWrapper!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    const papeleriaSection = document.getElementById('category-section-papeleria');
    expect(papeleriaSection).not.toBeNull();
    const scrollIntoViewMock = vi.fn();
    papeleriaSection!.scrollIntoView = scrollIntoViewMock;

    fireEvent.click(within(jumpNav).getByRole('button', { name: 'Papeleria' }));
    expect(scrollIntoViewMock).toHaveBeenCalledTimes(1);
    expect(scrollIntoViewMock).toHaveBeenCalledWith({
      behavior: expect.stringMatching(/^(smooth|auto)$/),
      block: 'start',
    });
  });

  it('no renderiza la barra de categorías cuando solo hay 1 categoría activa', async () => {
    const { fetchAllProducts } = await import('../../api/products');
    vi.mocked(fetchAllProducts).mockResolvedValueOnce([
      {
        product_id: 1,
        product_name: 'Gloss Único',
        category: 'Maquillaje',
        product_price: '5.00',
        product_description: 'Solo una categoría.',
        qty_available: 10,
        in_stock: true,
      },
    ]);

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    await screen.findAllByText('Gloss Único');
    expect(screen.queryByRole('navigation', { name: 'Ir a una categoría' })).toBeNull();
  });
});

describe('CatalogPage — hero-first skeleton loading', () => {
  it('muestra skeleton completo del hero, aviso y productos mientras cargan settings y catálogo sin mostrar assets normales', async () => {
    const { fetchAllProducts } = await import('../../api/products');
    const { fetchSiteSettings } = await import('../../api/settings');
    vi.mocked(fetchAllProducts).mockReturnValueOnce(new Promise(() => {}));
    vi.mocked(fetchSiteSettings).mockReturnValueOnce(new Promise(() => {}));

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    const heroSkeleton = document.querySelector('header.catalog-hero--skeleton');
    expect(heroSkeleton).not.toBeNull();
    expect(heroSkeleton).not.toHaveAttribute('role', 'status');
    expect(heroSkeleton).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('banner')).toBe(heroSkeleton);
    expect(heroSkeleton!.querySelector('.hero-bg')).toBeNull();
    expect(heroSkeleton!.querySelector('.hero-aurora')).toBeNull();
    expect(heroSkeleton!.querySelector('.hero-skeleton-logo')).toHaveAttribute('aria-hidden', 'true');
    expect(heroSkeleton!.querySelector('.hero-skeleton-title')).toHaveAttribute('aria-hidden', 'true');
    expect(heroSkeleton!.querySelector('.hero-skeleton-sub')).toHaveAttribute('aria-hidden', 'true');

    const noticeSkeleton = document.querySelector('section.notice-carousel--skeleton');
    expect(noticeSkeleton).not.toBeNull();
    expect(noticeSkeleton!.querySelector('.notice-carousel-viewport')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(document.querySelector('img.hero-logo')).toBeNull();
    expect(document.querySelector('.hero-cherry')).toBeNull();
    expect(document.querySelector('.hero-branch')).toBeNull();
    expect(screen.queryByRole('note', { name: /Envíos nacionales/i })).toBeNull();
    expect(screen.queryByRole('note', { name: /Navidad/i })).toBeNull();

    const busyCatalog = document.querySelector('.catalog-skeleton-wrapper[aria-busy="true"]');
    expect(busyCatalog).not.toBeNull();
    expect(document.querySelectorAll('.catalog-skeleton-card').length).toBeGreaterThan(0);

    expect(document.querySelector('.category-section')).toBeNull();
    expect(screen.queryByRole('link', { name: /Resolvemos todas tus dudas/i })).toBeNull();
  });

  it('renderiza hero, aviso de envíos y skeletons de catálogo inmediatamente una vez resuelto settings mientras cargan los productos', async () => {
    const { fetchAllProducts } = await import('../../api/products');
    vi.mocked(fetchAllProducts).mockReturnValueOnce(new Promise(() => {}));

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(document.querySelector('img.hero-logo')).not.toBeNull();
    });

    expect(document.querySelector('header.catalog-hero--skeleton')).toBeNull();
    expect(document.querySelector('section.notice-carousel--skeleton')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Tu tienda asiatica favorita' })).toBeInTheDocument();
    expect(screen.getByRole('note', { name: /Envíos nacionales/i })).toBeInTheDocument();
    expect(document.querySelector('.catalog-skeleton-wrapper[aria-busy="true"]')).not.toBeNull();
    expect(document.querySelectorAll('.catalog-skeleton-card').length).toBeGreaterThan(0);
  });

  it('mantiene visibles hero y aviso de envíos cuando falla la carga de productos', async () => {
    const { fetchAllProducts } = await import('../../api/products');
    vi.mocked(fetchAllProducts).mockRejectedValueOnce(new Error('Network error'));

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('button', { name: /reintentar/i })).toBeInTheDocument();
    expect(document.querySelector('header.catalog-hero')).not.toBeNull();
    expect(screen.getByRole('note', { name: /Envíos nacionales/i })).toBeInTheDocument();
  });
});

describe('CatalogPage — carrusel de avisos', () => {
  it('muestra solo Envíos nacionales sin aviso navideño, puntos ni flechas cuando active_event es null', async () => {
    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Todos' });
    const region = screen.getByRole('region', { name: 'Avisos de Tokki Shop' });

    expect(within(region).getByRole('note', { name: /Envíos nacionales/i })).toBeInTheDocument();
    expect(within(region).queryByRole('note', { name: /Navidad/i })).toBeNull();
    expect(within(region).queryByRole('button', { name: /Ver aviso:/i })).toBeNull();
    expect(within(region).queryByRole('button', { name: 'Aviso anterior' })).toBeNull();
    expect(within(region).queryByRole('button', { name: 'Siguiente aviso' })).toBeNull();
  });

  it('carga el aviso navideño con sus GIFs, orden y posición cuando active_event es christmas y notice está activo', async () => {
    const { fetchSiteSettings } = await import('../../api/settings');
    vi.mocked(fetchSiteSettings).mockResolvedValueOnce({
      active_event: 'christmas',
      event_surfaces: { notice: true, hero: false },
    });

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Todos' });
    const region = await screen.findByRole('region', { name: 'Avisos de Tokki Shop' });
    const xmasNote = within(region).getByRole('note', { name: /Navidad/i });
    const shippingNote = within(region).getByRole('note', { name: /Envíos nacionales/i });
    const todosSection = document.querySelector('.category-section');

    expect(xmasNote).toBeInTheDocument();
    expect(shippingNote).toBeInTheDocument();
    expect(todosSection).not.toBeNull();
    expect(xmasNote).toHaveTextContent(
      '¡La navidad ha llegado a Tokki Shop! La temporada perfecta para escoger un regalo especial para tu ser querido, descubre la variedad de nuestro catálogo',
    );

    const cinnamoroll = xmasNote.querySelector('img.xmas-notice-cinnamoroll');
    expect(cinnamoroll).not.toBeNull();
    expect(cinnamoroll).toHaveAttribute('src', expect.stringMatching(/sanrio-cinnamoroll/));
    expect(cinnamoroll).toHaveAttribute('alt', '');

    const snowman = xmasNote.querySelector('img.xmas-notice-snowman');
    expect(snowman).not.toBeNull();
    expect(snowman).toHaveAttribute('src', expect.stringMatching(/snowman/));
    expect(snowman).toHaveAttribute('alt', '');

    const candyCane = xmasNote.querySelector('img.xmas-notice-cane');
    expect(candyCane).not.toBeNull();
    expect(candyCane).toHaveAttribute('src', expect.stringMatching(/candy-cane/));
    expect(candyCane).toHaveAttribute('alt', '');

    const snowflakes = xmasNote.querySelectorAll('img.xmas-notice-flake-icon');
    expect(snowflakes).toHaveLength(2);
    for (const flake of snowflakes) {
      expect(flake).toHaveAttribute('src', expect.stringMatching(/snowflake/));
      expect(flake).toHaveAttribute('alt', '');
    }

    expect(xmasNote.compareDocumentPosition(shippingNote) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(region.compareDocumentPosition(todosSection!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('muestra solo Envíos nacionales cuando active_event es christmas pero event_surfaces.notice es false', async () => {
    const { fetchSiteSettings } = await import('../../api/settings');
    vi.mocked(fetchSiteSettings).mockResolvedValueOnce({
      active_event: 'christmas',
      event_surfaces: { notice: false, hero: false },
    });

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Todos' });
    const region = screen.getByRole('region', { name: 'Avisos de Tokki Shop' });

    expect(within(region).getByRole('note', { name: /Envíos nacionales/i })).toBeInTheDocument();
    expect(within(region).queryByRole('note', { name: /Navidad/i })).toBeNull();
    expect(within(region).queryByRole('button', { name: /Ver aviso:/i })).toBeNull();
    expect(within(region).queryByRole('button', { name: 'Aviso anterior' })).toBeNull();
    expect(within(region).queryByRole('button', { name: 'Siguiente aviso' })).toBeNull();
  });
});

describe('CatalogPage — categorías destacadas sobre Todos', () => {
  it('renderiza Regalos listo para entrega antes de Todos cuando tiene productos y prioriza su primera imagen', async () => {
    const { fetchAllProducts } = await import('../../api/products');
    vi.mocked(fetchAllProducts).mockResolvedValueOnce([
      {
        product_id: 1,
        product_name: 'Gloss Mariposa',
        category: 'Maquillaje',
        product_price: '5.00',
        product_description: 'Brillo labial.',
        qty_available: 10,
        in_stock: true,
        product_image_url: 'https://example.com/gloss.webp',
      },
      {
        product_id: 2,
        product_name: 'Combo Navideño Pastel',
        category: 'Regalos listo para entrega',
        product_price: '14.00',
        product_description: 'Set de regalo listo para entregar.',
        qty_available: 5,
        in_stock: true,
        product_image_url: 'https://example.com/combo-1.webp',
      },
      {
        product_id: 3,
        product_name: 'Caja Sorpresa Tokki',
        category: 'Regalos listo para entrega',
        product_price: '18.00',
        product_description: 'Regalo navideño armado.',
        qty_available: 4,
        in_stock: true,
        product_image_url: 'https://example.com/combo-2.webp',
      },
    ]);

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    const cards = await screen.findAllByText('Caja Sorpresa Tokki');
    expect(cards.length).toBeGreaterThanOrEqual(1);

    const sections = Array.from(document.querySelectorAll('.category-section'));
    const headings = sections.map(
      (s) => s.querySelector('.category-title')?.textContent?.trim(),
    );

    expect(headings).toEqual([
      'Regalos listo para entrega',
      'Todos',
      'Maquillaje',
    ]);

    const featuredSection = sections[0] as HTMLElement;
    expect(featuredSection.id).toBe('category-section-regalos-listo-para-entrega');

    const iconImg = featuredSection.querySelector('img.category-christmas-gifts');
    expect(iconImg).not.toBeNull();
    expect(iconImg?.getAttribute('src')).toContain('christmas_gifts');

    const verMas = within(featuredSection).getByRole('link', { name: 'Ver más' });
    expect(verMas).toHaveAttribute('href', '/categorias/regalos-listo-para-entrega');

    const featuredImgs = featuredSection.querySelectorAll('img.card-img');
    expect(featuredImgs[0]).toHaveAttribute('loading', 'eager');
    expect(featuredImgs[0]).toHaveAttribute('fetchpriority', 'high');

    const todosSection = sections[1] as HTMLElement;
    const todosImgs = todosSection.querySelectorAll('img.card-img');
    for (const img of Array.from(todosImgs)) {
      expect(img).not.toHaveAttribute('fetchpriority', 'high');
    }

    const jumpNav = screen.getByRole('navigation', { name: 'Ir a una categoría' });
    const pillButtons = Array.from(jumpNav.querySelectorAll('button.category-jump-pill'));
    expect(pillButtons.map((b) => b.textContent?.trim())).toEqual([
      'Regalos listo para entrega',
      'Maquillaje',
    ]);
  });

  it('oculta Regalos listo para entrega y mantiene Todos primero cuando no hay productos en esa categoría', async () => {
    const { fetchAllProducts } = await import('../../api/products');
    vi.mocked(fetchAllProducts).mockResolvedValueOnce([
      {
        product_id: 10,
        product_name: 'Labial Coreano',
        category: 'Maquillaje',
        product_price: '6.00',
        product_description: 'Labial mate.',
        qty_available: 6,
        in_stock: true,
        product_image_url: 'https://example.com/labial.webp',
      },
    ]);

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    await screen.findAllByText('Labial Coreano');

    const sections = Array.from(document.querySelectorAll('.category-section'));
    const headings = sections.map(
      (s) => s.querySelector('.category-title')?.textContent?.trim(),
    );
    expect(headings).toEqual(['Todos', 'Maquillaje']);
  });
});

describe('CatalogPage — banner de bienvenida navideño', () => {
  it('mantiene tokki_logo y la decoración estándar cuando active_event es null', async () => {
    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Todos' });
    const heroLogo = document.querySelector('img.hero-logo');
    expect(heroLogo).not.toBeNull();
    expect(heroLogo).toHaveAttribute('src', expect.stringMatching(/tokki_logo/));
    expect(heroLogo).not.toHaveAttribute('src', expect.stringMatching(/tokki_holiday/));
    expect(document.querySelector('.hero-cherry')).not.toBeNull();
    expect(document.querySelector('.hero-branch')).not.toBeNull();
    expect(document.querySelector('.xmas-hero-drift')).toBeNull();
  });

  it('usa tokki_holiday.avif y monta ChristmasHeroSnowfall cuando active_event es christmas y hero está activo', async () => {
    const { fetchSiteSettings } = await import('../../api/settings');
    vi.mocked(fetchSiteSettings).mockResolvedValueOnce({
      active_event: 'christmas',
      event_surfaces: { notice: true, hero: true },
    });

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Todos' });
    await waitFor(() => {
      expect(document.querySelector('.xmas-hero-drift')).not.toBeNull();
    });

    const heroLogo = document.querySelector('img.hero-logo');
    expect(heroLogo).not.toBeNull();
    expect(heroLogo).toHaveAttribute('src', expect.stringMatching(/tokki_holiday/));
    expect(heroLogo).toHaveAttribute('alt', 'Tokki Shop');
    expect(heroLogo).toHaveAttribute('width', '420');
    expect(heroLogo).toHaveAttribute('height', '420');

    expect(document.querySelector('header.catalog-hero')).toHaveClass('catalog-hero--christmas');
    expect(document.querySelector('.hero-bg')).toBeNull();
    expect(document.querySelector('.hero-aurora')).toBeNull();
    expect(document.querySelector('.xmas-hero-wreath')).not.toBeNull();
    expect(document.querySelector('.xmas-hero-tree')).not.toBeNull();
    expect(document.querySelector('.xmas-hero-kitty')).not.toBeNull();
    expect(document.querySelector('.hero-deco--left')).toHaveAttribute('aria-hidden', 'true');
    expect(document.querySelector('.hero-deco--right')).toHaveAttribute('aria-hidden', 'true');
    expect(document.querySelector('.hero-cherry')).toHaveAttribute('fetchpriority', 'low');
    expect(document.querySelector('.hero-branch')).toHaveAttribute('fetchpriority', 'low');
    expect(document.querySelector('.hero-bubble')).toBeNull();
    expect(document.querySelector('.hero-blob')).toBeNull();
  });

  it('mantiene tokki_logo cuando active_event es christmas pero event_surfaces.hero es false', async () => {
    const { fetchSiteSettings } = await import('../../api/settings');
    vi.mocked(fetchSiteSettings).mockResolvedValueOnce({
      active_event: 'christmas',
      event_surfaces: { notice: true, hero: false },
    });

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'Todos' });
    expect(await screen.findByRole('note', { name: /Navidad/i })).toBeInTheDocument();

    const heroLogo = document.querySelector('img.hero-logo');
    expect(heroLogo).not.toBeNull();
    expect(heroLogo).toHaveAttribute('src', expect.stringMatching(/tokki_logo/));
    expect(heroLogo).not.toHaveAttribute('src', expect.stringMatching(/tokki_holiday/));
    expect(document.querySelector('.xmas-hero-drift')).toBeNull();
  });

  it('muestra skeleton en hero y avisos mientras carga settings y monta Navidad directamente sin flash de tokki_logo ni Envíos nacionales solo', async () => {
    const { fetchSiteSettings } = await import('../../api/settings');
    let resolveSettings!: (value: {
      active_event: string | null;
      event_surfaces: { notice: boolean; hero: boolean };
    }) => void;
    vi.mocked(fetchSiteSettings).mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSettings = resolve;
      }),
    );

    const { container } = render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    expect(container.querySelector('.catalog-hero--skeleton')).not.toBeNull();
    expect(container.querySelector('.notice-carousel--skeleton')).not.toBeNull();
    expect(container.querySelector('img.hero-logo')).toBeNull();
    expect(screen.queryByRole('note', { name: /Envíos nacionales/i })).toBeNull();

    resolveSettings({
      active_event: 'christmas',
      event_surfaces: { notice: true, hero: true },
    });

    await waitFor(() => {
      expect(container.querySelector('.xmas-hero-drift')).not.toBeNull();
    });

    expect(container.querySelector('.catalog-hero--skeleton')).toBeNull();
    expect(container.querySelector('.notice-carousel--skeleton')).toBeNull();
    const heroLogo = container.querySelector('img.hero-logo');
    expect(heroLogo).not.toBeNull();
    expect(heroLogo).toHaveAttribute('src', expect.stringMatching(/tokki_holiday/));
    expect(heroLogo).not.toHaveAttribute('src', expect.stringMatching(/tokki_logo/));
    expect(container.querySelector('.xmas-hero-wreath')).not.toBeNull();
    expect(container.querySelector('.xmas-hero-tree')).not.toBeNull();
    expect(container.querySelector('.xmas-hero-kitty')).not.toBeNull();
    expect(container.querySelector('.hero-cherry')).not.toBeNull();
    expect(container.querySelector('.hero-branch')).not.toBeNull();
    expect(await screen.findByRole('note', { name: /Navidad/i })).toBeInTheDocument();
  });

  it('renderiza tokki_holiday cuando getCachedSiteSettings tiene el cache tibio sin mostrar tokki_logo ni volver a llamar fetchSiteSettings', async () => {
    const { fetchSiteSettings, getCachedSiteSettings } = await import('../../api/settings');
    const warmSettings = {
      active_event: 'christmas',
      event_surfaces: { notice: true, hero: true },
    };
    vi.mocked(fetchSiteSettings).mockClear();
    vi.mocked(getCachedSiteSettings).mockReturnValueOnce(warmSettings);

    const { container } = render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(container.querySelector('img.hero-logo')).not.toBeNull();
    });

    expect(container.querySelector('.catalog-hero--skeleton')).toBeNull();
    expect(fetchSiteSettings).not.toHaveBeenCalled();
    const heroLogo = container.querySelector('img.hero-logo');
    expect(heroLogo).toHaveAttribute('src', expect.stringMatching(/tokki_holiday/));
    expect(heroLogo).not.toHaveAttribute('src', expect.stringMatching(/tokki_logo/));
  });

  it('vuelve al hero estándar con tokki_logo y aviso de envíos si fetchSiteSettings rechaza', async () => {
    const { fetchSiteSettings } = await import('../../api/settings');
    vi.mocked(fetchSiteSettings).mockRejectedValueOnce(new Error('Settings error'));

    const { container } = render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(container.querySelector('img.hero-logo')).not.toBeNull();
    });
    expect(container.querySelector('.catalog-hero--skeleton')).toBeNull();
    expect(container.querySelector('.notice-carousel--skeleton')).toBeNull();
    expect(container.querySelector('img.hero-logo')).toHaveAttribute(
      'src',
      expect.stringMatching(/tokki_logo/),
    );
    expect(screen.getByRole('note', { name: /Envíos nacionales/i })).toBeInTheDocument();
  });

  it('SeasonalSurfaceErrorBoundary vuelve al hero y aviso estándar si los componentes estacionales fallan al cargar o renderizar', async () => {
    const { fetchSiteSettings } = await import('../../api/settings');
    const registry = await import('../../events/registry');

    const RejectingHero = lazy(() => Promise.reject(new Error('Hero chunk failed')));
    const ThrowingNotice = lazy(async () => ({
      default: () => {
        throw new Error('Notice render failed');
      },
    }));

    vi.mocked(fetchSiteSettings).mockResolvedValueOnce({
      active_event: 'christmas',
      event_surfaces: { notice: true, hero: true },
    });

    vi.mocked(registry.resolveActiveEventSurfaces).mockReturnValue({
      event: {
        id: 'christmas',
        label: 'Navidad',
        badge: '❄️',
        description: 'Navidad',
        hero: { Component: RejectingHero, logo: '/assets/tokki_holiday.avif' },
        notice: {
          id: 'navidad',
          label: 'Navidad en Tokki Shop',
          variant: 'xmas',
          Component: ThrowingNotice,
        },
      },
      showHero: true,
      showNotice: true,
    });

    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      const { container } = render(
        <MemoryRouter>
          <CatalogPage />
        </MemoryRouter>,
      );

      await waitFor(() => {
        const logo = container.querySelector('img.hero-logo');
        expect(logo).not.toBeNull();
        expect(logo).toHaveAttribute('src', expect.stringMatching(/tokki_logo/));
      });

      expect(container.querySelector('header.catalog-hero')).not.toHaveClass(
        'catalog-hero--christmas',
      );
      expect(container.querySelector('.hero-bg')).not.toBeNull();
      expect(await screen.findByRole('note', { name: /Envíos nacionales/i })).toBeInTheDocument();
      expect(screen.queryByRole('note', { name: /Navidad/i })).toBeNull();
      expect(await screen.findByRole('heading', { name: 'Todos' })).toBeInTheDocument();
    } finally {
      vi.mocked(registry.resolveActiveEventSurfaces).mockRestore();
      consoleErrorSpy.mockRestore();
    }
  });
});

describe('CatalogPage — oculta productos agotados en tienda', () => {
  it('excluye productos agotados de Todos, carruseles de categoría y CategoryJumpBar', async () => {
    const { fetchAllProducts } = await import('../../api/products');
    vi.mocked(fetchAllProducts).mockResolvedValueOnce([
      {
        product_id: 1,
        product_name: 'Gloss Disponible',
        category: 'Maquillaje',
        product_price: '5.00',
        product_description: 'Disponible.',
        qty_available: 6,
        in_stock: true,
      },
      {
        product_id: 2,
        product_name: 'Cuaderno Disponible',
        category: 'Papeleria',
        product_price: '4.00',
        product_description: 'Disponible.',
        qty_available: 3,
        in_stock: true,
      },
      {
        product_id: 3,
        product_name: 'Labial Agotado',
        category: 'Maquillaje',
        product_price: '6.00',
        product_description: 'Sin stock.',
        qty_available: 0,
        in_stock: false,
      },
      {
        product_id: 4,
        product_name: 'Peluche Desfasado Agotado',
        category: 'Peluches',
        product_price: '12.00',
        product_description: 'Cantidad cero.',
        qty_available: 0,
        in_stock: true,
      },
    ]);

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    expect(await screen.findAllByText('Gloss Disponible')).not.toHaveLength(0);
    expect(screen.queryByText('Labial Agotado')).toBeNull();
    expect(screen.queryByText('Peluche Desfasado Agotado')).toBeNull();
    expect(document.querySelector('.sold-out-ribbon')).toBeNull();

    const sectionHeadings = Array.from(
      document.querySelectorAll('.category-section .category-title'),
    ).map((el) => el.textContent?.trim());
    expect(sectionHeadings).toEqual(['Todos', 'Maquillaje', 'Papeleria']);
    expect(sectionHeadings).not.toContain('Peluches');

    const jumpNav = screen.getByRole('navigation', { name: 'Ir a una categoría' });
    const pillLabels = Array.from(jumpNav.querySelectorAll('button.category-jump-pill')).map(
      (btn) => btn.textContent?.trim(),
    );
    expect(pillLabels).toEqual(['Maquillaje', 'Papeleria']);
    expect(within(jumpNav).queryByRole('button', { name: 'Peluches' })).toBeNull();
  });

  it('muestra EmptyCatalogSign y oculta Todos cuando todos los productos están agotados', async () => {
    const { fetchAllProducts } = await import('../../api/products');
    vi.mocked(fetchAllProducts).mockResolvedValueOnce([
      {
        product_id: 1,
        product_name: 'Labial Agotado',
        category: 'Maquillaje',
        product_price: '6.00',
        product_description: 'Sin stock.',
        qty_available: 0,
        in_stock: false,
      },
      {
        product_id: 2,
        product_name: 'Peluche Desfasado Agotado',
        category: 'Peluches',
        product_price: '12.00',
        product_description: 'Cantidad cero.',
        qty_available: 0,
        in_stock: true,
      },
    ]);

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    const status = await screen.findByRole('status', { name: 'Sin productos disponibles' });
    expect(status).toHaveTextContent('¡Volvemos muy pronto!');
    expect(status).toHaveTextContent(
      'No tenemos productos para mostrar ahora mismo, pero estamos trabajando en traerles más sorpresas.',
    );
    expect(status).toHaveTextContent(
      'Por favor, contáctanos por nuestras redes o visita nuestra tienda para realizar tus compras.',
    );
    expect(screen.queryByRole('heading', { name: 'Todos' })).toBeNull();
    expect(document.querySelector('.category-section')).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Ir a una categoría' })).toBeNull();

    const bunnyImg = status.querySelector('img.empty-catalog-bunny');
    const signEl = status.querySelector('.empty-catalog-sign');
    const heartImg = status.querySelector('.empty-catalog-message img.empty-catalog-heart');

    expect(bunnyImg).not.toBeNull();
    expect(signEl).not.toBeNull();
    expect(heartImg).not.toBeNull();
    expect(bunnyImg).toHaveAttribute('src', expect.stringMatching(/bunny-laying/));
    expect(bunnyImg).toHaveAttribute('alt', '');
    expect(heartImg).toHaveAttribute('src', expect.stringMatching(/beating_heart/));
    expect(heartImg).toHaveAttribute('alt', '');
    expect(bunnyImg!.compareDocumentPosition(signEl!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    expect(screen.getByText('¡Escríbenos!')).toBeInTheDocument();
    expect(document.querySelector('.catalog-footer')).not.toBeNull();
  });

  it('muestra EmptyCatalogSign y oculta Todos cuando el catálogo está vacío', async () => {
    const { fetchAllProducts } = await import('../../api/products');
    vi.mocked(fetchAllProducts).mockResolvedValueOnce([]);

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    const status = await screen.findByRole('status', { name: 'Sin productos disponibles' });
    expect(status).toHaveTextContent('¡Volvemos muy pronto!');
    expect(status).toHaveTextContent(
      'No tenemos productos para mostrar ahora mismo, pero estamos trabajando en traerles más sorpresas.',
    );
    expect(status).toHaveTextContent(
      'Por favor, contáctanos por nuestras redes o visita nuestra tienda para realizar tus compras.',
    );
    expect(screen.queryByRole('heading', { name: 'Todos' })).toBeNull();
    expect(document.querySelector('.category-section')).toBeNull();
  });
});
