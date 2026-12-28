import { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchAllProducts, archiveProduct } from '../../../api/products';
import { useAsync } from '../../../hooks/useAsync';
import { useAdminAuth } from '../../../components/auth/useAdminAuth';
import type { Product } from '../../../types';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import LoadingSpinner from '../../../components/ui/LoadingSpinner';
import ErrorState from '../../../components/ui/ErrorState';
import ProductFormModal from './ProductFormModal';
import { ProductFilterToolbar, type StockFilter } from './ProductFilterToolbar';
import { ProductAdminGrid } from './ProductAdminGrid';
import { DepleteStockButton } from './DepleteStockButton';
import { useQuickStockUpdate } from './useQuickStockUpdate';
import { exportProductsToCsv } from '../../../utils/exportProducts';
import { sortProducts, type SortOption } from '../../../utils/productSort';
import './ProductManagementPage.css';

function parseStockFilter(raw: string | null): StockFilter {
  if (raw === 'alert' || raw === 'low' || raw === 'in' || raw === 'out') {
    return raw;
  }
  return 'all';
}

function matchesStockFilter(product: Product, stock: StockFilter): boolean {
  if (stock === 'all') return true;
  const isOut = product.qty_available === 0 || !product.in_stock;
  const isLow = product.in_stock && product.qty_available > 0 && product.qty_available <= 3;
  if (stock === 'in') return !isOut;
  if (stock === 'low') return isLow;
  if (stock === 'out') return isOut;
  return isLow || isOut;
}

function matchesVisibleProduct(
  product: Product,
  category: string,
  stock: StockFilter,
  queryLower: string,
  adjustedIds: ReadonlySet<number>,
): boolean {
  if (category !== 'Todos' && product.category !== category) return false;
  if (queryLower && !product.product_name.toLowerCase().includes(queryLower)) return false;
  return adjustedIds.has(product.product_id) || matchesStockFilter(product, stock);
}

function findProductByEditParam(products: Product[], editParam: string | null): Product | null {
  if (!editParam || !/^\d+$/.test(editParam)) return null;
  const id = Number(editParam);
  return products.find(p => p.product_id === id) ?? null;
}

