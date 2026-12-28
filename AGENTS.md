# Tokki Shop Frontend — Agent Guidelines

> **Workflow Rule:** **Never make code changes on your own unless the user has explicitly approved your plan first.** Always present the proposed plan and wait for the user's approval before editing files or running mutating commands.

## Identity & Brand

**Tokki Shop** is a kawaii-themed online store selling Asian-inspired products (makeup, skincare, accessories, bracelets, contact lenses, pins, clothing, Asian sweets) to a young Venezuelan / LatAm audience. The brand mascot is a bunny (토끼 = "tokki" in Korean). All user-facing copy is in **Spanish**.

---

## Aesthetic Direction

The visual language is **"Korean kawaii × streetwear sticker"** — pastel-pink surfaces, chunky rounded shapes, soft tinted shadows, and playful micro-interactions. Every design decision should feel like a cute sticker sheet come to life.

### Color Palette (5-stop pink scale)

| Token   | Hex       | Role                                      |
|---------|-----------|--------------------------------------------|
| `--p1`  | `#fde4f2` | Page tints, light fills                    |
| `--p2`  | `#f9cee7` | Surface tints, borders at rest             |
| `--p3`  | `#f4b8da` | Hover borders, image fills, mid accents    |
| `--p4`  | `#eea1cd` | Active pills, hover ring                   |
| `--p5`  | `#e68bbe` | Primary CTA, prices, logo, badge bg        |

Accent colors: success green (`#4caf80`), warning amber (`#e8a44d`), danger red (`#e06b6b`). These are used for status badges and feedback — never as decorative colors.

The page background is `--color-bg: #fff0f7`. Cards and surfaces are white (`#ffffff`). Text is dark plum (`#3d1a2e`).

### Typography

| Role           | Font        | Weights  | Usage                             |
|----------------|-------------|----------|-----------------------------------|
| Display / H1–H4 | **DynaPuff** | 400–700  | Headings, buttons, prices, labels |
| Body / UI text  | **Sour Gummy** | 400–700  | Paragraphs, form inputs, descriptions |
| Brand wordmark  | **Fredoka** | —        | Reserved for logo accents only    |

Fallback stacks (declared in `src/index.css`): `--font-display: 'DynaPuff', 'Baloo 2', 'Fredoka'` and `--font-body: 'Sour Gummy', 'Quicksand'`. Baloo 2 / Quicksand / Fredoka remain as fallbacks only.

Fonts load locally via `@fontsource/*` packages (imported in `src/main.tsx`), NOT from Google Fonts CDN. Never use Inter, Roboto, Arial, or system fonts.

### Shape Language

- **Border radius:** generous — cards `20px`, buttons `9999px` (full pill), inputs `12px`
- **Borders:** chunky `2–2.5px solid` in `--p2` / `--p3`, not hairline 1px
- **Shadows:** tinted pink (`rgba(230,139,190,…)`) at various opacities, never neutral grey
- **Corners & shapes:** everything rounded, never sharp — this is a sticker shop, not a dashboard

### Motion & Interaction

- Hover effects use `cubic-bezier(.34, 1.56, .64, 1)` (spring overshoot) for that "squish" feel
- Cards translate up + slight rotate on hover (`translateY(-4px) rotate(-0.8deg)`)
- Entry animations: `slideUp` with staggered delays for lists
- Cart badge uses a `scale` pop keyframe on count changes
- Prefer CSS transitions/animations. Use the `motion` library (Framer Motion) for complex orchestration in React only when CSS is insufficient

---

## Architecture & Conventions

### Stack

- **React 19** + **TypeScript 6** + **Vite 8**
- **react-router-dom v7** (BrowserRouter)
- **Vanilla CSS** — one `.css` file per component, co-located in the same directory
- **No Tailwind, no CSS-in-JS, no styled-components**

### Project Structure

