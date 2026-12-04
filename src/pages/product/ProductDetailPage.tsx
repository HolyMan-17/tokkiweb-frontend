import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import './ProductDetailPage.css';
import { fetchProductDetail } from '../../api/productDetail';
import { useAsync } from '../../hooks/useAsync';
import { DEFAULT_DOC_DESCRIPTION, usePageMeta } from '../../hooks/usePageMeta';
import { buildProductJsonLd } from '../../utils/structuredData';
import { formatEffectivePrice } from '../../utils/pricing';
import { isProductAvailable } from '../../utils/stock';
import { useCartActions } from '../../context/CartContext';
import { ROUTES } from '../../lib/routes';
import QuantitySelector from '../../components/ui/QuantitySelector';
import PriceDisplay from '../../components/ui/PriceDisplay';
import ErrorState from '../../components/ui/ErrorState';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ProductGallery from '../../components/ui/ProductGallery';
import beatingHeart from '../../assets/beating_heart.webp';
import sparklesGif from '../../assets/sparkles.webp';

interface ToastState {
  message: string;
  icon: string;
}

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCartActions();
  const { data: product, isLoading, isError, retry } = useAsync(
    () => fetchProductDetail(Number(id)),
    [id],
  );

  const [quantity, setQuantity] = useState(1);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const galleryImages = product?.product_image_urls?.length
    ? product.product_image_urls
    : product?.product_image_url
      ? [product.product_image_url]
      : [];

  const numericId = Number(id);
  const fallbackCanonical =
    Number.isFinite(numericId) && numericId > 0 ? ROUTES.product(numericId) : undefined;
  const pageMeta = useMemo(() => {
    if (product) {
      const desc = product.product_description?.trim()
        ? `${product.product_description.trim()} • Envíos a toda Venezuela 🐰`
        : DEFAULT_DOC_DESCRIPTION;
      return {
        title: `${product.product_name} — ${formatEffectivePrice(product)} | Tokki Shop`,
        description: desc,
        canonicalPath: ROUTES.product(product.product_id),
        jsonLd: buildProductJsonLd(product),
      };
    }
    if (!isLoading && !isError) {
      return {
        title: 'Producto no encontrado | Tokki Shop',
        noindex: true,
      };
    }
    return { canonicalPath: fallbackCanonical };
  }, [product, isLoading, isError, fallbackCanonical]);
  usePageMeta(pageMeta);

  const triggerToast = useCallback((message: string, icon = beatingHeart) => {
    setToast({ message, icon });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3000);
  }, []);

  if (isLoading) {
    return <LoadingSpinner fullPage />;
  }

  if (isError) {
    return <ErrorState onRetry={retry} />;
  }

  if (!product) {
    return (
      <div className="page product-not-found">
        <h2 className="page-title">Producto no encontrado</h2>
        <button className="btn btn-primary mt-md" onClick={() => navigate(ROUTES.home)}>
          Volver al inicio
        </button>
      </div>
    );
  }

  const available = isProductAvailable(product);

  const handleAddToCart = () => {
    if (!available) return;
    addItem(product, quantity);
    triggerToast('¡Agregado al carrito!', beatingHeart);
  };

  const handleShare = async () => {
    const formattedPrice = formatEffectivePrice(product);
    const shareTitle = `${product.product_name} — ${formattedPrice} | Tokki Shop`;
    const shareText = `¡Mira este producto en Tokki Shop! 🐰✨\n${product.product_name} — ${formattedPrice}`;
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${ROUTES.product(product.product_id)}`
        : '';

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          return;
        }
      }
    }

    // Fallback for desktop: Copy to clipboard
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        triggerToast('¡Enlace copiado al portapapeles! 🐰', sparklesGif);
        return;
      } catch {
        // Fallback gracefully
      }
    }

    triggerToast('¡Enlace copiado al portapapeles! 🐰', sparklesGif);
  };

  return (
    <div className="page product-detail-page">
      <nav className="detail-nav">
        <Link to={ROUTES.home} className="back-link text-primary font-semibold">
          ← Volver
        </Link>
        <button
          type="button"
          className="share-btn text-primary font-semibold"
          onClick={handleShare}
          aria-label={`Compartir ${product.product_name}`}
        >
          <svg
            className="share-icon"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="18" cy="5" r="3" />
            <circle cx="6" cy="12" r="3" />
            <circle cx="18" cy="19" r="3" />
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
          </svg>
          <span>Compartir</span>
        </button>
      </nav>

      <ProductGallery name={product.product_name} images={galleryImages} />

      <div className="product-info stagger">
        <h1 className="product-name">{product.product_name}</h1>
        <div className="product-price">
          <PriceDisplay product={product} showBadge size="detail" />
        </div>
        
        <div className="product-badges">
          {available ? (
            <span className="badge badge-stock">En stock ({product.qty_available})</span>
          ) : (
            <span className="badge badge-out-of-stock">Agotado</span>
          )}
        </div>

        <p className="product-description">
          {product.product_description}
        </p>

        {available && (
          <div className="quantity-section">
            <span className="form-label">Cantidad</span>
            <QuantitySelector
              value={quantity}
              onChange={setQuantity}
              min={1}
              max={product.qty_available}
            />
          </div>
        )}

        <div className="action-section">
          <button
            className="btn btn-primary btn-lg btn-block"
            disabled={!available}
            onClick={handleAddToCart}
          >
            {available ? 'Agregar al carrito' : 'Producto agotado'}
          </button>
        </div>
      </div>

      {toast && (
        <div className="toast animate-slideUp">
          <img src={toast.icon} alt="" className="toast-bag" width={190} height={180} />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
