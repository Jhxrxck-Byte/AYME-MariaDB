"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { withBasePath } from "@/lib/base-path";
import { useAdmin } from "@/features/admin/admin-context";
import {
  Badge,
  Empty,
  FullscreenButton,
  Icon,
  Modal,
  channelText,
  elapsed,
  formatDate,
  fulfillmentText,
  methodText,
  money,
  statusText,
} from "@/features/admin/components/admin-ui";
import type {
  AdminOrder,
  FulfillmentMode,
  OrderChannel,
  PaymentMethod,
  ProductCategoryId,
} from "@/types/admin";

const categories: { id: ProductCategoryId; label: string }[] = [
  { id: "broaster", label: "Broaster" },
  { id: "hamburguesas", label: "Hamburguesas" },
  { id: "complementos", label: "Complementos" },
];

const paymentMethods: PaymentMethod[] = [
  "cash",
  "yape",
  "plin",
  "transfer",
  "other",
];

const statusTone: Record<AdminOrder["status"], string> = {
  pending: "gold",
  confirmed: "blue",
  preparing: "wine",
  ready: "green",
  delivered: "muted",
  cancelled: "red",
};

function formatExtraLabel(name: string) {
  const cleaned = name.replace(/^Adicional de\s+/i, "").trim();
  if (!cleaned) return name;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function CashStationPage() {
  const {
    data,
    createOrder,
    updateOrderContent,
    updateOrderStatus,
    recordPayment,
  } = useAdmin();

  const [channelFilter, setChannelFilter] = useState<"all" | OrderChannel>(
    "all",
  );
  const [activeCategory, setActiveCategory] =
    useState<ProductCategoryId>("broaster");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [addonQuantities, setAddonQuantities] = useState<
    Record<string, number>
  >({});
  const [customerName, setCustomerName] = useState("");
  const [channel, setChannel] = useState<OrderChannel>("presencial");
  const [fulfillmentMode, setFulfillmentMode] =
    useState<FulfillmentMode>("at_restaurant");
  const [observations, setObservations] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [editingOrder, setEditingOrder] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [reference, setReference] = useState("");
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<AdminOrder | null>(null);

  const activeProducts = useMemo(
    () =>
      data.products.filter(
        (product) => product.available && product.categoryId === activeCategory,
      ),
    [data.products, activeCategory],
  );
  const availableAddons = useMemo(
    () => data.addons.filter((addon) => addon.available),
    [data.addons],
  );
  const creams = useMemo(
    () => availableAddons.filter((addon) => addon.type === "cream"),
    [availableAddons],
  );
  const extras = useMemo(
    () => availableAddons.filter((addon) => addon.type === "extra"),
    [availableAddons],
  );

  const selectedOrder =
    data.orders.find((order) => order.id === selectedOrderId) ?? null;

  const queue = useMemo(
    () =>
      [...data.orders]
        .filter((order) => !["delivered", "cancelled"].includes(order.status))
        .filter(
          (order) =>
            channelFilter === "all" || order.channel === channelFilter,
        )
        .sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
        ),
    [data.orders, channelFilter],
  );

  const unpaidCount = queue.filter(
    (order) => order.paymentStatus === "pending",
  ).length;

  const cartLines = useMemo(
    () =>
      data.products.flatMap((product) => {
        const quantity = quantities[product.id] ?? 0;
        return quantity > 0 ? [{ product, quantity }] : [];
      }),
    [data.products, quantities],
  );

  const cartAddons = useMemo(
    () =>
      data.addons.flatMap((addon) => {
        const quantity = addonQuantities[addon.id] ?? 0;
        return quantity > 0 ? [{ addon, quantity }] : [];
      }),
    [data.addons, addonQuantities],
  );

  const productsSubtotal = cartLines.reduce(
    (sum, line) => sum + line.product.price * line.quantity,
    0,
  );
  const addonsSubtotal = cartAddons.reduce(
    (sum, entry) => sum + entry.addon.price * entry.quantity,
    0,
  );
  const cartTotal = productsSubtotal + addonsSubtotal;

  const changeQuantity = (id: string, delta: number) => {
    setFormError("");
    setQuantities((current) => {
      const next = Math.max(0, Math.min(999, (current[id] ?? 0) + delta));
      const result = { ...current };
      if (next === 0) delete result[id];
      else result[id] = next;
      return result;
    });
  };

  const changeAddonQuantity = (id: string, delta: number) => {
    setFormError("");
    setAddonQuantities((current) => {
      const next = Math.max(0, Math.min(50, (current[id] ?? 0) + delta));
      const result = { ...current };
      if (next === 0) delete result[id];
      else result[id] = next;
      return result;
    });
  };

  const startNewOrderMode = () => {
    setSelectedOrderId("");
    setEditingOrder(false);
    setQuantities({});
    setAddonQuantities({});
    setCustomerName("");
    setObservations("");
    setFormError("");
  };

  const loadOrderIntoEditor = (order: AdminOrder) => {
    const nextQty: Record<string, number> = {};
    for (const item of order.items) {
      nextQty[item.productId] = item.quantity;
    }
    const nextAddonQty: Record<string, number> = {};
    for (const addon of order.addons) {
      nextAddonQty[addon.addonId] = addon.quantity;
    }
    setQuantities(nextQty);
    setAddonQuantities(nextAddonQty);
    setCustomerName(order.customerName);
    setObservations(order.observations);
    setEditingOrder(true);
    setFormError("");
  };

  const submitOrder = async () => {
    if (!customerName.trim() || cartLines.length === 0) {
      setFormError(
        !customerName.trim()
          ? "Escribe el nombre del cliente."
          : "Agrega al menos un producto.",
      );
      return;
    }

    setBusy(true);
    if (editingOrder && selectedOrder) {
      const ok = await updateOrderContent(selectedOrder.id, {
        customerName: customerName.trim(),
        observations: observations.trim(),
        items: cartLines.map(({ product, quantity }) => ({
          productId: product.id,
          quantity,
        })),
        addons: cartAddons.map(({ addon, quantity }) => ({
          addonId: addon.id,
          quantity,
        })),
      });
      setBusy(false);
      if (ok) {
        setEditingOrder(false);
        setQuantities({});
        setAddonQuantities({});
        setCustomerName("");
        setObservations("");
      }
      return;
    }

    const created = await createOrder({
      customerName: customerName.trim(),
      channel,
      fulfillmentMode,
      observations: observations.trim(),
      items: cartLines.map(({ product, quantity }) => ({
        productId: product.id,
        quantity,
      })),
      addons: cartAddons.map(({ addon, quantity }) => ({
        addonId: addon.id,
        quantity,
      })),
    });
    setBusy(false);
    if (!created) return;

    setQuantities({});
    setAddonQuantities({});
    setCustomerName("");
    setObservations("");
    setFormError("");
    setSelectedOrderId(created.id);
  };

  const submitPayment = async () => {
    if (!selectedOrder || selectedOrder.paymentStatus === "paid") return;
    setBusy(true);
    const saved = await recordPayment(
      selectedOrder.id,
      method,
      reference.trim(),
    );
    setBusy(false);
    if (saved) setReference("");
  };

  const showCatalogForm = !selectedOrder || editingOrder;

  return (
    <>
      <div className="adm-workstation adm-cash-workstation">
        <header className="adm-workstation-bar">
          <div className="adm-workstation-title">
            <span className="adm-eyebrow">ESTACIÓN OPERATIVA · ATENCIÓN / CAJA</span>
            <h1>Atención y caja</h1>
          </div>
          <div className="adm-workstation-actions">
            <Link
              className="adm-button adm-button-secondary adm-button-small"
              href="/admin/ventas"
            >
              <Icon name="chart" size={15} /> Consultar ventas
            </Link>
            <Badge tone="green">
              <span className="adm-live-dot" /> MariaDB conectado
            </Badge>
            <FullscreenButton />
          </div>
        </header>

        <div className="adm-cash-station">
        {/* Columna 1: Cola de pedidos */}
        <section className="adm-cash-column adm-cash-queue">
          <header className="adm-cash-column-head">
            <div>
              <span className="adm-eyebrow">COLUMNA 1 · RECEPCIÓN</span>
              <h2>Cola de pedidos</h2>
            </div>
            <Badge tone="gold">{queue.length}</Badge>
          </header>

          <div className="adm-cash-queue-summary">
            <span>{unpaidCount} por cobrar</span>
            <span>Orden FIFO</span>
          </div>

          <div className="adm-cash-channel-filter" role="group" aria-label="Filtrar cola por canal">
            {(
              [
                ["all", "Todos"],
                ["presencial", "Presencial"],
                ["whatsapp", "WhatsApp"],
                ["web", "Web"],
                ["telefono", "Teléfono"],
              ] as const
            ).map(([key, label]) => (
              <button
                type="button"
                key={key}
                className={channelFilter === key ? "is-selected" : ""}
                onClick={() => setChannelFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="adm-cash-queue-list">
            {queue.map((order) => (
              <button
                type="button"
                key={order.id}
                className={`adm-cash-queue-card ${selectedOrderId === order.id ? "is-selected" : ""}`}
                onClick={() => {
                  setSelectedOrderId(order.id);
                  setEditingOrder(false);
                  setFormError("");
                }}
              >
                <div className="adm-cash-queue-top">
                  <strong>{order.number}</strong>
                  <Badge tone={statusTone[order.status]}>
                    {statusText[order.status]}
                  </Badge>
                </div>
                <div className="adm-cash-queue-meta">
                  <span>
                    <Icon name="clock" size={13} />
                    {formatDate(order.createdAt)} · {elapsed(order.createdAt)}
                  </span>
                  <small>{channelText[order.channel]}</small>
                </div>
                <strong className="adm-cash-customer">
                  {order.customerName}
                </strong>
                <small className="adm-cash-queue-products">
                  {order.items.reduce((sum, item) => sum + item.quantity, 0)}{" "}
                  productos
                  {order.addons.length > 0
                    ? ` · ${order.addons.length} adic.`
                    : ""}
                </small>
                <div className="adm-cash-queue-bottom">
                  <span>
                    {order.paymentStatus === "paid"
                      ? "Cobrado"
                      : "Pendiente de cobro"}
                  </span>
                  <b>{money(order.total)}</b>
                </div>
              </button>
            ))}
            {queue.length === 0 ? (
              <Empty
                title="Sin pedidos activos"
                detail="Los pedidos registrados aparecerán aquí."
              />
            ) : null}
          </div>
        </section>

        {/* Columna 2: Catálogo de productos y adicionales */}
        <section className="adm-cash-column adm-cash-catalog">
          <header className="adm-cash-column-head">
            <div>
              <span className="adm-eyebrow">COLUMNA 2 · CATÁLOGO</span>
              <h2>
                {editingOrder && selectedOrder
                  ? `Editar ${selectedOrder.number}`
                  : "Productos y adicionales"}
              </h2>
            </div>
            <button
              type="button"
              className="adm-cash-reset"
              onClick={startNewOrderMode}
            >
              Nuevo pedido
            </button>
          </header>

          <div className="adm-category-tabs adm-cash-category-tabs">
            {categories.map((category) => (
              <button
                type="button"
                key={category.id}
                className={
                  activeCategory === category.id ? "is-selected" : ""
                }
                onClick={() => setActiveCategory(category.id)}
              >
                {category.label}
              </button>
            ))}
          </div>

          <div className="adm-cash-product-list">
            {activeProducts.map((product) => {
              const quantity = quantities[product.id] ?? 0;
              return (
                <article className="adm-cash-product" key={product.id}>
                  <div className="adm-cash-product-image">
                    <Image
                      src={withBasePath(product.image)}
                      alt=""
                      fill
                      sizes="72px"
                      unoptimized
                    />
                  </div>
                  <div className="adm-cash-product-info">
                    <strong>{product.name}</strong>
                    <small>{product.description}</small>
                    <b>{money(product.price)}</b>
                  </div>
                  <div className="adm-cash-product-actions">
                    {quantity > 0 ? (
                      <div className="adm-quantity-control">
                        <button
                          type="button"
                          disabled={!showCatalogForm}
                          aria-label={`Quitar una unidad de ${product.name}`}
                          onClick={() => changeQuantity(product.id, -1)}
                        >
                          −
                        </button>
                        <strong>{quantity}</strong>
                        <button
                          type="button"
                          disabled={!showCatalogForm}
                          aria-label={`Agregar una unidad de ${product.name}`}
                          onClick={() => changeQuantity(product.id, 1)}
                        >
                          +
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={!showCatalogForm}
                        className="adm-button adm-button-primary adm-button-small"
                        onClick={() => {
                          if (selectedOrder && !editingOrder) {
                            loadOrderIntoEditor(selectedOrder);
                          }
                          changeQuantity(product.id, 1);
                        }}
                      >
                        Agregar
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
            {activeProducts.length === 0 ? (
              <Empty
                title="Sin productos disponibles"
                detail="No hay productos activos en esta categoría."
              />
            ) : null}
          </div>

          {creams.length > 0 ? (
            <div className="adm-cash-addons-box">
              <div className="adm-cash-addons-head">
                <span className="adm-eyebrow">CREMAS</span>
                <small>Sin costo adicional</small>
              </div>
              <div className="adm-cash-addons-grid">
                {creams.map((cream) => {
                  const qty = addonQuantities[cream.id] ?? 0;
                  return (
                    <button
                      type="button"
                      key={cream.id}
                      disabled={!showCatalogForm}
                      className={`adm-cash-addon-chip ${qty > 0 ? "is-selected" : ""}`}
                      onClick={() =>
                        changeAddonQuantity(cream.id, qty > 0 ? -qty : 1)
                      }
                    >
                      <span>{cream.name}</span>
                      {qty > 0 ? <small>✓</small> : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {extras.length > 0 ? (
            <div className="adm-cash-addons-box adm-cash-extras-box">
              <div className="adm-cash-addons-head">
                <span className="adm-eyebrow">ADICIONALES</span>
                <small>Porciones extra</small>
              </div>
              <div className="adm-cash-extras-list">
                {extras.map((extra) => {
                  const qty = addonQuantities[extra.id] ?? 0;
                  const label = formatExtraLabel(extra.name);
                  return (
                    <div className="adm-cash-extra-row" key={extra.id}>
                      <div className="adm-cash-extra-info">
                        <strong>{label}</strong>
                        <b>+{money(extra.price)}</b>
                      </div>
                      {qty > 0 ? (
                        <div className="adm-quantity-control">
                          <button
                            type="button"
                            disabled={!showCatalogForm}
                            aria-label={`Quitar una unidad de ${label}`}
                            onClick={() => changeAddonQuantity(extra.id, -1)}
                          >
                            −
                          </button>
                          <strong>{qty}</strong>
                          <button
                            type="button"
                            disabled={!showCatalogForm}
                            aria-label={`Agregar una unidad de ${label}`}
                            onClick={() => changeAddonQuantity(extra.id, 1)}
                          >
                            +
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!showCatalogForm}
                          className="adm-button adm-button-secondary adm-button-small"
                          onClick={() => changeAddonQuantity(extra.id, 1)}
                        >
                          Agregar
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </section>

        {/* Columna 3: Resumen y cobro */}
        <section className="adm-cash-column adm-cash-summary">
          <header className="adm-cash-column-head">
            <div>
              <span className="adm-eyebrow">COLUMNA 3 · RESUMEN Y COBRO</span>
              <h2>
                {selectedOrder
                  ? `Pedido ${selectedOrder.number}`
                  : "Nuevo pedido"}
              </h2>
            </div>
            {selectedOrder ? (
              <button
                type="button"
                className="adm-icon-button"
                aria-label="Crear un pedido nuevo"
                onClick={startNewOrderMode}
              >
                <Icon name="plus" />
              </button>
            ) : null}
          </header>

          {selectedOrder && !editingOrder ? (
            <>
              <div className="adm-cash-existing-order">
                <div>
                  <span>Cliente</span>
                  <strong>{selectedOrder.customerName}</strong>
                </div>
                <div>
                  <span>Canal / Modalidad</span>
                  <strong>
                    {channelText[selectedOrder.channel]} ·{" "}
                    {fulfillmentText[selectedOrder.fulfillmentMode]}
                  </strong>
                </div>
              </div>

              {(() => {
                const orderExtras = selectedOrder.addons.filter(
                  (addon) => addon.type === "extra",
                );
                const orderCreams = selectedOrder.addons.filter(
                  (addon) => addon.type === "cream",
                );
                return (
                  <div className="adm-cash-lines">
                    <div className="adm-cash-summary-section">
                      <span className="adm-cash-summary-title">
                        Productos del pedido
                      </span>
                      {selectedOrder.items.map((item) => {
                        const productImage = data.products.find(
                          (product) => product.id === item.productId,
                        )?.image;
                        return (
                          <article
                            className="adm-cash-product-card"
                            key={item.productId}
                          >
                            {productImage ? (
                              <div className="adm-cash-product-thumb">
                                <Image
                                  src={withBasePath(productImage)}
                                  alt={item.name}
                                  width={68}
                                  height={68}
                                />
                              </div>
                            ) : (
                              <div className="adm-cash-product-thumb is-placeholder">
                                <Icon name="bag" size={18} />
                              </div>
                            )}
                            <div className="adm-cash-product-info">
                              <h4>{item.name}</h4>
                              <div className="adm-cash-product-meta">
                                <span className="adm-cash-qty-pill">
                                  {item.quantity} ×
                                </span>
                                <small>{money(item.unitPrice)} c/u</small>
                              </div>
                            </div>
                            <div className="adm-cash-product-end">
                              <strong>
                                {money(item.quantity * item.unitPrice)}
                              </strong>
                            </div>
                          </article>
                        );
                      })}
                    </div>

                    {orderExtras.length > 0 ? (
                      <div className="adm-cash-summary-section">
                        <span className="adm-cash-summary-title">
                          Complementos
                        </span>
                        <div className="adm-cash-extras-row">
                          {orderExtras.map((addon) => (
                            <span
                              className="adm-cash-extra-chip"
                              key={addon.addonId}
                            >
                              <b>
                                {addon.quantity > 1
                                  ? `${addon.quantity} × `
                                  : ""}
                                {formatExtraLabel(addon.name)}
                              </b>
                              <strong>
                                {money(addon.quantity * addon.unitPrice)}
                              </strong>
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {orderCreams.length > 0 ? (
                      <div className="adm-cash-creams-summary">
                        <span className="adm-cash-summary-title">Cremas</span>
                        <div className="adm-cash-creams-tags">
                          {orderCreams.map((cream) => (
                            <span
                              className="adm-cash-cream-tag"
                              key={cream.addonId}
                            >
                              {cream.quantity > 1
                                ? `${cream.quantity} × `
                                : ""}
                              {cream.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })()}

              {selectedOrder.observations ? (
                <p className="adm-ticket-note">
                  <strong>Observaciones:</strong> {selectedOrder.observations}
                </p>
              ) : null}

              <div className="adm-cash-total">
                <span>Total del pedido</span>
                <strong>{money(selectedOrder.total)}</strong>
              </div>

              {selectedOrder.paymentStatus === "pending" &&
              !["delivered", "cancelled"].includes(selectedOrder.status) ? (
                <div className="adm-cash-order-actions">
                  <button
                    type="button"
                    className="adm-button adm-button-secondary"
                    onClick={() => loadOrderIntoEditor(selectedOrder)}
                  >
                    <Icon name="edit" size={15} /> Modificar productos o adicionales
                  </button>
                  <button
                    type="button"
                    className="adm-button adm-button-danger"
                    disabled={busy}
                    onClick={() => setCancelTarget(selectedOrder)}
                  >
                    <Icon name="x" size={15} /> Cancelar pedido
                  </button>
                </div>
              ) : null}

              {selectedOrder.status === "pending" ? (
                <button
                  type="button"
                  className="adm-button adm-button-gold"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await updateOrderStatus(selectedOrder.id, "confirmed");
                    setBusy(false);
                  }}
                >
                  Confirmar pedido
                </button>
              ) : null}

              {selectedOrder.status === "ready" ? (
                <button
                  type="button"
                  className="adm-button adm-button-gold"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await updateOrderStatus(selectedOrder.id, "delivered");
                    setBusy(false);
                  }}
                >
                  <Icon name="check" size={15} /> Marcar como entregado
                </button>
              ) : null}

              {selectedOrder.paymentStatus === "paid" ? (
                <div className="adm-cash-paid-state">
                  <Badge tone="green">Cobro registrado</Badge>
                  <p>Venta asociada al pedido. No se permiten cobros duplicados.</p>
                  {selectedOrder.paymentMethod ? (
                    <small>
                      Método: {methodText[selectedOrder.paymentMethod]}
                    </small>
                  ) : null}
                </div>
              ) : (
                <>
                  <label className="adm-field">
                    <span>Método de pago</span>
                    <select
                      value={method}
                      onChange={(event) =>
                        setMethod(event.target.value as PaymentMethod)
                      }
                    >
                      {paymentMethods.map((option) => (
                        <option key={option} value={option}>
                          {methodText[option]}
                        </option>
                      ))}
                    </select>
                  </label>
                  {method !== "cash" ? (
                    <label className="adm-field">
                      <span>Referencia (opcional)</span>
                      <input
                        value={reference}
                        maxLength={160}
                        onChange={(event) => setReference(event.target.value)}
                        placeholder="Código de operación"
                      />
                    </label>
                  ) : null}
                  <div className="adm-cash-payment-note">
                    <Icon name="wallet" size={16} />
                    <span>
                      Se cobra exactamente el total del pedido. No se registra
                      vuelto.
                    </span>
                  </div>
                  <button
                    type="button"
                    className="adm-button adm-button-primary adm-cash-submit"
                    disabled={busy}
                    onClick={() => void submitPayment()}
                  >
                    {busy
                      ? "Registrando cobro…"
                      : `Registrar cobro (${money(selectedOrder.total)})`}
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              <label className="adm-field">
                <span>Nombre del cliente</span>
                <input
                  required
                  maxLength={120}
                  value={customerName}
                  onChange={(event) => {
                    setCustomerName(event.target.value);
                    setFormError("");
                  }}
                  placeholder="Nombre y apellido"
                />
              </label>

              {!editingOrder ? (
                <div className="adm-form-row">
                  <label className="adm-field">
                    <span>Canal</span>
                    <select
                      value={channel}
                      onChange={(event) =>
                        setChannel(event.target.value as OrderChannel)
                      }
                    >
                      <option value="presencial">Presencial</option>
                      <option value="whatsapp">WhatsApp</option>
                      <option value="telefono">Teléfono</option>
                    </select>
                  </label>
                  <label className="adm-field">
                    <span>Modalidad</span>
                    <select
                      value={fulfillmentMode}
                      onChange={(event) =>
                        setFulfillmentMode(
                          event.target.value as FulfillmentMode,
                        )
                      }
                    >
                      <option value="at_restaurant">Atención en local</option>
                      <option value="pickup">Recojo en tienda</option>
                    </select>
                  </label>
                </div>
              ) : null}

              {(() => {
                const cartExtras = cartAddons.filter(
                  (entry) => entry.addon.type === "extra",
                );
                const cartCreams = cartAddons.filter(
                  (entry) => entry.addon.type === "cream",
                );
                return (
                  <div className="adm-cash-lines">
                    <div className="adm-cash-summary-section">
                      <span className="adm-cash-summary-title">Productos</span>
                      {cartLines.length > 0 ? (
                        <div className="adm-cash-products-list">
                          {cartLines.map(({ product, quantity }) => (
                            <article
                              className="adm-cash-product-card"
                              key={product.id}
                            >
                              <div className="adm-cash-product-thumb">
                                <Image
                                  src={withBasePath(product.image)}
                                  alt={product.name}
                                  width={68}
                                  height={68}
                                />
                              </div>
                              <div className="adm-cash-product-info">
                                <h4>{product.name}</h4>
                                <div className="adm-cash-product-meta">
                                  <span className="adm-cash-qty-pill">
                                    {quantity} ×
                                  </span>
                                  <small>{money(product.price)} c/u</small>
                                </div>
                              </div>
                              <div className="adm-cash-product-end">
                                <strong>{money(product.price * quantity)}</strong>
                                <button
                                  type="button"
                                  className="adm-cash-product-remove"
                                  aria-label={`Quitar ${product.name}`}
                                  onClick={() =>
                                    changeQuantity(product.id, -quantity)
                                  }
                                >
                                  ×
                                </button>
                              </div>
                            </article>
                          ))}
                        </div>
                      ) : (
                        <Empty
                          title="El pedido está vacío"
                          detail="Agrega productos desde la columna central."
                        />
                      )}
                    </div>

                    {cartExtras.length > 0 ? (
                      <div
                        className="adm-cash-summary-section"
                        aria-label="Complementos seleccionados"
                      >
                        <span className="adm-cash-summary-title">
                          Complementos
                        </span>
                        <div className="adm-cash-extras-row">
                          {cartExtras.map(({ addon, quantity }) => (
                            <span className="adm-cash-extra-chip" key={addon.id}>
                              <b>
                                {quantity > 1 ? `${quantity} × ` : ""}
                                {formatExtraLabel(addon.name)}
                              </b>
                              <strong>{money(addon.price * quantity)}</strong>
                              <button
                                type="button"
                                aria-label={`Quitar ${addon.name}`}
                                onClick={() =>
                                  changeAddonQuantity(addon.id, -quantity)
                                }
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {cartCreams.length > 0 ? (
                      <div
                        className="adm-cash-creams-summary"
                        aria-label="Cremas seleccionadas"
                      >
                        <span className="adm-cash-summary-title">Cremas</span>
                        <div className="adm-cash-creams-tags">
                          {cartCreams.map(({ addon, quantity }) => (
                            <span
                              className="adm-cash-cream-tag"
                              key={addon.id}
                            >
                              {quantity > 1 ? `${quantity} × ` : ""}
                              {addon.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })()}

              <label className="adm-field">
                <span>Observaciones</span>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={observations}
                  onChange={(event) => setObservations(event.target.value)}
                  placeholder="Indicaciones de preparación"
                />
              </label>

              <div className="adm-cash-total">
                <span>Subtotal y total</span>
                <strong>{money(cartTotal)}</strong>
              </div>

              {formError ? (
                <p className="adm-validation" role="alert">
                  {formError}
                </p>
              ) : null}

              <div className="adm-heading-actions">
                {editingOrder ? (
                  <button
                    type="button"
                    className="adm-button adm-button-secondary"
                    onClick={() => setEditingOrder(false)}
                  >
                    Cancelar edición
                  </button>
                ) : null}
                <button
                  type="button"
                  className="adm-button adm-button-primary adm-cash-submit"
                  disabled={busy || cartLines.length === 0}
                  onClick={() => void submitOrder()}
                >
                  {busy
                    ? "Guardando…"
                    : editingOrder
                      ? "Guardar cambios del pedido"
                      : "Registrar pedido"}
                </button>
              </div>
              <small className="adm-cash-hint">
                Los precios y totales se calculan y validan en MariaDB.
              </small>
            </>
          )}
        </section>
      </div>
      </div>

      {cancelTarget ? (
        <Modal
          title={`Cancelar pedido ${cancelTarget.number}`}
          subtitle={`${cancelTarget.customerName} · ${money(cancelTarget.total)}`}
          onClose={() => {
            if (!busy) setCancelTarget(null);
          }}
        >
          <p className="adm-confirm-copy">
            ¿Estás seguro de que deseas cancelar este pedido? El cambio quedará
            registrado en el historial y auditoría de MariaDB y el pedido saldrá
            de la cola activa.
          </p>
          <div className="adm-modal-actions">
            <button
              type="button"
              className="adm-button adm-button-secondary"
              disabled={busy}
              onClick={() => setCancelTarget(null)}
            >
              No, volver
            </button>
            <button
              type="button"
              className="adm-button adm-button-danger-solid"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const ok = await updateOrderStatus(cancelTarget.id, "cancelled");
                setBusy(false);
                if (ok) {
                  if (selectedOrderId === cancelTarget.id) {
                    setSelectedOrderId("");
                  }
                  setCancelTarget(null);
                }
              }}
            >
              {busy ? "Cancelando…" : "Sí, cancelar pedido"}
            </button>
          </div>
        </Modal>
      ) : null}
    </>
  );
}