```
src/
├── api/
│   ├── client.ts          # Shared fetch wrapper (envelope normalization)
│   ├── catalogCache.ts    # 60s TTL + in-flight request deduplication for catalog
│   ├── productDetail.ts   # Single-product lookup (GET /products/:id) + cache fallback
│   ├── products.ts        # Product catalog & gallery API
│   ├── orders.ts          # Orders & checkout API
│   └── settings.ts        # Public GET + tech-only PATCH /api/settings (30s TTL cache,
│                          #   in-flight dedupe, dev-only localStorage fallback)
├── assets/                # Brand avif/webp/gif icons (hopping_bunny, cherry_blossom,
│                          #   category icons, logos, etc.)
├── components/
│   ├── auth/              # AdminAuth (AuthProvider), useAdminAuth,
│   │                      #   RequireRole, AdminAuthContext, AuthGate.css
│   ├── layout/            # CatalogTopNav, Header, Layout (+CSS each)
│   └── ui/                # ProductCard, QuantitySelector, StatusBadge,
│                          #   EmptyState, LoadingSpinner, ConfirmDialog,
│                          #   CategoryIcons, ProductGallery (+CSS each),
│                          #   galleryUtils
├── constants/index.ts     # Categories, delivery/payment options, full
│                          #   country-code list (digits+hints+validation),
│                          #   formatPrice(), formatDate()
├── context/CartContext.tsx # React Context cart (add/update/remove/clear),
│                          #   persisted to localStorage
├── events/                # Declarative seasonal event registry (types.ts, registry.ts)
│                          #   with lazy-loaded notice/hero surfaces
├── lib/
│   ├── auth.ts            # ADMIN_PATH (/tokki-admin), roles, Clerk config
│   └── routes.ts          # ROUTES + ADMIN_ROUTES — single source of truth
│                          #   for every path (no hardcoded strings in pages)
├── store/localStore.ts    # localStorage cart persistence (tokki_cart_v1);
│                          #   products/orders talk straight to the API
├── pages/
│   ├── catalog/           # CatalogPage (standalone, full-bleed carousels,
│   │                      #   animated hero bg, brand logo + gifs),
│   │                      #   NoticeCarousel (+CSS), ChristmasNotice (+CSS),
│   │                      #   CategoryJumpBar (+CSS)
│   ├── category/          # CategoryPage (standalone, product grid) +
│   │                      #   CategoryPage.css = shared browse styles
│   │                      #   (search/sort/stock/grid) reused by AllProductsPage
│   ├── products/          # AllProductsPage ("Ver más" for the Todos carousel,
│   │                      #   /productos — whole-inventory search/sort/filter)
│   ├── product/           # ProductDetailPage (Layout variant="customer",
│   │                      #   ProductGallery carousel)
│   ├── cart/              # CartPage
│   ├── checkout/          # CheckoutPage (country-aware phone validation)
│   ├── confirmation/      # OrderConfirmationPage (reads order via state)
│   ├── not-found/         # NotFoundPage (branded 404 fallback)
│   └── admin/
│       ├── dashboard/     # AdminDashboardPage (recharts: bar + pie, top products)
│       ├── orders/        # OrdersDashboardPage, OrderDetailPage
│       │   └── create/    # AdminCreateOrderPage, AdminProductPicker (POS order creator)
│       ├── products/      # ProductManagementPage (CRUD modal + filters),
│       │                  #   ProductImagesUploader + useProductGallery
│       ├── devtools/      # DevToolsPage (tech role only — seasonal event controls + app status)
│       └── signin/        # AdminSignInPage (Clerk, branded)
├── types/index.ts         # Product, OrderSummary, OrderDetail, CartItem,
│                          #   CheckoutPayload, SiteSettings, EventSurfaces, ApiResponse<T>
├── index.css              # Design system: tokens, reset, button/card/form/
│                          #   badge systems, animations, skeleton loader
├── main.tsx               # React root + font imports + font preloading
└── App.tsx                # Route definitions (admin lazy-loaded)
```

### Routing

- All paths live in `src/lib/routes.ts` (`ROUTES` for the storefront, `ADMIN_ROUTES` for the panel). **Never hardcode** `/path` strings in pages/components — always use the helpers.
- Admin pages are `lazy()`-loaded inside a `<Suspense>` boundary so the recharts/admin bundle never ships to storefront visitors.
- Deployed as a Docker container built from the repo `Dockerfile` (stage 1 runs the Vite build; stage 2 is a slim production image) on Coolify. In production, `server/og-server.mjs` serves `dist/` with an SPA fallback so deep links (including `/tokki-admin`) don't 404, and reverse-proxies `/api/*` + `/images/*` to the backend.
- The "Todos" carousel's "Ver más" links to `/productos` (`AllProductsPage`) — the whole-inventory browser. Category carousels link to their `/categorias/:slug` page. Both share the browse UI via `CategoryPage.css`; keep new browse classes namespaced with `category-` (Vite CSS is global — see the collision note in that file).

### File Naming

- Components: `PascalCase.tsx` + `PascalCase.css` (co-located)
- Utilities / data: `camelCase.ts`
- One component per file, default export + named export

### CSS Patterns

- All design tokens live in `:root` in `src/index.css` — **never hardcode** colors, fonts, radii, or shadows in component CSS. Always reference `var(--token)`.
- Component CSS files import nothing — they rely on the global cascade from `index.css`.
- Class naming is flat BEM-ish: `.product-card`, `.card-body`, `.card-name` (not nested SCSS).
- Responsive: mobile-first with `@media (min-width: 768px)` breakpoint for tablet/desktop.
- The catalog page is **full-bleed** (no `max-width` on the page wrapper). Inner content like headers can be width-capped. Carousels must always span 100% viewport.
- Other pages inside `<Layout>` are constrained by `--max-width` (480px mobile, 1200px desktop).

### Component Patterns

- Props are inline typed: `({ product }: { product: Product })` for simple components.
- Cart access via `useCart()` hook from `CartContext`.
- Links use react-router `<Link>` / `<NavLink>`, never `<a>` for internal nav.
- Icons are inline SVGs (no icon library). Keep stroke-based, `currentColor`, consistent `strokeWidth`.
- Prices arrive as **strings** from the backend (`"49.99"`). Use `formatPrice()` from constants for display. Use `Number(x)` for arithmetic.
- Category emojis on the storefront are replaced by brand avif/webp/gif icons — use the shared `CATEGORY_ICONS` map (`src/components/ui/CategoryIcons.tsx`), never hand-roll per page.
- Every confirmation pop-up uses the shared `<ConfirmDialog>` (`src/components/ui/ConfirmDialog.tsx`). Never use native `window.confirm()` / `window.alert()`.