export default function ProductManagementPage() {
  const { data, isLoading, isError, retry } = useAsync(fetchAllProducts, []);
  const products = useMemo(() => data ?? [], [data]);
  const { getAdminToken } = useAdminAuth();
  // Stable auth handle for API calls (Bearer via Clerk when mounted)
  const auth = useMemo(
    () => (getAdminToken ? { getToken: getAdminToken } : undefined),
    [getAdminToken],
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const stock = parseStockFilter(searchParams.get('stock'));
  const editParam = searchParams.get('edit');
  const isNewFromUrl = searchParams.get('new') === '1';

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('Todos');
  const [sort, setSort] = useState<SortOption>('recent');
  const [toast, setToast] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Product | null>(null);
  const [imageErrorOpen, setImageErrorOpen] = useState(false);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2500);
  }, []);

  const {
    displayProducts,
    savingIds,
    adjustedIds,
    adjustStock,
    clearAdjustedPins,
    resetOverrides,
  } = useQuickStockUpdate({ products, auth, onToast: showToast });

  const handleStockChange = useCallback((newStock: StockFilter) => {
    clearAdjustedPins();
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      if (newStock === 'all') {
        next.delete('stock');
      } else {
        next.set('stock', newStock);
      }
      return next;
    }, { replace: true });
  }, [clearAdjustedPins, setSearchParams]);

  const clearModalParams = useCallback(() => {
    setSearchParams(prev => {
      if (!prev.has('edit') && !prev.has('new')) return prev;
      const next = new URLSearchParams(prev);
      next.delete('edit');
      next.delete('new');
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const urlEditingProduct = useMemo(
    () => findProductByEditParam(displayProducts, editParam),
    [editParam, displayProducts],
  );

  const activeEditingProduct = editingProduct ?? (isNewFromUrl ? null : urlEditingProduct);
  const modalOpen = isModalOpen || urlEditingProduct !== null || isNewFromUrl;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matches = displayProducts.filter(p =>
      matchesVisibleProduct(p, category, stock, q, adjustedIds),
    );
    // Newest-first default (storefront parity); the choice stays local, not in the URL
    return sortProducts(matches, sort);
  }, [displayProducts, category, stock, search, sort, adjustedIds]);

  const openAddModal = () => {
    clearModalParams();
    setEditingProduct(null);
    setIsModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    clearModalParams();
    setEditingProduct(product);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingProduct(null);
    clearModalParams();
  };

  const handleModalSuccess = (message: string) => {
    closeModal();
    resetOverrides();
    retry();
    showToast(message);
  };

  const handleArchive = (productId: number) => {
    setArchiveTarget(products.find(p => p.product_id === productId) ?? null);
  };

  const inStockCount = useMemo(
    () => displayProducts.filter(p => p.qty_available > 0 || p.in_stock).length,
    [displayProducts],
  );

  const confirmArchive = async () => {
    if (!archiveTarget || !auth) return;
    const result = await archiveProduct(archiveTarget.product_id, auth);
    setArchiveTarget(null);
    if (!result.ok) {
      showToast(result.message);
      return;
    }
    retry();
    showToast('Producto archivado');
  };

  const clearFilters = () => {
    setSearch('');
    setCategory('Todos');
    setSort('recent');
    handleStockChange('all');
  };

  const hasActiveFilters = search.trim() !== '' || category !== 'Todos' || stock !== 'all' || sort !== 'recent';

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  if (isLoading || isError) {
    return (
      <div className="page product-management-page">
        <header className="page-header">
          <div>
            <h1 className="page-title">Productos <span>({products.length})</span></h1>
          </div>
          <button className="btn btn-primary" onClick={openAddModal}>
            Agregar producto
          </button>
        </header>
        {isError ? <ErrorState onRetry={retry} /> : <LoadingSpinner fullPage />}
      </div>
    );
  }

  return (
    <div className="page product-management-page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Productos <span>({products.length})</span></h1>
        </div>
        <div className="products-header-actions">
          <button className="btn btn-primary" onClick={openAddModal}>
            Agregar producto
          </button>
          <button
            type="button"
            className="btn btn-export-csv"
            onClick={() => exportProductsToCsv(filtered)}
            disabled={filtered.length === 0}
            title={filtered.length === 0 ? 'No hay productos para exportar' : 'Exportar productos a CSV'}
            aria-label="Exportar productos a CSV"
          >
            <span className="export-icon" aria-hidden="true">📥</span>
            Exportar CSV
          </button>
          <DepleteStockButton
            inStockCount={inStockCount}
            auth={auth}
            onDepleted={() => {
              resetOverrides();
              retry();
            }}
            onToast={showToast}
          />
        </div>
      </header>

      <ProductFilterToolbar
        search={search}
        category={category}
        stock={stock}
        sort={sort}
        filteredCount={filtered.length}
        totalCount={products.length}
        onSearchChange={setSearch}
        onCategoryChange={setCategory}
        onStockChange={handleStockChange}
        onSortChange={setSort}
      />

      <ProductAdminGrid
        products={filtered}
        hasActiveFilters={hasActiveFilters}
        savingProductIds={savingIds}
        onClearFilters={clearFilters}
        onEdit={openEditModal}
        onArchive={handleArchive}
        onAdjustStock={adjustStock}
      />

      {modalOpen && (
        <ProductFormModal
          key={activeEditingProduct ? String(activeEditingProduct.product_id) : 'new'}
          open={modalOpen}
          editingProduct={activeEditingProduct}
          auth={auth}
          onClose={closeModal}
          onSuccess={handleModalSuccess}
          showToast={showToast}
          onImageTooLarge={() => setImageErrorOpen(true)}
        />
      )}

      {toast && (
        <div className="product-toast" role="status">
          {toast}
        </div>
      )}

      <ConfirmDialog
        open={archiveTarget !== null}
        variant="danger"
        title="¿Archivar producto?"
        message={
          <>
            <strong className="archive-product-name">{archiveTarget?.product_name}</strong> se quitará de la tienda.{' '}
            Esta acción <strong>no se puede revertir</strong>.
          </>
        }
        confirmLabel="Sí, archivar"
        onConfirm={confirmArchive}
        onCancel={() => setArchiveTarget(null)}
      />

      <ConfirmDialog
        open={imageErrorOpen}
        variant="warning"
        title="Imagen muy pesada"
        message="La imagen no puede superar los 5 MB. Prueba con una más liviana."
        confirmLabel="Entendido"
        onConfirm={() => setImageErrorOpen(false)}
        onCancel={() => setImageErrorOpen(false)}
      />
    </div>
  );
}
