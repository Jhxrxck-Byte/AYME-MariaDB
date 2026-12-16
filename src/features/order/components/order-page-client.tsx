"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { ProductCategory } from "@/lib/catalog/defaults";
import { withBasePath } from "@/lib/base-path";
import { WHATSAPP_NUMBER } from "@/lib/catalog/defaults";
import { OrderCart } from "@/features/order/components/order-cart";
import { OrderReviewDialog } from "@/features/order/components/order-review-dialog";
import { ProductCatalog } from "@/features/order/components/product-catalog";
import { formatPrice } from "@/features/order/lib/order-message";
import {
  getOrderSnapshot,
  getServerOrderSnapshot,
  parseOrderSnapshot,
  subscribeToOrder,
  updateOrderSnapshot,
} from "@/features/order/lib/order-storage";
import type {
  ConfirmedOrderReceipt,
  OrderLine,
  SelectedAddonLine,
} from "@/features/order/types";
import type { CatalogAddon, ProductCategoryId } from "@/types/admin";

const MAX_QUANTITY = 999;
const MAX_ADDON_QUANTITY = 50;

type OrderPageClientProps = {
  categories: ProductCategory[] | null;
  addons: CatalogAddon[];
  whatsappNumber?: string;
};

export function OrderPageClient({
  categories,
  addons,
  whatsappNumber = WHATSAPP_NUMBER,
}: OrderPageClientProps) {
  const storedOrder = useSyncExternalStore(
    subscribeToOrder,
    getOrderSnapshot,
    getServerOrderSnapshot,
  );
  const productIds = useMemo(
    () =>
      new Set(
        (categories ?? []).flatMap((category) =>
          category.items.map((product) => product.id),
        ),
      ),
    [categories],
  );
  const addonIds = useMemo(
    () => new Set(addons.map((addon) => addon.id)),
    [addons],
  );

  const { quantities, addonQuantities, customerName, observations } = useMemo(
    () => parseOrderSnapshot(storedOrder, productIds, addonIds),
    [storedOrder, productIds, addonIds],
  );

  const [activeCategory, setActiveCategory] = useState<ProductCategoryId>(
    categories?.[0]?.id ?? "broaster",
  );
  const [customerNameError, setCustomerNameError] = useState("");
  const [orderError, setOrderError] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedReceipt, setConfirmedReceipt] =
    useState<ConfirmedOrderReceipt | null>(null);

  const requestKey = useRef<{ signature: string; key: string } | null>(null);
  const submittingRef = useRef(false);

  const items = useMemo<OrderLine[]>(
    () =>
      (categories ?? []).flatMap((category) =>
        category.items.flatMap((product) => {
          const quantity = quantities[product.id] ?? 0;
          return quantity > 0
            ? [
                {
                  product,
                  categoryId: category.id,
                  categoryLabel: category.label,
                  quantity,
                },
              ]
            : [];
        }),
      ),
    [categories, quantities],
  );

  const selectedAddons = useMemo<SelectedAddonLine[]>(
    () =>
      addons.flatMap((addon) => {
        const quantity = addonQuantities[addon.id] ?? 0;
        return quantity > 0 ? [{ addon, quantity }] : [];
      }),
    [addons, addonQuantities],
  );

  const subtotal = useMemo(
    () =>
      items.reduce(
        (total, item) => total + item.product.price * item.quantity,
        0,
      ),
    [items],
  );
  const addonsTotal = useMemo(
    () =>
      selectedAddons.reduce(
        (total, entry) => total + entry.addon.price * entry.quantity,
        0,
      ),
    [selectedAddons],
  );
  const total = subtotal + addonsTotal;
  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );
  const catalogAvailable = categories !== null && categories.length > 0;

  useEffect(() => {
    if (!mobileCartOpen && !reviewOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) {
        if (reviewOpen) setReviewOpen(false);
        else setMobileCartOpen(false);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileCartOpen, reviewOpen, submitting]);

  const changeQuantity = useCallback(
    (productId: string, requestedQuantity: number) => {
      if (!productIds.has(productId)) return;
      const quantity = Number.isFinite(requestedQuantity)
        ? Math.max(0, Math.min(MAX_QUANTITY, Math.floor(requestedQuantity)))
        : 0;
      updateOrderSnapshot((current) => {
        const nextQuantities = { ...current.quantities };
        if (quantity === 0) delete nextQuantities[productId];
        else nextQuantities[productId] = quantity;
        return { ...current, quantities: nextQuantities };
      });
      if (quantity > 0) setOrderError("");
    },
    [productIds],
  );

  const changeAddonQuantity = useCallback(
    (addonId: string, requestedQuantity: number) => {
      if (!addonIds.has(addonId)) return;
      const quantity = Number.isFinite(requestedQuantity)
        ? Math.max(0, Math.min(MAX_ADDON_QUANTITY, Math.floor(requestedQuantity)))
        : 0;
      updateOrderSnapshot((current) => {
        const nextAddons = { ...current.addonQuantities };
        if (quantity === 0) delete nextAddons[addonId];
        else nextAddons[addonId] = quantity;
        return { ...current, addonQuantities: nextAddons };
      });
    },
    [addonIds],
  );

  const changeCustomerName = useCallback((value: string) => {
    updateOrderSnapshot((current) => ({
      ...current,
      customerName: value.slice(0, 120),
    }));
    if (value.trim()) setCustomerNameError("");
  }, []);

  const changeObservations = useCallback((value: string) => {
    updateOrderSnapshot((current) => ({
      ...current,
      observations: value.slice(0, 1000),
    }));
  }, []);

  const openReview = useCallback(() => {
    if (!catalogAvailable) {
      setOrderError("Los pedidos en línea no están disponibles en este momento.");
      return;
    }
    const normalizedName = customerName.trim();
    const missingName = normalizedName.length === 0;
    const missingItems = items.length === 0;
    setCustomerNameError(missingName ? "Escribe tu nombre para continuar." : "");
    setOrderError(
      missingItems ? "Agrega al menos un producto para continuar." : "",
    );
    if (missingName || missingItems) return;

    updateOrderSnapshot((current) => ({
      ...current,
      customerName: normalizedName,
    }));
    setConfirmedReceipt(null);
    setReviewOpen(true);
  }, [catalogAvailable, customerName, items.length]);

  const closeOrderReview = useCallback(() => {
    if (submittingRef.current) return;
    setReviewOpen(false);
    setMobileCartOpen(false);
  }, []);

  const confirmOrder = useCallback(async () => {
    if (submittingRef.current || items.length === 0) return;
    submittingRef.current = true;
    setSubmitting(true);
    setOrderError("");

    const cleanName = customerName.trim();
    const cleanObservations = observations.trim();
    const payload = {
      customerName: cleanName,
      observations: cleanObservations,
      items: items.map(({ product, quantity }) => ({
        productId: product.id,
        quantity,
      })),
      addons: selectedAddons.map(({ addon, quantity }) => ({
        addonId: addon.id,
        quantity,
      })),
    };

    const signature = JSON.stringify(payload);
    if (!requestKey.current || requestKey.current.signature !== signature) {
      requestKey.current = { signature, key: crypto.randomUUID() };
    }

    try {
      const response = await fetch(withBasePath("/api/orders"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          idempotencyKey: requestKey.current.key,
        }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        orderNumber?: string;
        total?: number;
        error?: string;
      };
      if (!response.ok || !result.orderNumber) {
        throw new Error(
          result.error ||
            "No se pudo registrar el pedido. Inténtalo nuevamente.",
        );
      }

      setConfirmedReceipt({
        orderNumber: result.orderNumber,
        customerName: cleanName,
        total: typeof result.total === "number" ? result.total : total,
        observations: cleanObservations,
        items: items.map(({ product, quantity }) => ({
          name: product.name,
          quantity,
          unitPrice: product.price,
        })),
        addons: selectedAddons.map(({ addon, quantity }) => ({
          name: addon.name,
          quantity,
          unitPrice: addon.price,
        })),
      });

      requestKey.current = null;
      updateOrderSnapshot(() => ({
        quantities: {},
        addonQuantities: {},
        customerName: "",
        observations: "",
      }));
      setMobileCartOpen(false);
    } catch (error) {
      setOrderError(
        error instanceof Error
          ? error.message
          : "No se pudo registrar el pedido. Inténtalo nuevamente.",
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [customerName, items, observations, selectedAddons, total]);

  const cartProps = {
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
    onCustomerNameChange: changeCustomerName,
    onObservationsChange: changeObservations,
    onQuantityChange: changeQuantity,
    onReview: openReview,
  };

  return (
    <>
      <main className="order-page">
        <div className="order-page-inner">
          <header className="order-hero">
            <span className="order-eyebrow">REALIZA TU PEDIDO</span>
            <h1>
              Elige, agrega y<br />
              <em>confirma tu pedido.</em>
            </h1>
            <p>
              Selecciona tus platos y cremas, confirma para recojo en tienda y
              coordina al instante por WhatsApp.
            </p>
          </header>

          {!catalogAvailable ? (
            <p className="order-catalog-error" role="status">
              El catálogo en línea no está disponible en este momento. Inténtalo
              más tarde o escríbenos por WhatsApp al 955 362 234.
            </p>
          ) : null}

          <div className="order-layout">
            <ProductCatalog
              categories={categories ?? []}
              addons={addons}
              quantities={quantities}
              addonQuantities={addonQuantities}
              activeCategory={activeCategory}
              onActiveCategoryChange={setActiveCategory}
              onQuantityChange={changeQuantity}
              onAddonQuantityChange={changeAddonQuantity}
            />
            <OrderCart idPrefix="desktop" {...cartProps} />
          </div>
        </div>
      </main>

      <div className="order-mobile-bar">
        <button
          type="button"
          onClick={() => setMobileCartOpen(true)}
          aria-expanded={mobileCartOpen}
        >
          <span className="order-mobile-bar-label">
            Mi pedido <b>{itemCount}</b>
          </span>
          <strong>{formatPrice(total)}</strong>
          <span className="order-mobile-bar-action">
            Revisar <i aria-hidden="true">↑</i>
          </span>
        </button>
      </div>

      {mobileCartOpen ? (
        <div
          className="order-drawer-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !submitting) {
              setMobileCartOpen(false);
            }
          }}
        >
          <div
            className="order-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-cart-title"
          >
            <header className="order-mobile-drawer-heading">
              <span>REVISA CUANDO QUIERAS</span>
              <button
                type="button"
                aria-label="Cerrar mi pedido"
                onClick={() => setMobileCartOpen(false)}
              >
                ×
              </button>
            </header>
            <OrderCart idPrefix="mobile" {...cartProps} />
          </div>
        </div>
      ) : null}

      <OrderReviewDialog
        open={reviewOpen}
        customerName={customerName}
        items={items}
        selectedAddons={selectedAddons}
        categories={categories ?? []}
        total={total}
        observations={observations}
        whatsappNumber={whatsappNumber}
        confirmedReceipt={confirmedReceipt}
        submitting={submitting}
        error={orderError}
        onClose={closeOrderReview}
        onConfirm={() => {
          void confirmOrder();
        }}
      />
    </>
  );
}