### Product Gallery

- `<ProductGallery>` (`src/components/ui/ProductGallery.tsx`) is the single renderer for product imagery on the detail page — never hand-roll an `<img>` wall from `product.product_image_urls` (max 5, index 0 = cover).
- **Desktop layout rule (do not regress):** the gallery is NEVER sticky/pinned. `.product-image-container` in `src/pages/product/ProductDetailPage.css` keeps `max-height: calc(100dvh - var(--nav-height) - 150px)` with no `position: sticky`, so it stays top-aligned with the info column and can never overflow the viewport bottom. `e2e/product-gallery.spec.ts` asserts both (≤2px top alignment, no viewport overflow).
- Admin image editing goes through `ProductImagesUploader` + `useProductGallery` (≤5 images, cover = first slide); the old single-image `ProductImageUploader` was removed.

### API Patterns

- All backend calls go through `api<T>(path, options)` from `src/api/client.ts`.
- The wrapper normalizes the backend's inconsistent envelope (`data` / `row` / `updated_row`, `success` as boolean or string).
- Returns a discriminated union: `{ ok: true; data: T }` | `{ ok: false; message: string }`.
- Vite proxies `/api` → `http://localhost:3000` (see `vite.config.ts`).

### Current State (backend wired)

Products, orders, AND site settings are live from the backend API. Each domain has a thin client mirroring the contract 1:1 — `src/api/products.ts`, `src/api/orders.ts`, `src/api/settings.ts` — built on `api()` (`src/api/client.ts`, `ApiResult<T>` union). Admin mutations attach a Clerk Bearer token via `getAdminToken` (AdminAuthContext). Pages load through `useAsync` + thrown-error loaders (`fetchAllProducts`, `fetchOrderSummaries`, `fetchOrderDetail`, `fetchOrderReceipt`) and render `<LoadingSpinner>` / `<ErrorState>` / NotFoundError states.

