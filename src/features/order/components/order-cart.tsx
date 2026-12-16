import Image from "next/image";
import { withBasePath } from "@/lib/base-path";
import type { OrderLine, SelectedAddonLine } from "@/features/order/types";
import { formatPrice } from "@/features/order/lib/order-message";
import { QuantityStepper } from "@/features/order/components/quantity-stepper";

type OrderCartProps = {
  idPrefix: string;
  items: OrderLine[];
  selectedAddons: SelectedAddonLine[];
  itemCount: number;
  subtotal: number;
  addonsTotal: number;
  total: number;
  customerName: string;
  customerNameError: string;
  orderError: string;
  observations: string;
  catalogAvailable: boolean;
  onCustomerNameChange: (value: string) => void;
  onObservationsChange: (value: string) => void;
  onQuantityChange: (productId: string, quantity: number) => void;
  onReview: () => void;
};

export function OrderCart({
  idPrefix,
  items,
  selectedAddons,
  itemCount,
  subtotal,
  addonsTotal,
  total,
  customerName,
  customerNameError,
  orderError,
  observations,
  catalogAvailable,
  onCustomerNameChange,
  onObservationsChange,
  onQuantityChange,
  onReview,
}: OrderCartProps) {
  const nameId = `${idPrefix}-customer-name`;
  const nameErrorId = `${idPrefix}-customer-name-error`;
  const notesId = `${idPrefix}-order-notes`;
  const notesCountId = `${idPrefix}-notes-count`;

  return (
    <aside
      className={`order-cart order-cart-${idPrefix}`}
      aria-labelledby={`${idPrefix}-cart-title`}
    >
      <header className="order-cart-heading">
        <div className="order-cart-title-wrap">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.4a2 2 0 0 0 1.9-1.4L21 8H6" />
            <circle cx="10" cy="20" r="1.2" />
            <circle cx="18" cy="20" r="1.2" />
          </svg>
          <h2 id={`${idPrefix}-cart-title`}>Tu pedido</h2>
        </div>
        <span
          className="order-cart-count"
          aria-label={`${itemCount} unidades en el pedido`}
        >
          {itemCount}
        </span>
      </header>

      <div className="order-cart-fields">
        <div className="order-customer-field">
          <label htmlFor={nameId}>¿Cuál es tu nombre?</label>
          <input
            id={nameId}
            type="text"
            autoComplete="name"
            maxLength={120}
            placeholder="Escribe tu nombre"
            value={customerName}
            aria-invalid={Boolean(customerNameError)}
            aria-describedby={customerNameError ? nameErrorId : undefined}
            onChange={(event) => onCustomerNameChange(event.target.value)}
            required
          />
          {customerNameError && (
            <p className="order-validation-message" id={nameErrorId} role="alert">
              {customerNameError}
            </p>
          )}
        </div>

        <div
          className="order-pickup"
          aria-label="Modalidad de entrega: recojo en tienda"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" />
            <circle cx="12" cy="10" r="2.2" />
          </svg>
          <div>
            <span>MODALIDAD DE ENTREGA</span>
            <strong>Recojo en tienda</strong>
          </div>
          <span className="order-pickup-check" aria-hidden="true">
            ✓
          </span>
        </div>
      </div>

      <div
        className="order-cart-lines"
        aria-live="polite"
        aria-relevant="additions removals"
      >
        {items.length === 0 ? (
          <p className="order-empty-cart">
            Tu pedido está vacío. Agrega productos del catálogo para empezar.
          </p>
        ) : (
          items.map(({ product, quantity }) => (
            <article className="order-cart-line" key={product.id}>
              <div className="order-cart-line-image">
                <Image src={withBasePath(product.image)} alt="" fill sizes="58px" />
              </div>
              <div className="order-cart-line-copy">
                <h3>{product.name}</h3>
                <span>{formatPrice(product.price)} c/u</span>
                <strong>{formatPrice(product.price * quantity)}</strong>
              </div>
              <QuantityStepper
                label={product.name}
                quantity={quantity}
                onChange={(nextQuantity) =>
                  onQuantityChange(product.id, nextQuantity)
                }
                compact
              />
              <button
                className="order-remove-button"
                type="button"
                aria-label={`Eliminar ${product.name} del pedido`}
                onClick={() => onQuantityChange(product.id, 0)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                </svg>
              </button>
            </article>
          ))
        )}
      </div>

      {(() => {
        const selectedExtras = selectedAddons.filter(
          ({ addon }) => addon.type === "extra",
        );
        const selectedCreams = selectedAddons.filter(
          ({ addon }) => addon.type === "cream",
        );
        if (selectedExtras.length === 0 && selectedCreams.length === 0) {
          return null;
        }
        return (
          <div className="order-cart-addons-groups">
            {selectedExtras.length > 0 && (
              <div
                className="order-cart-addons-group"
                aria-label="Complementos seleccionados"
              >
                <span className="order-cart-addons-label">Complementos</span>
                <div className="order-cart-addons-summary">
                  {selectedExtras.map(({ addon, quantity }) => (
                    <span key={addon.id}>
                      {quantity > 1 ? `${quantity}× ` : ""}
                      {addon.name} ({formatPrice(addon.price * quantity)})
                    </span>
                  ))}
                </div>
              </div>
            )}
            {selectedCreams.length > 0 && (
              <div
                className="order-cart-addons-group"
                aria-label="Cremas seleccionadas"
              >
                <span className="order-cart-addons-label">Cremas</span>
                <div className="order-cart-addons-summary">
                  {selectedCreams.map(({ addon, quantity }) => (
                    <span key={addon.id}>
                      {quantity > 1 ? `${quantity}× ` : ""}
                      {addon.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {orderError && (
        <p className="order-validation-message order-cart-error" role="alert">
          {orderError}
        </p>
      )}

      <div className="order-subtotal">
        <span>Subtotal productos</span>
        <strong>{formatPrice(subtotal)}</strong>
      </div>
      {addonsTotal > 0 && (
        <div className="order-subtotal">
          <span>Adicionales</span>
          <strong>{formatPrice(addonsTotal)}</strong>
        </div>
      )}
      <div className="order-subtotal">
        <span>Total estimado</span>
        <strong>{formatPrice(total)}</strong>
      </div>

      <div className="order-observations">
        <label htmlFor={notesId}>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
            <path d="M7 8h10M7 12h7M7 16h5" />
          </svg>
          <span>
            OBSERVACIONES DEL PEDIDO <i>(OPCIONAL)</i>
          </span>
        </label>
        <textarea
          id={notesId}
          maxLength={1000}
          placeholder="Ej. Sin ensalada, cremas aparte, indicaciones especiales..."
          value={observations}
          aria-describedby={notesCountId}
          onChange={(event) => onObservationsChange(event.target.value)}
        />
        <span className="order-notes-count" id={notesCountId}>
          {observations.length} / 1000
        </span>
      </div>

      <button
        className="order-whatsapp-button"
        type="button"
        onClick={onReview}
        disabled={!catalogAvailable}
      >
        <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
          <path
            d="m5 12 5 5L20 7"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
          />
        </svg>
        <span>CONTINUAR AL RESUMEN</span>
        <i aria-hidden="true">→</i>
      </button>
      <p className="order-whatsapp-hint">
        Al confirmar, el pedido se registra en el sistema y podrás enviarlo por
        WhatsApp.
      </p>
    </aside>
  );
}
