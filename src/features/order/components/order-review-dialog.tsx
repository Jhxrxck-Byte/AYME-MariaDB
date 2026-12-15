import { useEffect, useRef } from "react";
import type { ProductCategory } from "@/lib/catalog/defaults";
import {
  buildConfirmedOrderWhatsappUrl,
  formatPrice,
} from "@/features/order/lib/order-message";
import type {
  ConfirmedOrderReceipt,
  OrderLine,
  SelectedAddonLine,
} from "@/features/order/types";

type OrderReviewDialogProps = {
  open: boolean;
  customerName: string;
  items: OrderLine[];
  selectedAddons: SelectedAddonLine[];
  categories: ProductCategory[];
  total: number;
  observations: string;
  whatsappNumber: string;
  confirmedReceipt: ConfirmedOrderReceipt | null;
  submitting: boolean;
  error: string;
  onClose: () => void;
  onConfirm: () => void;
};

export function OrderReviewDialog({
  open,
  customerName,
  items,
  selectedAddons,
  categories,
  total,
  observations,
  whatsappNumber,
  confirmedReceipt,
  submitting,
  error,
  onClose,
  onConfirm,
}: OrderReviewDialogProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeButtonRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, onClose, submitting]);

  if (!open) return null;

  return (
    <div
      className="order-review-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <section
        className="order-review-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-review-title"
        tabIndex={-1}
      >
        <header className="order-review-heading">
          <div>
            <span>
              {confirmedReceipt ? "PEDIDO REGISTRADO" : "UN ÚLTIMO VISTAZO"}
            </span>
            <h2 id="order-review-title">
              {confirmedReceipt ? "¡Gracias por tu pedido!" : "Revisa tu pedido"}
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="order-review-close"
            aria-label="Cerrar resumen"
            onClick={onClose}
            disabled={submitting}
          >
            ×
          </button>
        </header>

        {confirmedReceipt ? (
          <div className="order-review-success" role="status">
            <p>
              Tu pedido ya quedó registrado en Atención y Cocina para{" "}
              <strong>Recojo en tienda</strong>.
            </p>
            <strong>{confirmedReceipt.orderNumber}</strong>
            <p>
              Total confirmado:{" "}
              <strong>{formatPrice(confirmedReceipt.total)}</strong>
            </p>
            <a
              className="order-review-whatsapp"
              href={buildConfirmedOrderWhatsappUrl(
                confirmedReceipt,
                whatsappNumber,
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
                <path
                  fill="currentColor"
                  d="M16.02 3a12.8 12.8 0 0 0-10.9 19.5L3.4 29l6.7-1.7A12.8 12.8 0 1 0 16.02 3Zm0 23.3c-1.9 0-3.8-.5-5.4-1.5l-.4-.2-4 .99 1.06-3.9-.26-.41a10.5 10.5 0 1 1 9 5.03Zm5.77-7.86c-.32-.16-1.9-.94-2.2-1.04-.3-.11-.51-.16-.73.16-.21.32-.84 1.04-1.03 1.25-.19.22-.38.24-.7.08-.33-.16-1.38-.51-2.63-1.63-.97-.87-1.63-1.95-1.82-2.28-.19-.32-.02-.5.14-.66.14-.14.32-.38.49-.57.16-.19.21-.32.32-.54.1-.21.05-.4-.03-.56-.08-.16-.73-1.75-1-2.39-.27-.63-.54-.54-.73-.55h-.62c-.22 0-.57.08-.87.4-.3.33-1.14 1.11-1.14 2.7s1.17 3.13 1.33 3.35c.16.22 2.29 3.5 5.55 4.9.77.33 1.37.53 1.84.68.77.24 1.47.2 2.03.12.62-.1 1.9-.78 2.17-1.54.27-.75.27-1.4.19-1.54-.08-.13-.3-.22-.62-.38Z"
                />
              </svg>
              <span>Continuar por WhatsApp (955 362 234) ↗</span>
            </a>
            <p>
              Guarda este número para recoger tu pedido o coordina directamente
              por WhatsApp.
            </p>
            <button
              type="button"
              className="order-review-confirm"
              onClick={onClose}
            >
              Listo
            </button>
          </div>
        ) : (
          <>
            <div className="order-review-details">
              <div>
                <span>CLIENTE</span>
                <strong>{customerName}</strong>
              </div>
              <div>
                <span>MODALIDAD</span>
                <strong>Recojo en tienda</strong>
              </div>
            </div>
            <div className="order-review-items">
              {categories.map((category) => {
                const categoryItems = items.filter(
                  (item) => item.categoryId === category.id,
                );
                if (categoryItems.length === 0) return null;
                return (
                  <section className="order-review-category" key={category.id}>
                    <h3>{category.label}</h3>
                    {categoryItems.map(({ product, quantity }) => (
                      <div className="order-review-line" key={product.id}>
                        <div>
                          <strong>
                            {product.name} × {quantity}
                          </strong>
                          <span>{formatPrice(product.price)} c/u</span>
                        </div>
                        <strong>{formatPrice(product.price * quantity)}</strong>
                      </div>
                    ))}
                  </section>
                );
              })}
              {(() => {
                const reviewExtras = selectedAddons.filter(
                  ({ addon }) => addon.type === "extra",
                );
                const reviewCreams = selectedAddons.filter(
                  ({ addon }) => addon.type === "cream",
                );
                return (
                  <>
                    {reviewExtras.length > 0 && (
                      <section className="order-review-category">
                        <h3>COMPLEMENTOS</h3>
                        {reviewExtras.map(({ addon, quantity }) => (
                          <div className="order-review-line" key={addon.id}>
                            <div>
                              <strong>
                                {addon.name}
                                {quantity > 1 ? ` × ${quantity}` : ""}
                              </strong>
                              <span>{formatPrice(addon.price)} c/u</span>
                            </div>
                            <strong>
                              {formatPrice(addon.price * quantity)}
                            </strong>
                          </div>
                        ))}
                      </section>
                    )}
                    {reviewCreams.length > 0 && (
                      <section className="order-review-category">
                        <h3>CREMAS</h3>
                        <div className="order-review-creams">
                          {reviewCreams.map(({ addon, quantity }) => (
                            <span key={addon.id}>
                              {quantity > 1 ? `${quantity}× ` : ""}
                              {addon.name}
                            </span>
                          ))}
                        </div>
                      </section>
                    )}
                  </>
                );
              })()}
            </div>
            <div className="order-review-subtotal">
              <span>Total</span>
              <strong>{formatPrice(total)}</strong>
            </div>
            {observations.trim() ? (
              <div className="order-review-notes">
                <span>OBSERVACIONES</span>
                <p>{observations.trim()}</p>
              </div>
            ) : null}
            {error ? (
              <p className="order-validation-message" role="alert">
                {error}
              </p>
            ) : null}
            <div className="order-review-actions">
              <button
                type="button"
                className="order-review-edit"
                onClick={onClose}
                disabled={submitting}
              >
                Volver a editar
              </button>
              <button
                type="button"
                className="order-review-confirm"
                onClick={onConfirm}
                disabled={submitting}
              >
                {submitting ? "Registrando…" : "Confirmar pedido"}
              </button>
            </div>
            <p className="order-review-hint">
              Al confirmar, calcularemos y validaremos el total en el servidor
              antes de enviarlo a cocina.
            </p>
          </>
        )}
      </section>
    </div>
  );
}
