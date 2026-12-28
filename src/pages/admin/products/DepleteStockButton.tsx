import { useState } from 'react';
import { depleteAllStock } from '../../../api/products';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';

interface DepleteStockButtonProps {
  inStockCount: number;
  auth?: { getToken?: () => Promise<string | null> };
  onDepleted: () => void;
  onToast: (message: string) => void;
}

export function DepleteStockButton({
  inStockCount,
  auth,
  onDepleted,
  onToast,
}: DepleteStockButtonProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isDepleting, setIsDepleting] = useState(false);

  const confirmDepleteAllStock = async () => {
    if (isDepleting) return;
    setDialogOpen(false);
    setIsDepleting(true);
    try {
      const result = await depleteAllStock(auth);
      if (!result.ok) {
        onToast(result.message);
        return;
      }
      onDepleted();
      const count = result.data?.updated_count ?? 0;
      onToast(
        count > 0
          ? `Stock agotado en ${count} ${count === 1 ? 'producto' : 'productos'}`
          : 'Todo el inventario ya estaba en 0',
      );
    } finally {
      setIsDepleting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-deplete-stock"
        onClick={() => setDialogOpen(true)}
        disabled={isDepleting || inStockCount === 0}
        title={
          inStockCount === 0
            ? 'Todo el inventario ya está agotado'
            : 'Poner en 0 el stock de todos los productos'
        }
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <line x1="5.6" y1="5.6" x2="18.4" y2="18.4" />
        </svg>
        {isDepleting ? 'Agotando...' : 'Agotar stock'}
      </button>

      <ConfirmDialog
        open={dialogOpen}
        variant="danger"
        title="¿Agotar todo el inventario?"
        message={
          <>
            El stock de{' '}
            <strong>todos los productos ({inStockCount} con stock disponible)</strong> pasará a{' '}
            <strong>0</strong>. Esta acción <strong>no se puede revertir</strong>.
          </>
        }
        confirmLabel="Sí, agotar todo"
        onConfirm={confirmDepleteAllStock}
        onCancel={() => setDialogOpen(false)}
      />
    </>
  );
}

export default DepleteStockButton;