- **Checkout Submission:** POSTs `CreateOrderPayload` / `CheckoutPayload` (client info with mandatory cédula `V-12345678`, `delivery_type`, `payment_method`, `items`), re-validates cart stock against the live catalog before submitting (blocking `<StockNotice>` review), and navigates to `/confirmation/:orderToken` using the unguessable `order_token` UUID returned by `POST /orders`.
- **Order Confirmation:** Reads `orderToken` from route params and loads receipt via `fetchOrderReceipt(orderToken)` (`GET /api/orders/receipt/:token`, public/unauthenticated), supporting page refresh and fallback router state.
- **Admin Orders & Detail:** `fetchOrderDetail(orderId, auth)` accesses `GET /api/orders/:id` with Clerk Bearer auth. Orders list features accessible full-card touch navigation to order details, Cédula/Phone display, delivery/payment chips, and direct one-click WhatsApp chat links (`getWhatsAppLink()`). Includes RFC 4180 UTF-8 BOM CSV export (`exportOrdersToCsv`).
- **Admin In-Store Order Creation (POS Mode):** Accessible at `/tokki-admin/orders/new` (`ADMIN_ROUTES.createOrder`). Features POS product catalog picker (`AdminProductPicker`) with real-time search, category filter chips, and stock limits; one-tap walk-in customer autofill (`⚡ Cliente en Mostrador`); full input sanitization and validation for names, cédula format (`V-12345678`), and phone numbers; delivery & payment method selectors; auto-approval option for immediate counter payment (`approveOrder`); and instant redirection to `OrderDetailPage`. Modularized with `CustomerFormCard`, `OrderSummaryCard`, and `useAdminOrderCreator` (100/100 React Doctor score).
- **Admin Dashboard Analytics:** Interactive timeframe filters (`Días`, `Semanas`, `Meses`), metric toggle (`Ingresos ($)` vs `Pedidos (#)`), and distribution breakdown (`Por Estado`, `Por Pago`, `Por Entrega`). Highlights top best-selling products (`topProducts.ts`) and direct link to low stock items (`/tokki-admin/products?stock=low`).
- **Delivery & Payment Labels:** `getDeliveryLabel(slug)` and `getPaymentLabel(slug)` in `src/constants/index.ts` handle case/separator variations, alias fallbacks (`delivery_method`, `payment_type`), and default to `"No especificado"`.
- **Status Badge:** `<StatusBadge status={...} />` safely defaults undefined/unknown status to `'pending'`.
- **Cart & Catalog Caching:** (`src/context/CartContext.tsx` & `src/store/localStore.ts`) persists the cart client-side in `localStorage` (`tokki_cart_v1`). Catalog reads (`fetchAllProducts` via `src/api/catalogCache.ts`) use in-flight request deduplication and a 60s TTL cache (invalidated on admin product mutations), while `fetchProductDetail` (`src/api/productDetail.ts`) fetches `GET /api/products/:id` individually. Orders talk directly to the backend API (`src/api/orders.ts`). All mock seed data has been removed from git and `.gitignore`d.
- **SEO, Open Graph & Indexing:** `usePageMeta` (`src/hooks/usePageMeta.ts`) sets per-route `document.title`, `<meta name="description">`, `<link rel="canonical">`, `og:url`, and `robots` (`noindex, nofollow` on cart, checkout, confirmation, admin, and 404). In production, `server/og-server.mjs` serves dynamic `/sitemap.xml`, normalizes trailing slashes with `301`, injects per-route `<title>`/`<meta>`/`canonical`/`og:url` into `dist/index.html`, serves Open Graph & Twitter Card HTML for social crawlers on `/products/:id`, and returns real HTTP `404` + `X-Robots-Tag: noindex, nofollow` for unknown or utility/admin routes.
- **Product Share:** Accessible `.share-btn` in `ProductDetailPage.tsx` triggers native `navigator.share` on mobile devices with product title, price, and canonical link; falls back on desktop to `navigator.clipboard.writeText` with toast feedback (`¡Enlace copiado al portapapeles! 🐰`).
- **Product Image Gallery (storefront):** `<ProductGallery>` (`src/components/ui/ProductGallery.tsx`, helper `galleryUtils.ts`) renders a swipeable scroll-snap carousel from `product.product_image_urls` (max 5; index 0 = cover / Portada) on the product detail page, with a counter badge (`1 / 3`), controls that auto-hide after a few seconds and reappear on tap/scroll, desktop prev/next arrows, and a floating frosted thumbnails pill tracking the active slide (`aria-current`). Products without a gallery fall back to the single legacy `product_image_url` (or the initial-letter placeholder). On desktop the gallery is NEVER sticky/pinned — `.product-image-container` in `src/pages/product/ProductDetailPage.css` uses `max-height: calc(100dvh - var(--nav-height) - 150px)` (no `position: sticky`) so the gallery stays top-aligned with the info column and can never overflow the viewport bottom; a Playwright regression test (`e2e/product-gallery.spec.ts`) asserts ≤2px alignment and no viewport overflow. Unit tests in `ProductGallery.test.tsx`.
- **Product Image Pipeline (admin, multi-image):** `ProductImagesUploader` (`src/pages/admin/products/ProductImagesUploader.tsx`) accepts up to `MAX_PRODUCT_IMAGES = 5` files per picker (JPG/PNG/WEBP pre-check, ≤5 MB each), then compresses each via `compressImage(file)` (`src/utils/compressImage.ts`): files ≤1 MB pass through untouched; larger files are canvas-downscaled to ≤1600 px and re-encoded as WebP q0.82 (JPEG fallback where WebP encoding is unsupported; one extra pass at q0.7 if still >1.5 MB; never throws — falls back to the original file). Previews use `URL.createObjectURL` (revoked on remove/discard and on modal unmount). The uploader is a carousel with a "Portada" cover badge, per-image Portada/Quitar actions, and a floating "+" button; upload orchestration lives in `useProductGallery.ts` — on save, a sequential queue uploads each file with one automatic retry after `RETRY_DELAY_MS` (1200 ms), then `reorderProductImages` syncs the final order. In `ProductFormModal`, an upload failure after the product row was committed keeps the modal open with a `role="alert"` recovery block ("Reintentar" / "Continuar sin ellas"); re-submitting Guardar in that state retries only the unfinished images (`savedProductIdRef` prevents duplicate product creation). The old single-image `ProductImageUploader` component was deleted. **Deploy note:** the SPA calls the API same-origin (`/api`), so the nginx server block serving the site must set `client_max_body_size 6M;` (nginx's 1 MB default 413s bigger uploads before Node sees them — Nov 2026 incident).
- **Product Gallery API:** `src/api/products.ts` mirrors the backend contract v0.10.0 §1.6–1.9 — `addProductImage` (multipart `POST /products/:id/images`, field `image`; the backend 409s beyond 5 images), `removeProductImageByUrl` (`DELETE /products/:id/images?url=` — removing the cover promotes the next image), and `reorderProductImages` (`PUT /products/:id/images/order`, body `{ urls }` must match the current set exactly; first URL = cover). The legacy single-image endpoints remain as compat wrappers (`uploadProductImage` / `removeProductImage` on `.../image`).
- **Notice Carousel (`NoticeCarousel` & `ChristmasNotice`):** `src/pages/catalog/NoticeCarousel.tsx` + `NoticeCarousel.css` wraps storefront notices in a horizontal scroll-snap carousel with pagination dots (generalized `NoticeSlide.variant?: string` → `.notice-carousel-dot--<variant>`), desktop prev/next arrows (`≥768px`), and 7 s autoplay (paused on hover, keyboard `:focus-visible`, or active touch and resuming on release; disabled under `prefers-reduced-motion: reduce`). `CatalogPage.tsx` reads live `SiteSettings` in parallel via `fetchSiteSettings()` (`active_event: null` by default → renders only `ShippingNotice` / `Envíos nacionales` without dots or arrows until activated in `/tokki-admin/dev`), and lazy-loads seasonal notice components (such as `ChristmasNotice`, frosted icy snow card with `--xmas-*` tokens in `src/index.css`) strictly through `SEASONAL_EVENTS` in `src/events/registry.ts` inside `<Suspense fallback={null}>` (0 KB downloaded when inactive).
- **Tech Lead Dev Tools (`/tokki-admin/dev`):** `DevToolsPage` (`src/pages/admin/devtools/DevToolsPage.tsx`, guarded by `<RequireRole roles={['tech']}>`) renders the **"Eventos de Temporada"** control card powered by `SEASONAL_EVENT_LIST`, `fetchSiteSettingsWithMeta({ useCache: false })`, and `updateSiteSettings` (`PATCH /api/settings`, Clerk Bearer token with `tech` role), with optimistic toggling, error rollback, and an amber banner when running against the dev-only local fallback.
- **Category Quick-Jump Bar (`CategoryJumpBar`):** `src/pages/catalog/CategoryJumpBar.tsx` + `CategoryJumpBar.css` renders a full-bleed pill strip (`width: 100%`, matching `.carousel-track`) between `<NoticeCarousel />` and the carousels whenever ≥2 categories are active. Centers pills when they fit; when overflowing, flanks the track with disabled-aware flex prev/next arrow buttons (`≥768px`, never overlapping pill text) and applies soft `mask-image` edge fades (`--fade-left`, `--fade-right`, `--fade-both`).
- **Scroll Memory (`ScrollMemory`):** `src/components/ScrollMemory.tsx` + `src/store/scrollMemory.ts` keeps per-route vertical scroll offsets strictly **in memory** during the active SPA session so back navigations (`<Link>`, `navigate(-1)`, browser Back) return where the user left off (with async layout clamping/re-application). Full page refreshes/reloads unmount `<ScrollMemory />`, clear any legacy `tokki_scroll_positions_v1` `sessionStorage` entry via `clearPersistedScrollMap()`, and start cleanly at `y = 0`.

### Seasonal Events & Feature Flags (`src/events/` + `/tokki-admin/dev`)

Storefront seasonal themes and surfaces are toggled dynamically from `/tokki-admin/dev` (tech lead only) without redeploying the frontend:

- **Data Model (`src/types/index.ts`):**
  - `SiteSettings`: `{ active_event: string | null; event_surfaces: EventSurfaces }`
  - `EventSurfaces`: `{ notice: boolean; hero: boolean }`
  - Safe defaults (`DEFAULT_SITE_SETTINGS`): `{ active_event: null, event_surfaces: { notice: true, hero: false } }`.
  - Valid `active_event` slugs match `EVENT_SLUG_RE = /^[a-z0-9_-]{1,32}$/` (or `null` for standard mode).
- **Backend & Client Contract (`src/api/settings.ts` ↔ `/api/settings`):**
  - `GET /api/settings` — **public** (no auth), responds with `Cache-Control: public, max-age=15` and `{ success: true, data: SiteSettings }` merged onto safe defaults from `tokki_shop.site_settings`.
  - `PATCH /api/settings` — **protected, `tech` role only** (`401` unauthenticated, `403` for `owner` or any non-`tech` role, `400` on invalid payload/slug/unknown keys, `Cache-Control: no-store`). Performs a transactional partial merge of `event_surfaces` so toggling one boolean never wipes the other.
  - `src/api/settings.ts` provides `fetchSiteSettings` / `fetchSiteSettingsWithMeta` (30s TTL in-memory cache + in-flight deduplication, never throws), `updateSiteSettings` (Bearer token via `getToken`, invalidates and refreshes cache on success), `normalizeSiteSettings`, and `invalidateSiteSettingsCache`.
  - **Dev-only fallback:** ONLY when `import.meta.env.DEV === true` and `/api/settings` returns `404` or is unreachable (`status === undefined`), reads/writes `localStorage` (`tokki_dev_site_settings_v1`, `source: 'local-fallback'`). In production (`!import.meta.env.DEV`), it **never** reads/writes `localStorage` or fakes a save — `GET` falls back to `DEFAULT_SITE_SETTINGS` (`source: 'default'`) and `PATCH` returns the failed `ApiResult` as-is.
- **Registry (`src/events/types.ts` & `src/events/registry.ts`):**
  - `SEASONAL_EVENTS` maps event slugs (e.g. `'christmas'`) to `SeasonalEventDefinition` metadata (`id`, `label`, `badge`, `description`) and optional lazy-loaded surfaces (`notice`, `hero`).
  - Helpers: `SEASONAL_EVENT_LIST`, `getSeasonalEvent` (`hasOwnProperty`-safe), `getAvailableSurfaces`, and `resolveActiveEventSurfaces`.

#### How to Add a New Season (e.g. Valentine's Day)

1. Create the lazy seasonal component(s) (e.g. `src/pages/catalog/ValentinesNotice.tsx` + co-located `.css`, and optionally a `hero` component).
2. Register one entry in `SEASONAL_EVENTS` inside `src/events/registry.ts` with `id` (matching `/^[a-z0-9_-]{1,32}$/`), `label`, `badge`, `description`, and lazy `notice` and/or `hero` surface definitions.
3. *(Optional)* Add `.notice-carousel-dot--<variant>` styling in `src/pages/catalog/NoticeCarousel.css` and seasonal `:root` design tokens in `src/index.css`.
4. **Zero changes needed** in `CatalogPage.tsx`, `DevToolsPage.tsx`, `src/api/settings.ts`, or `tokkiweb-backend` (the backend validates `active_event` generically against `/^[a-z0-9_-]{1,32}$/`).

---

## Skills & Quality Rules (Mandatory for Frontend Work)

All agents working on this codebase **must** adhere to the following skills and verification workflows:

### 1. `frontend-design` Skill
- **Sticker Sheet Aesthetic:** Pastel-pink scale (`--p1` to `--p5`), dark plum text (`#3d1a2e`), chunky `2–2.5px solid` borders, generous radius (cards `20px`, buttons `9999px`), pink-tinted drop shadows.
- **Typography:** `DynaPuff` (display/buttons/prices/labels) paired with `Sour Gummy` (body/forms/inputs). Local `@fontsource/*` only — never Google Fonts or system fonts.
- **Micro-Interactions & Spring Physics:** Hover effects use `cubic-bezier(.34, 1.56, .64, 1)`. Staggered reveals (`animationDelay`) for lists and cards.
- **No AI Slop / Generic Boilerplate:** No generic grey shadows, no bootstrap badges, no Tailwind/CSS-in-JS.

### 2. `react-doctor` Skill & ESLint Rules
- **React Diagnostics:** Run `pnpm run doctor` (or `pnpm exec react-doctor`; note `pnpm doctor` invokes pnpm's built-in CLI doctor) before finishing frontend work to prevent performance, accessibility, and architectural regressions (Target score: **100 / 100 Great**).
- **ESLint & Hooks:** Run `pnpm lint` (`eslint-plugin-react-hooks` flat config). Never suppress hook dependencies without explicit justification.
- **Component Hygiene:**
  - Hoist pure functions, validators, and static lookup maps to module scope.
  - Reset async loading state flags inside `try ... finally { setIsLoading(false); }`.
  - Never nest interactive focusable controls (no buttons/anchors inside `role="button"` or `<Link>` containers).
  - Memoize context provider values to prevent cascading re-renders.
  - Avoid bare array index keys where unique object attributes exist.

---

## Development Workflow & Focused Testing Policy

All development follows **Test-Driven Development (Red → Green → Refactor)** paired with **lean test-suite hygiene**:

1. **Red** — Before writing any production code, write a failing test that captures the expected behavior (component render/logic test, utility unit test, or layout/position E2E check).
2. **Green** — Write the minimal production code needed to make the test pass.
3. **Refactor & Prune** — Clean up code and tests while keeping all checks green; prune any temporary/superseded one-off test once covered by the core suite.

### What to Test (Always)

- **New features — always:** Cover new behavior and pure logic with Vitest tests (`Foo.tsx` → `Foo.test.tsx`, co-located).
- **New visual elements & their position — always:** Verify layout, positioning, alignment, and responsiveness via Playwright using presets from `e2e/viewports.ts`.
- **Regressions / breakage from new changes — always:** Run the core Vitest (`pnpm test:run`) and Playwright (`pnpm test:e2e`) suites plus `pnpm lint` and `pnpm build` before declaring any task complete — all must pass (**64 Vitest test files / 657 tests green** + **27 Playwright E2E tests green across 6 core specs**).
- **React Doctor — always mandatory:** `pnpm run doctor` (or `pnpm exec react-doctor`) is a core quality metric (Target: **100 / 100 Great**).

### Test Suite Hygiene & Pruning Rule (Mandatory)

- **Keep only core tests permanently.** Do not accumulate permanent one-off specs for individual categories, static copy tweaks, or historical fixes once verified.
- **Proactively prune** temporary or superseded one-off feature/category/styling tests once the behavior is verified and covered by the core suite (`e2e/responsive-layout-audit.spec.ts` and generic invariant tests like `CategoryIcons.test.tsx`).
- **Never weaken, skip, or delete a failing test to hide a bug** — fix the code instead. Only prune redundant or superseded one-off tests while keeping all core regression guards intact.
- Pure logic (validators, formatters, sanitizers, link generators) is unit-tested directly; UI components get behavior tests (what the user sees/does), not snapshot-only tests.

### Playwright E2E & Visual Testing Environment

Playwright is configured for browser rendering, layout spacing, accessibility, and visual verification:

- **Config File**: `playwright.config.ts`
- **Core Spec Directory (`e2e/*.spec.ts`)** (isolated from Vitest via `exclude: ['**/e2e/**', ...]` in `vite.config.ts`):
  - `e2e/responsive-layout-audit.spec.ts` — Full storefront & admin asset, overflow, distortion, header, icon, and interactive-overlap audit across `CORE_AUDIT_VIEWPORTS`.
  - `e2e/product-gallery.spec.ts` — Product detail gallery carousel, thumbnails, legacy fallback, and desktop non-sticky alignment guard.
  - `e2e/category-jump-bar.spec.ts` — Active category quick-jump pills, full-width overflow arrows/fades, centering, and smooth scroll landing.
  - `e2e/notice-carousel.spec.ts` — Seasonal Christmas & shipping notice carousel layout, pagination switching, desktop arrow clearance, default-off (`active_event: null`) behavior, and `/tokki-admin/dev` live toggle flow across viewports.
  - `e2e/global-search.spec.ts` — Desktop inline pill & mobile overlay search, live filtering, Enter navigation, and empty-state category pills.
  - `e2e/scroll-restoration.spec.ts` — In-memory per-route scroll restoration, unvisited top-scroll, clamping, and reload flush.
- **Dedicated Port**: `5199` with `--strictPort` (prevents port collisions with local development servers on `5173`/`5174`).
- **WebServer Hook**:
  ```ts
  webServer: {
    command: 'pnpm dev --port 5199 --host 127.0.0.1 --strictPort',
    url: 'http://127.0.0.1:5199',
    reuseExistingServer: !process.env.CI,
    timeout: 30 * 1000,
    env: {
      VITE_ADMIN_DEV_BYPASS: 'true',
    },
  }
  ```
- **In-Memory Auth Bypass Rule (CRITICAL for Agents)**:
  - When testing admin flows with Playwright, pass `VITE_ADMIN_DEV_BYPASS: 'true'` **strictly in-memory** via `webServer.env` or inline environment variables.
  - **NEVER** write or leave `VITE_ADMIN_DEV_BYPASS=true` in persistent `.env` or `.env.local` files on disk.
  - `AdminClerkProvider` and `Header` automatically honor the bypass flag without mounting `@clerk/*` during automated test runs.
- **API Mocking Pattern**:
  Mock backend endpoints within test specs using `page.route`:
  ```ts
  await page.route('**/api/orders', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: [...],
      }),
    });
  });
  ```
- **Commands**:
  - Run all E2E tests: `pnpm test:e2e` (screenshots are skipped during routine runs for speed; set `E2E_SCREENSHOTS=1` to save audit PNGs)
  - Install browser binaries: `npx playwright install chromium`
- **Output Artifacts & No Hardcoded Paths Rule**:
  - **NEVER** hardcode OS-specific paths (`/home/...`, `C:\...`) or raw `'test-results/...'` strings in Playwright specs (`e2e/*.spec.ts`).
  - Always use `testInfo.outputPath('<filename>.png')` so Playwright isolates screenshots and traces per test and per resolution project inside `test-results/` and `playwright-report/` (both ignored in `.gitignore`).
- **Multi-Viewport & Modern Resolution Testing Rule**:
  - Canonical viewport presets live in `e2e/viewports.ts`: `VIEWPORTS` (`mobile-360`, `mobile-375`, `tablet-768`, `laptop-1280`, `desktop-1440`, `desktop-1680`, `desktop-1920`) and `CORE_AUDIT_VIEWPORTS` (`mobile-360`, `tablet-768`, `desktop-1680`).
  - `playwright.config.ts` registers `audit-<viewport>` projects executing `e2e/responsive-layout-audit.spec.ts` across `CORE_AUDIT_VIEWPORTS` (`pnpm test:e2e` runs everything; `pnpm test:e2e --project=audit-desktop-1680` targets a single resolution).
  - Any new or modified responsive UI/layout E2E spec **must** import viewport presets from `e2e/viewports.ts` and validate across mobile, tablet, and wide desktop resolutions (including `1680×900`) — never test only a single screen size. Prune temporary specs once absorbed into `responsive-layout-audit.spec.ts` or core invariants.

---

## Categories

Defined in `src/constants/index.ts`. The catalog page auto-generates a carousel per category. Each category has a brand asset (`avif`/`webp`/`gif`) in `CATEGORY_ICONS` (`src/components/ui/CategoryIcons.tsx`) shown instead of the emoji on the catalog, category page, and admin product filter chips.

| Category            | Emoji | Product Examples                          |
|---------------------|-------|-------------------------------------------|
| Regalos listo para entrega | 🎄 | Ready-to-deliver curated gift sets & holiday packs (pinned above Todos) |
| Menos de un dolar      | 💵    | Stickers, dulces y accesorios de menos de $1 |
| Zona KPOP           | 🎤    | Photocards, lightsticks, idol stickers    |
| Albumes             | 💿    | K-Pop albums, photocards, digipacks, CDs  |
| Maquillaje          | 💄    | Lip balms, gloss, eyeshadow, tints, liner |
| Skincare            | 🧴    | Face masks, serums, eye patches, sunscreen|
| Accesorios          | 💎    | Chains, necklaces, rings, earrings, clips |
| Llaveros            | 🔑    | Acrylic keychains, plush keychain charms  |
| Lentes de Contacto  | 👁️    | Colored cosmetic contact lenses           |
| Pines & Chapas      | 📌    | Enamel pins, pin sets                     |
| Ropa                | 👗    | Crop tops, socks, hats, kawaii sets       |
| Bolsos y Carteras   | 👜    | Kawaii backpacks, tote bags, plush purses |
| Dulces & Comida Asiatica | 🍡 | Mochi, Pepero, Hi-Chew, Kit Kat, Ramune |
| Peluches                  | 🧸    | Plushies, stuffed animals, keychains      |
| Figuras                   | 🦸    | Anime figures, scale models, collectibles |
| Papeleria                 | 📝    | Notebooks, pens, stickers, planners, stationery |
| Bolsas o cajas de regalo  | 🎁    | Gift boxes, gift bags, wrapping kits      |
| Cosplays                    | 🎭    | Cosplay outfits, wigs, accessories        |
| Para ellos                  | 🕷️    | Men's items, masculine gifts              |
| Regalos de pareja           | 💑    | Couple gifts, matching sets               |
| Bloques de construccion     | 🧱    | Nano blocks, lego hearts, floral bouquets |
| Otros                     | 🛍️    | Stickers, notebooks, totes                |

To add a new category: add it to `CATEGORIES` in constants, add an entry + asset import in `CATEGORY_ICONS` (`src/components/ui/CategoryIcons.tsx`, with aliases in `CATEGORY_ALIASES`), add its slug to `KNOWN_CATEGORY_SLUGS` in `server/og-server.mjs`, add a `/categorias/<slug>` block to `public/sitemap.xml`, and the catalog page will auto-render a new carousel (empty categories are skipped until a product carries that `category` string).

## Phone numbers & WhatsApp (checkout & admin)

- `COUNTRY_CODES` in `src/constants/index.ts` covers ~90 countries with per-country E.164 national digit counts, placeholder hints, and leading-zero normalization.
- Helpers: `normalizePhoneNumber(country, raw)`, `validatePhoneNumber(country, raw)`, `getCountryHint(country)`.
- Checkout shows live E.164 preview chip and blocks submission with a branded toast on invalid input. Phone input includes guidance hint: `"Número para coordinar entrega y pago vía WhatsApp"`.
- Admin links: `getWhatsAppLink(phone, orderId, customerName)` in `src/utils/whatsapp.ts` generates direct one-click WhatsApp chat links (`https://wa.me/<digits>?text=...`) for instant communication with buyers.

---

## Do's and Don'ts

### Do

- Use the pink palette tokens (`--p1` through `--p5`) for all decorative color
- Keep the sticker aesthetic: chunky borders, generous radius, pink-tinted shadows
- Write all user-facing text in Spanish (Venezuelan dialect where relevant)
- Co-locate CSS with its component
- Use `formatPrice()` and `formatDate()` from constants — never raw number formatting
- Make layouts full-width and responsive; carousels edge-to-edge
- Test new visual elements & layout positions across mobile, tablet, and wide desktop presets from `e2e/viewports.ts` (including `1680×900`), write Playwright screenshots via `testInfo.outputPath(...)`, and prune redundant one-off specs once covered by `responsive-layout-audit.spec.ts`
- Run `pnpm run doctor`, `pnpm lint`, `pnpm build`, `pnpm test:run`, and `pnpm test:e2e` on every feature/fix
- Preserve existing comments and docstrings unless directly modifying that code

### Don't

- Don't use Tailwind, CSS modules, or styled-components
- Don't add new font families — stick to DynaPuff / Sour Gummy (Baloo 2 / Quicksand / Fredoka are fallbacks only)
- Don't use grey shadows — always tint with `rgba(230,139,190,...)`
- Don't hardcode `max-width` on full-bleed pages (catalog, category) that clips carousel content
- Don't cap full-bleed horizontal strips (carousels, `CategoryJumpBar`) with a narrow `max-width`
- Don't hardcode screenshot or artifact output paths in Playwright specs
- Don't use `overflow-x: clip` on containers that hold scrollable carousels
- Don't bypass the `api()` wrapper for backend calls
- Don't use English for UI copy (buttons, labels, empty states, etc.)
- Don't make code changes on your own unless the user has explicitly approved your plan first — always present the proposed plan and wait for approval before editing files or running mutating commands

---

## Auth & Admin Routing (Clerk)

- The admin panel lives under the hidden path `ADMIN_PATH` (`src/lib/auth.ts`, default `/tokki-admin`). The URL is security-by-obscurity only; real access control is Clerk.
- Clerk roles come from `user.publicMetadata.role`: `owner` (full admin) and `tech` (full admin + Dev Tools at `/tokki-admin/dev`).
- Auth is abstracted behind `useAdminAuth()` (`src/components/auth/useAdminAuth.ts`) + `<AuthProvider>` (`src/components/auth/AdminAuth.tsx`). Consumers NEVER call Clerk hooks directly, so the app also runs without Clerk (dev bypass via `VITE_ADMIN_DEV_BYPASS=true`).
- Guard sections with `<RequireRole roles={[...]}>` (`src/components/auth/RequireRole.tsx`).
- Env: `VITE_CLERK_PUBLISHABLE_KEY` (required in prod), `VITE_ADMIN_DEV_BYPASS` (dev only, never prod), `VITE_API_URL`, `VITE_PUBLIC_SITE_URL` (runtime variable consumed by `server/og-server.mjs` for OG embed generation — the `index.html` OG/canonical tags ship hardcoded to the production domain; see `.env.example`).
- See `.env.example` for the shape. Never commit a real publishable key.
