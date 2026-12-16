"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useMemo, useState } from "react";
import { withBasePath } from "@/lib/base-path";
import { useAdmin } from "@/features/admin/admin-context";
const CashStationPage = dynamic(
  () =>
    import("@/features/admin/components/cash-station-page").then(
      (mod) => mod.CashStationPage,
    ),
  { loading: () => <p className="adm-loading">Cargando estación de caja…</p> },
);
const KitchenBoardPage = dynamic(
  () =>
    import("@/features/admin/components/kitchen-board-page").then(
      (mod) => mod.KitchenBoardPage,
    ),
  { loading: () => <p className="adm-loading">Cargando comandera de cocina…</p> },
);
import {
  Badge,
  Card,
  Empty,
  Field,
  Icon,
  Modal,
  OrderBadge,
  PageTitle,
  PaymentBadge,
  StatCard,
  channelText,
  exportCsv,
  formatDate,
  fulfillmentText,
  methodText,
  money,
  shiftLimaDate,
  statusText,
  useLimaClock,
} from "@/features/admin/components/admin-ui";
import type {
  AddonType,
  AdminModuleId,
  AdminOrder,
  AdminProduct,
  CatalogAddon,
  FulfillmentMode,
  OrderChannel,
  OrderStatus,
  PaymentMethod,
  ProductCategoryId,
} from "@/types/admin";

const statusOptions: OrderStatus[] = [
  "pending",
  "confirmed",
  "preparing",
  "ready",
  "delivered",
  "cancelled",
];

const categoryLabels: Record<ProductCategoryId, string> = {
  broaster: "Broaster",
  hamburguesas: "Hamburguesas",
  complementos: "Complementos",
};

const moneyMethods: PaymentMethod[] = [
  "cash",
  "yape",
  "plin",
  "transfer",
  "other",
];

const sumSales = (sales: { total: number }[]) =>
  sales.reduce((sum, sale) => sum + sale.total, 0);

export function AdminPage({ module }: { module: AdminModuleId }) {
  switch (module) {
    case "dashboard":
      return <DashboardPage />;
    case "orders":
      return <OrdersPage />;
    case "kitchen":
      return <KitchenBoardPage />;
    case "cash":
      return <CashStationPage />;
    case "sales":
      return <SalesPage />;
    case "products":
      return <ProductsPage />;
    default:
      return <p className="adm-loading">Cargando módulo…</p>;
  }
}

function DashboardPage() {
  const { data } = useAdmin();
  const { todayKey } = useLimaClock();

  const todayOrders = data.orders.filter(
    (order) => order.businessDate === todayKey,
  );
  const salesToday = data.sales.filter(
    (sale) => sale.businessDate === todayKey,
  );
  const pending = data.orders.filter((order) =>
    ["pending", "confirmed"].includes(order.status),
  );
  const preparing = data.orders.filter((order) => order.status === "preparing");
  const ready = data.orders.filter((order) => order.status === "ready");

  const todaySales = data.dailyClosing?.payments.total ?? sumSales(salesToday);
  const todayOrdersCount =
    data.dailyClosing?.orders.total ?? todayOrders.length;
  const todayPaymentCount =
    data.dailyClosing?.payments.count ?? salesToday.length;

  const productUnits = data.sales
    .flatMap((sale) => sale.items)
    .reduce<Record<string, number>>((map, item) => {
      map[item.name] = (map[item.name] ?? 0) + item.quantity;
      return map;
    }, {});

  const soldProductsCount = Object.keys(productUnits).length;
  const popular = Object.entries(productUnits)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  const dailySalesMap = new Map(
    data.dailySales.map((day) => [day.businessDate, day.total]),
  );
  const salesByDay = Array.from({ length: 7 }, (_, index) => {
    const dayKey = shiftLimaDate(todayKey, -(6 - index));
    const dateObj = new Date(`${dayKey}T12:00:00-05:00`);
    const value =
      dailySalesMap.get(dayKey) ??
      sumSales(data.sales.filter((sale) => sale.businessDate === dayKey));
    return {
      key: dayKey,
      label: new Intl.DateTimeFormat("es-PE", {
        timeZone: "America/Lima",
        weekday: "short",
      })
        .format(dateObj)
        .replace(".", ""),
      value,
    };
  });
  const maxDay = Math.max(1, ...salesByDay.map((day) => day.value));

  const statuses = [
    { label: "Pendientes", count: pending.length, tone: "gold" },
    { label: "Preparación", count: preparing.length, tone: "wine" },
    { label: "Listos", count: ready.length, tone: "green" },
  ];

  return (
    <>
      <PageTitle
        title="Resumen del día"
        description="Ventas cobradas, pedidos en curso y operación en vivo desde MariaDB."
        action={
          <Badge tone="green">
            <Icon name="calendar" size={14} /> {todayKey}
          </Badge>
        }
      />

      <div className="adm-stat-grid">
        <StatCard
          label="Ventas de hoy"
          value={money(todaySales)}
          note={`${todayPaymentCount} cobros registrados`}
          icon="wallet"
        />
        <StatCard
          label="Pedidos recibidos"
          value={String(todayOrdersCount)}
          note={`${data.dailyClosing?.orders.pending ?? pending.length} requieren atención`}
          icon="orders"
          tone="gold"
        />
        <StatCard
          label="En preparación"
          value={String(data.dailyClosing?.orders.preparing ?? preparing.length)}
          note={`${data.dailyClosing?.orders.ready ?? ready.length} pedidos listos`}
          icon="kitchen"
          tone="blue"
        />
        <StatCard
          label="Ticket promedio"
          value={money(todayPaymentCount ? todaySales / todayPaymentCount : 0)}
          note="Solo ventas pagadas"
          icon="chart"
          tone="green"
        />
      </div>

      <div className="adm-dashboard-grid">
        <Card
          className="adm-sales-chart-card"
          title="Ventas por día"
          action={
            <span className="adm-chart-period">
              ÚLTIMOS 7 DÍAS <Icon name="chevron" size={14} />
            </span>
          }
        >
          <div className="adm-chart-summary">
            <strong>{money(todaySales)}</strong>
            <span>
              <i /> Ventas cobradas hoy
            </span>
          </div>
          <div className="adm-bars" role="img" aria-label="Ventas por día">
            {salesByDay.map((bar) => (
              <div className="adm-bar-column" key={bar.key}>
                <div className="adm-bar-value">
                  {bar.value ? money(bar.value) : "—"}
                </div>
                <div className="adm-bar-track">
                  <i
                    style={{
                      height: `${bar.value ? Math.max(8, (bar.value / maxDay) * 100) : 0}%`,
                    }}
                  />
                </div>
                <small>{bar.label}</small>
              </div>
            ))}
          </div>
        </Card>

        <Card
          title="Pedidos por estado"
          action={<span className="adm-muted-caption">ACTUALIZADO</span>}
        >
          <div className="adm-status-summary">
            {statuses.map((item) => (
              <div key={item.label}>
                <span className={`adm-status-dot dot-${item.tone}`} />
                <span>{item.label}</span>
                <strong>{item.count}</strong>
              </div>
            ))}
          </div>
          <div className="adm-status-progress">
            <i
              style={{
                width: `${
                  data.orders.length
                    ? Math.max(
                        12,
                        (data.orders.filter(
                          (order) => order.status === "delivered",
                        ).length /
                          data.orders.length) *
                          100,
                      )
                    : 0
                }%`,
              }}
            />
          </div>
          <small className="adm-helper">
            Proporción de pedidos entregados entre los pedidos recientes.
          </small>
        </Card>

        <Card
          title="Productos más pedidos"
          action={<span className="adm-muted-caption">UNIDADES</span>}
          className="adm-products-ranking"
        >
          {popular.length ? (
            popular.map(([name, count], index) => (
              <div className="adm-ranking-row" key={name}>
                <span className="adm-rank">0{index + 1}</span>
                <span className="adm-ranking-name">{name}</span>
                <strong>
                  {count}
                  <small> u.</small>
                </strong>
              </div>
            ))
          ) : (
            <Empty
              title="Aún no hay ventas"
              detail="Los productos aparecerán al registrar cobros."
            />
          )}
          <div className="adm-ranking-foot">
            <span>{soldProductsCount} productos distintos vendidos</span>
            <Icon name="arrow" size={15} />
          </div>
        </Card>

        <Card
          title="Historial de operaciones"
          action={<span className="adm-muted-caption">ÚLTIMOS EVENTOS</span>}
          className="adm-activity-card"
        >
          <div className="adm-activity-list">
            {data.activity.length ? (
              data.activity.slice(0, 6).map((entry) => (
                <div className="adm-activity-item" key={entry.id}>
                  <i className={`activity-${entry.tone}`} />
                  <span>
                    <strong>{entry.title}</strong>
                    <small>{entry.detail}</small>
                  </span>
                  <time>{formatDate(entry.createdAt)}</time>
                </div>
              ))
            ) : (
              <Empty
                title="Sin operaciones aún"
                detail="Las operaciones del sistema aparecerán aquí."
              />
            )}
          </div>
        </Card>
      </div>
    </>
  );
}

function OrdersPage() {
  const { data, updateOrderStatus, createOrder, role } = useAdmin();
  const { now } = useLimaClock();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [period, setPeriod] = useState("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AdminOrder | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const pageSize = 8;
  const filtered = useMemo(
    () =>
      data.orders
        .filter((order) => {
          const search = `${order.number} ${order.customerName} ${order.items
            .map((item) => item.name)
            .join(" ")}`.toLowerCase();
          const age = now - new Date(order.createdAt).getTime();
          return (
            (!query || search.includes(query.toLowerCase())) &&
            (status === "all" || order.status === status) &&
            (period === "all" ||
              age <= (period === "today" ? 86_400_000 : 7 * 86_400_000))
          );
        })
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ),
    [data.orders, query, status, period, now],
  );

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const shown = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <>
      <PageTitle
        title="Pedidos"
        description="Centraliza los pedidos presenciales, de WhatsApp y web hasta su entrega."
        action={
          <button
            className="adm-button adm-button-primary"
            onClick={() => setFormOpen(true)}
          >
            <Icon name="plus" /> Nuevo pedido
          </button>
        }
      />

      <div className="adm-stat-grid adm-stat-grid-compact">
        <StatCard
          label="Pedidos consultados"
          value={String(data.orders.length)}
          note="Últimos pedidos registrados"
          icon="orders"
        />
        <StatCard
          label="Por atender"
          value={String(
            data.orders.filter((order) =>
              ["pending", "confirmed"].includes(order.status),
            ).length,
          )}
          note="Pendientes o confirmados"
          icon="clock"
          tone="gold"
        />
        <StatCard
          label="En cocina"
          value={String(
            data.orders.filter((order) => order.status === "preparing").length,
          )}
          note="En preparación"
          icon="kitchen"
          tone="blue"
        />
        <StatCard
          label="Por cobrar"
          value={String(
            data.orders.filter((order) => order.paymentStatus === "pending")
              .length,
          )}
          note="No se cuentan como ventas"
          icon="wallet"
          tone="green"
        />
      </div>

      <Card className="adm-table-card">
        <div className="adm-toolbar">
          <label className="adm-search">
            <Icon name="search" size={18} />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Buscar pedido, cliente o producto…"
            />
          </label>
          <label className="adm-select-wrap">
            <Icon name="filter" size={16} />
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">Todos los estados</option>
              {statusOptions.map((item) => (
                <option value={item} key={item}>
                  {statusText[item]}
                </option>
              ))}
            </select>
          </label>
          <label className="adm-select-wrap">
            <Icon name="calendar" size={16} />
            <select
              value={period}
              onChange={(event) => {
                setPeriod(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">Cualquier fecha</option>
              <option value="today">Últimas 24 horas</option>
              <option value="week">Últimos 7 días</option>
            </select>
          </label>
        </div>

        <div className="adm-table-scroll">
          <table className="adm-table">
            <thead>
              <tr>
                <th>PEDIDO</th>
                <th>CLIENTE</th>
                <th>PRODUCTOS</th>
                <th>TOTAL</th>
                <th>ESTADO</th>
                <th>PAGO</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {shown.map((order) => (
                <tr key={order.id}>
                  <td>
                    <button
                      className="adm-table-link"
                      onClick={() => setSelected(order)}
                    >
                      {order.number}
                    </button>
                    <small className="adm-table-sub">
                      {formatDate(order.createdAt)}
                    </small>
                  </td>
                  <td>
                    <strong>{order.customerName}</strong>
                    <small className="adm-table-sub">
                      {channelText[order.channel]} ·{" "}
                      {fulfillmentText[order.fulfillmentMode]}
                    </small>
                  </td>
                  <td>
                    <span>
                      {order.items.reduce((sum, item) => sum + item.quantity, 0)}{" "}
                      unidades
                    </span>
                    <small className="adm-table-sub adm-cell-ellipsis">
                      {order.items.map((item) => item.name).join(", ")}
                    </small>
                  </td>
                  <td>
                    <strong>{money(order.total)}</strong>
                  </td>
                  <td>
                    {role === "administrator" ? (
                      <select
                        className={`adm-status-select s-${order.status}`}
                        value={order.status}
                        onChange={(event) => {
                          void updateOrderStatus(
                            order.id,
                            event.target.value as OrderStatus,
                          );
                        }}
                        aria-label={`Estado del pedido ${order.number}`}
                      >
                        {statusOptions.map((item) => (
                          <option value={item} key={item}>
                            {statusText[item]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <OrderBadge status={order.status} />
                    )}
                  </td>
                  <td>
                    <PaymentBadge paid={order.paymentStatus === "paid"} />
                  </td>
                  <td>
                    <button
                      className="adm-icon-button adm-row-action"
                      aria-label={`Ver ${order.number}`}
                      onClick={() => setSelected(order)}
                    >
                      <Icon name="eye" size={17} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 ? (
            <Empty
              title="No encontramos pedidos"
              detail="Prueba con otra búsqueda o cambia los filtros."
            />
          ) : null}
        </div>

        <div className="adm-table-foot">
          <span>
            Mostrando{" "}
            <strong>
              {shown.length ? (page - 1) * pageSize + 1 : 0}–
              {Math.min(page * pageSize, filtered.length)}
            </strong>{" "}
            de <strong>{filtered.length}</strong> pedidos
          </span>
          <div>
            <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Anterior
            </button>
            <b>
              {page} / {pages}
            </b>
            <button disabled={page >= pages} onClick={() => setPage(page + 1)}>
              Siguiente
            </button>
          </div>
        </div>
      </Card>

      {selected ? (
        <OrderDetail order={selected} close={() => setSelected(null)} />
      ) : null}
      {formOpen ? (
        <CreateOrderModal
          close={() => setFormOpen(false)}
          onSave={createOrder}
        />
      ) : null}
    </>
  );
}

function OrderDetail({
  order,
  close,
}: {
  order: AdminOrder;
  close: () => void;
}) {
  const history = order.statusHistory ?? [];
  return (
    <Modal
      title={`Pedido ${order.number}`}
      subtitle={`${order.customerName} · ${formatDate(order.createdAt)}`}
      onClose={close}
      wide
    >
      <div className="adm-detail-grid">
        <div>
          <span className="adm-detail-label">PRODUCTOS DEL PEDIDO</span>
          {order.items.map((item) => (
            <div className="adm-detail-line" key={item.productId}>
              <span>
                <strong>
                  {item.quantity} × {item.name}
                </strong>
                <small>{money(item.unitPrice)} c/u</small>
              </span>
              <b>{money(item.unitPrice * item.quantity)}</b>
            </div>
          ))}
          {(() => {
            const extras = order.addons.filter((a) => a.type === "extra");
            const creams = order.addons.filter((a) => a.type === "cream");
            return (
              <>
                {extras.length > 0 ? (
                  <div className="adm-detail-subsection">
                    <span className="adm-detail-label">COMPLEMENTOS</span>
                    {extras.map((addon) => (
                      <div className="adm-detail-line" key={addon.addonId}>
                        <span>
                          <strong>
                            {addon.quantity} × {addon.name}
                          </strong>
                          <small>{money(addon.unitPrice)} c/u</small>
                        </span>
                        <b>{money(addon.unitPrice * addon.quantity)}</b>
                      </div>
                    ))}
                  </div>
                ) : null}
                {creams.length > 0 ? (
                  <div className="adm-detail-subsection">
                    <span className="adm-detail-label">CREMAS</span>
                    <div className="adm-detail-creams">
                      {creams.map((cream) => (
                        <span
                          className="adm-cash-cream-tag"
                          key={cream.addonId}
                        >
                          {cream.quantity > 1 ? `${cream.quantity} × ` : ""}
                          {cream.name}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
              </>
            );
          })()}
          <div className="adm-detail-total">
            <span>Total del pedido</span>
            <strong>{money(order.total)}</strong>
          </div>
        </div>

        <div className="adm-detail-side">
          <span className="adm-detail-label">INFORMACIÓN</span>
          <p>
            <small>Cliente</small>
            <strong>{order.customerName}</strong>
          </p>
          <p>
            <small>Canal</small>
            <strong>{channelText[order.channel]}</strong>
          </p>
          <p>
            <small>Modalidad</small>
            <strong>{fulfillmentText[order.fulfillmentMode]}</strong>
          </p>
          <p>
            <small>Estado</small>
            <OrderBadge status={order.status} />
          </p>
          <p>
            <small>Pago</small>
            <PaymentBadge paid={order.paymentStatus === "paid"} />
          </p>
          {order.paymentMethod ? (
            <p>
              <small>Método</small>
              <strong>{methodText[order.paymentMethod]}</strong>
            </p>
          ) : null}
          <p>
            <small>Observaciones</small>
            <strong>{order.observations || "Sin observaciones"}</strong>
          </p>
        </div>
      </div>

      <section className="adm-order-history">
        <h3>Historial de estados</h3>
        {history.map((entry, index) => (
          <div key={`${entry.changedAt}-${index}`}>
            <span className="adm-order-history-dot" />
            <span>
              <strong>
                {entry.previousStatus
                  ? `${statusText[entry.previousStatus]} → `
                  : "Pedido creado · "}
                {statusText[entry.status]}
              </strong>
              <small>
                {formatDate(entry.changedAt)} · {entry.changedBy}
                {entry.note ? ` · ${entry.note}` : ""}
              </small>
            </span>
          </div>
        ))}
      </section>

      <div className="adm-modal-actions">
        <button className="adm-button adm-button-secondary" onClick={close}>
          Cerrar
        </button>
      </div>
    </Modal>
  );
}

function CreateOrderModal({
  close,
  onSave,
}: {
  close: () => void;
  onSave: (order: {
    customerName: string;
    channel: OrderChannel;
    fulfillmentMode: FulfillmentMode;
    observations: string;
    items: { productId: string; quantity: number }[];
    addons: { addonId: string; quantity: number }[];
  }) => Promise<{ id: string; orderNumber: string } | null>;
}) {
  const { data } = useAdmin();
  const available = data.products.filter((product) => product.available);
  const availableAddons = data.addons.filter((addon) => addon.available);
  const [customer, setCustomer] = useState("");
  const [channel, setChannel] = useState<OrderChannel>("presencial");
  const [fulfillmentMode, setFulfillmentMode] =
    useState<FulfillmentMode>("at_restaurant");
  const [productId, setProductId] = useState(available[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [observations, setObservations] = useState("");
  const [busy, setBusy] = useState(false);

  const product = available.find((item) => item.id === productId);
  const addonsCost = selectedAddons.reduce((sum, id) => {
    const found = availableAddons.find((a) => a.id === id);
    return sum + (found?.price ?? 0);
  }, 0);

  return (
    <Modal
      title="Registrar pedido"
      subtitle="El pedido se guarda en MariaDB y llega inmediatamente a Cocina y Caja."
      onClose={close}
    >
      <form
        className="adm-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!customer.trim() || !product) return;
          setBusy(true);
          const created = await onSave({
            customerName: customer.trim(),
            channel,
            fulfillmentMode,
            observations: observations.trim(),
            items: [{ productId: product.id, quantity }],
            addons: selectedAddons.map((addonId) => ({
              addonId,
              quantity: 1,
            })),
          });
          setBusy(false);
          if (created) close();
        }}
      >
        <Field label="Nombre del cliente">
          <input
            required
            maxLength={120}
            value={customer}
            onChange={(event) => setCustomer(event.target.value)}
            placeholder="Nombre y apellido"
          />
        </Field>
        <div className="adm-form-row">
          <Field label="Canal">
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
          </Field>
          <Field label="Modalidad">
            <select
              value={fulfillmentMode}
              onChange={(event) =>
                setFulfillmentMode(event.target.value as FulfillmentMode)
              }
            >
              <option value="at_restaurant">Atención en local</option>
              <option value="pickup">Recojo en tienda</option>
            </select>
          </Field>
        </div>
        <div className="adm-form-row">
          <Field label="Cantidad">
            <input
              type="number"
              min="1"
              max="999"
              value={quantity}
              onChange={(event) =>
                setQuantity(Math.max(1, Number(event.target.value)))
              }
            />
          </Field>
          <Field label="Producto">
            <select
              value={productId}
              onChange={(event) => setProductId(event.target.value)}
            >
              {available.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.name} · {money(item.price)}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {availableAddons.some((a) => a.type === "cream") ? (
          <div className="adm-cash-addons-box">
            <div className="adm-cash-addons-head">
              <span className="adm-eyebrow">CREMAS</span>
              <small>Sin costo adicional</small>
            </div>
            <div className="adm-cash-addons-grid">
              {availableAddons
                .filter((addon) => addon.type === "cream")
                .map((addon) => {
                  const picked = selectedAddons.includes(addon.id);
                  return (
                    <button
                      type="button"
                      key={addon.id}
                      className={`adm-cash-addon-chip ${picked ? "is-selected" : ""}`}
                      onClick={() =>
                        setSelectedAddons((curr) =>
                          picked
                            ? curr.filter((x) => x !== addon.id)
                            : [...curr, addon.id],
                        )
                      }
                    >
                      <span>{addon.name}</span>
                    </button>
                  );
                })}
            </div>
          </div>
        ) : null}

        {availableAddons.some((a) => a.type === "extra") ? (
          <div className="adm-cash-addons-box adm-cash-extras-box">
            <div className="adm-cash-addons-head">
              <span className="adm-eyebrow">ADICIONALES</span>
              <small>Porciones extra</small>
            </div>
            <div className="adm-cash-addons-grid">
              {availableAddons
                .filter((addon) => addon.type === "extra")
                .map((addon) => {
                  const picked = selectedAddons.includes(addon.id);
                  const label = addon.name.replace(/^Adicional de\s+/i, "").trim();
                  const display = label
                    ? label.charAt(0).toUpperCase() + label.slice(1)
                    : addon.name;
                  return (
                    <button
                      type="button"
                      key={addon.id}
                      className={`adm-cash-addon-chip ${picked ? "is-selected" : ""}`}
                      onClick={() =>
                        setSelectedAddons((curr) =>
                          picked
                            ? curr.filter((x) => x !== addon.id)
                            : [...curr, addon.id],
                        )
                      }
                    >
                      <span>{display}</span>
                      <small>+{money(addon.price)}</small>
                    </button>
                  );
                })}
            </div>
          </div>
        ) : null}

        <Field label="Observaciones">
          <textarea
            rows={3}
            maxLength={1000}
            value={observations}
            onChange={(event) => setObservations(event.target.value)}
            placeholder="Indicaciones del pedido"
          />
        </Field>

        {product ? (
          <div className="adm-form-total">
            <span>Total calculado en servidor</span>
            <strong>{money(product.price * quantity + addonsCost)}</strong>
          </div>
        ) : null}

        <div className="adm-modal-actions">
          <button
            type="button"
            className="adm-button adm-button-secondary"
            onClick={close}
          >
            Cancelar
          </button>
          <button
            className="adm-button adm-button-primary"
            disabled={busy || !product}
          >
            {busy ? "Guardando…" : "Registrar pedido"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function SalesPage() {
  const { data } = useAdmin();
  const [query, setQuery] = useState("");
  const [method, setMethod] = useState("all");
  const [cashier, setCashier] = useState("all");
  const [period, setPeriod] = useState("all");
  const [selected, setSelected] = useState<(typeof data.sales)[number] | null>(
    null,
  );

  const { todayKey } = useLimaClock();
  const periodDays =
    period === "today" ? 1 : period === "7" ? 7 : period === "30" ? 30 : null;
  const cutoffKey = periodDays ? shiftLimaDate(todayKey, -(periodDays - 1)) : null;

  const filtered = data.sales.filter(
    (sale) =>
      (!query ||
        `${sale.orderNumber} ${sale.cashier}`
          .toLowerCase()
          .includes(query.toLowerCase())) &&
      (method === "all" || sale.paymentMethod === method) &&
      (cashier === "all" || sale.cashier === cashier) &&
      (!cutoffKey ||
        (sale.businessDate >= cutoffKey && sale.businessDate <= todayKey)),
  );

  return (
    <>
      <PageTitle
        title="Ventas"
        description="Historial de pedidos con pago completo registrado en MariaDB."
        action={
          <button
            className="adm-button adm-button-secondary"
            onClick={() =>
              exportCsv("ayme-ventas.csv", [
                ["Pedido", "Fecha comercial", "Fecha/Hora", "Importe", "Método", "Responsable"],
                ...filtered.map((sale) => [
                  sale.orderNumber,
                  sale.businessDate,
                  formatDate(sale.createdAt),
                  sale.total.toFixed(2),
                  methodText[sale.paymentMethod],
                  sale.cashier,
                ]),
              ])
            }
          >
            <Icon name="download" /> Exportar CSV
          </button>
        }
      />

      <div className="adm-stat-grid">
        <StatCard
          label="Ingresos registrados"
          value={money(sumSales(filtered))}
          note="Suma de cobros recibidos"
          icon="chart"
        />
        <StatCard
          label="Ventas"
          value={String(filtered.length)}
          note="Pedidos con pago completo"
          icon="orders"
          tone="gold"
        />
        <StatCard
          label="Ticket promedio"
          value={money(
            filtered.length ? sumSales(filtered) / filtered.length : 0,
          )}
          note="Por venta registrada"
          icon="wallet"
          tone="green"
        />
        <StatCard
          label="Métodos de pago"
          value={String(
            new Set(filtered.map((sale) => sale.paymentMethod)).size,
          )}
          note="En los resultados visibles"
          icon="cash"
          tone="blue"
        />
      </div>

      <Card className="adm-table-card">
        <div className="adm-toolbar">
          <label className="adm-search">
            <Icon name="search" size={18} />
            <input
              placeholder="Buscar pedido o responsable…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label className="adm-select-wrap">
            <Icon name="calendar" size={16} />
            <select
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
            >
              <option value="all">Cualquier fecha</option>
              <option value="today">Hoy</option>
              <option value="7">Últimos 7 días</option>
              <option value="30">Últimos 30 días</option>
            </select>
          </label>
          <label className="adm-select-wrap">
            <Icon name="filter" size={16} />
            <select
              value={method}
              onChange={(event) => setMethod(event.target.value)}
            >
              <option value="all">Todos los métodos</option>
              {moneyMethods.map((item) => (
                <option value={item} key={item}>
                  {methodText[item]}
                </option>
              ))}
            </select>
          </label>
          <label className="adm-select-wrap">
            <Icon name="users" size={16} />
            <select
              value={cashier}
              onChange={(event) => setCashier(event.target.value)}
            >
              <option value="all">Todos los responsables</option>
              {Array.from(new Set(data.sales.map((sale) => sale.cashier))).map(
                (name) => (
                  <option value={name} key={name}>
                    {name}
                  </option>
                ),
              )}
            </select>
          </label>
        </div>

        <div className="adm-table-scroll">
          <table className="adm-table">
            <thead>
              <tr>
                <th>PEDIDO</th>
                <th>FECHA COMERCIAL</th>
                <th>HORA COBRO</th>
                <th>MÉTODO</th>
                <th>RESPONSABLE</th>
                <th>IMPORTE</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((sale) => (
                <tr key={sale.id}>
                  <td>
                    <button
                      className="adm-table-link"
                      onClick={() => setSelected(sale)}
                    >
                      {sale.orderNumber}
                    </button>
                  </td>
                  <td>{sale.businessDate}</td>
                  <td>{formatDate(sale.createdAt)}</td>
                  <td>
                    <Badge tone="muted">{methodText[sale.paymentMethod]}</Badge>
                  </td>
                  <td>{sale.cashier}</td>
                  <td>
                    <strong>{money(sale.total)}</strong>
                  </td>
                  <td>
                    <button
                      className="adm-icon-button"
                      aria-label={`Ver venta ${sale.orderNumber}`}
                      onClick={() => setSelected(sale)}
                    >
                      <Icon name="eye" size={17} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 ? (
            <Empty
              title="No hay ventas para mostrar"
              detail="Un pedido se convierte en venta al registrar su cobro."
            />
          ) : null}
        </div>

        <div className="adm-table-foot">
          <span>{filtered.length} ventas</span>
          <span>Los pedidos sin cobro no aparecen aquí.</span>
        </div>
      </Card>

      {selected ? (
        <Modal
          title={`Venta ${selected.orderNumber}`}
          subtitle={`${selected.businessDate} · ${formatDate(selected.createdAt)}`}
          onClose={() => setSelected(null)}
        >
          <div className="adm-payment-receipt">
            {selected.items.map((item) => (
              <div key={item.productId}>
                <span>
                  {item.quantity} × {item.name}
                </span>
                <strong>{money(item.unitPrice * item.quantity)}</strong>
              </div>
            ))}
            {selected.addons
              .filter((addon) => addon.type === "extra")
              .map((addon) => (
                <div key={addon.addonId}>
                  <span>
                    {addon.quantity} × {addon.name}
                  </span>
                  <strong>{money(addon.unitPrice * addon.quantity)}</strong>
                </div>
              ))}
            {(() => {
              const saleCreams = selected.addons.filter(
                (addon) => addon.type === "cream",
              );
              if (saleCreams.length === 0) return null;
              return (
                <div className="adm-receipt-creams">
                  <span>Cremas</span>
                  <div className="adm-detail-creams">
                    {saleCreams.map((cream) => (
                      <span className="adm-cash-cream-tag" key={cream.addonId}>
                        {cream.quantity > 1 ? `${cream.quantity} × ` : ""}
                        {cream.name}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })()}
            <div className="receipt-total">
              <span>Total pagado</span>
              <strong>{money(selected.total)}</strong>
            </div>
          </div>
          <div className="adm-sale-meta">
            <span>
              Método de pago
              <strong>{methodText[selected.paymentMethod]}</strong>
            </span>
            <span>
              Responsable
              <strong>{selected.cashier}</strong>
            </span>
          </div>
          <div className="adm-modal-actions">
            <button
              className="adm-button adm-button-secondary"
              onClick={() => setSelected(null)}
            >
              Cerrar detalle
            </button>
          </div>
        </Modal>
      ) : null}
    </>
  );
}

function ProductsPage() {
  const { data, role, saveProduct, toggleProduct, saveAddon } = useAdmin();
  const canManage = role === "administrator";
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [addonEditing, setAddonEditing] = useState<CatalogAddon | null>(null);
  const [addonModalOpen, setAddonModalOpen] = useState(false);

  const filtered = data.products.filter(
    (product) =>
      (!query ||
        `${product.name} ${product.description}`
          .toLowerCase()
          .includes(query.toLowerCase())) &&
      (category === "all" || product.categoryId === category),
  );

  return (
    <>
      <PageTitle
        title="Productos y adicionales"
        description={
          canManage
            ? "Administra el catálogo oficial, precios y adicionales guardados en MariaDB."
            : "Consulta de productos, disponibilidad y precios vigentes."
        }
        action={
          canManage ? (
            <div className="adm-heading-actions">
              <button
                className="adm-button adm-button-secondary"
                onClick={() => {
                  setAddonEditing(null);
                  setAddonModalOpen(true);
                }}
              >
                <Icon name="plus" /> Nuevo adicional
              </button>
              <button
                className="adm-button adm-button-primary"
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Icon name="plus" /> Nuevo producto
              </button>
            </div>
          ) : (
            <Badge tone="muted">Solo lectura · Atención / Caja</Badge>
          )
        }
      />

      <div className="adm-product-summary">
        <span>
          <strong>{data.products.length}</strong> productos
        </span>
        <span>
          <i className="available-dot" />{" "}
          {data.products.filter((item) => item.available).length} disponibles
        </span>
        <span>
          <i className="unavailable-dot" />{" "}
          {data.products.filter((item) => !item.available).length} pausados
        </span>
        <Badge tone="muted">MariaDB</Badge>
      </div>

      <div className="adm-toolbar adm-products-toolbar">
        <label className="adm-search">
          <Icon name="search" size={18} />
          <input
            placeholder="Buscar producto…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="adm-category-tabs">
          <button
            className={category === "all" ? "is-selected" : ""}
            onClick={() => setCategory("all")}
          >
            Todos
          </button>
          {Object.entries(categoryLabels).map(([id, label]) => (
            <button
              key={id}
              className={category === id ? "is-selected" : ""}
              onClick={() => setCategory(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="adm-product-grid">
        {filtered.map((product) => (
          <article
            className={`adm-product-card ${!product.available ? "is-paused" : ""}`}
            key={product.id}
          >
            <div className="adm-product-image">
              <Image
                src={withBasePath(product.image)}
                alt={product.name}
                fill
                sizes="(max-width: 700px) 50vw, (max-width: 1100px) 33vw, 250px"
                unoptimized
              />
              <Badge tone={product.available ? "green" : "muted"}>
                {product.available ? "Disponible" : "Pausado"}
              </Badge>
              {canManage ? (
                <button
                  className="adm-product-edit"
                  onClick={() => {
                    setEditing(product);
                    setFormOpen(true);
                  }}
                  aria-label={`Editar ${product.name}`}
                >
                  <Icon name="edit" size={16} />
                </button>
              ) : null}
            </div>
            <div className="adm-product-body">
              <span className="adm-product-category">
                {product.categoryLabel}
              </span>
              <h2>{product.name}</h2>
              <p>{product.description}</p>
              <div className="adm-product-foot">
                <strong>{money(product.price)}</strong>
                {canManage ? (
                  <button
                    className={`adm-toggle ${product.available ? "toggle-on" : ""}`}
                    role="switch"
                    aria-checked={product.available}
                    aria-label={`${product.available ? "Desactivar" : "Activar"} ${product.name}`}
                    onClick={() => {
                      void toggleProduct(product.id);
                    }}
                  >
                    <i />
                  </button>
                ) : null}
              </div>
            </div>
          </article>
        ))}
        {filtered.length === 0 ? (
          <Empty
            title="Sin resultados"
            detail="Prueba con otro nombre o categoría."
          />
        ) : null}
      </div>

      {data.addons.length > 0 ? (
        <Card
          title="Cremas y adicionales"
          action={<span className="adm-muted-caption">{data.addons.length} REGISTROS</span>}
          className="adm-cash-movements"
        >
          <div className="adm-table-scroll">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>ADICIONAL</th>
                  <th>TIPO</th>
                  <th>PRECIO</th>
                  <th>ESTADO</th>
                  {canManage ? <th /> : null}
                </tr>
              </thead>
              <tbody>
                {data.addons.map((addon) => (
                  <tr key={addon.id}>
                    <td>
                      <strong>{addon.name}</strong>
                    </td>
                    <td>{addon.type === "cream" ? "Crema" : "Extra"}</td>
                    <td>
                      <strong>
                        {addon.price > 0 ? money(addon.price) : "Incluido (S/ 0.00)"}
                      </strong>
                    </td>
                    <td>
                      <Badge tone={addon.available ? "green" : "muted"}>
                        {addon.available ? "Disponible" : "Pausado"}
                      </Badge>
                    </td>
                    {canManage ? (
                      <td>
                        <button
                          className="adm-icon-button"
                          aria-label={`Editar ${addon.name}`}
                          onClick={() => {
                            setAddonEditing(addon);
                            setAddonModalOpen(true);
                          }}
                        >
                          <Icon name="edit" size={16} />
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {formOpen && canManage ? (
        <ProductModal
          product={editing}
          close={() => setFormOpen(false)}
          save={async (product) => {
            const ok = await saveProduct(product);
            if (ok) setFormOpen(false);
          }}
        />
      ) : null}

      {addonModalOpen && canManage ? (
        <AddonModal
          addon={addonEditing}
          close={() => setAddonModalOpen(false)}
          save={async (addon) => {
            const ok = await saveAddon(addon);
            if (ok) setAddonModalOpen(false);
          }}
        />
      ) : null}
    </>
  );
}

function ProductModal({
  product,
  close,
  save,
}: {
  product: AdminProduct | null;
  close: () => void;
  save: (product: Omit<AdminProduct, "updatedAt" | "sortOrder">) => Promise<void>;
}) {
  const [name, setName] = useState(product?.name ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [price, setPrice] = useState(String(product?.price ?? ""));
  const [image, setImage] = useState(
    product?.image ?? "/images/products/broaster/pecho.jpg",
  );
  const [category, setCategory] = useState<ProductCategoryId>(
    product?.categoryId ?? "broaster",
  );
  const [available, setAvailable] = useState(product?.available ?? true);
  const [featured, setFeatured] = useState(product?.featured ?? false);
  const [busy, setBusy] = useState(false);

  return (
    <Modal
      title={product ? "Editar producto" : "Crear producto"}
      subtitle="Los cambios de precio se registran en el historial y aplican al catálogo público."
      onClose={close}
    >
      <form
        className="adm-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!name.trim() || Number(price) <= 0 || !image.trim()) return;
          setBusy(true);
          await save({
            id: product?.id ?? "",
            name: name.trim(),
            description: description.trim(),
            price: Number(price),
            image: image.trim(),
            categoryId: category,
            categoryLabel: categoryLabels[category],
            available,
            featured,
          });
          setBusy(false);
        }}
      >
        <Field label="Nombre">
          <input
            required
            maxLength={160}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field label="Descripción">
          <textarea
            rows={3}
            maxLength={1000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>
        <div className="adm-form-row">
          <Field label="Categoría">
            <select
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as ProductCategoryId)
              }
            >
              {Object.entries(categoryLabels).map(([id, label]) => (
                <option value={id} key={id}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Precio (S/)">
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
          </Field>
        </div>
        <Field label="Ruta de imagen (/images/products/...)">
          <input
            required
            maxLength={300}
            value={image}
            onChange={(event) => setImage(event.target.value)}
          />
        </Field>
        <label className="adm-checkbox">
          <input
            type="checkbox"
            checked={available}
            onChange={(event) => setAvailable(event.target.checked)}
          />
          <span>Producto disponible en la carta</span>
        </label>
        <label className="adm-checkbox">
          <input
            type="checkbox"
            checked={featured}
            onChange={(event) => setFeatured(event.target.checked)}
          />
          <span>Destacar en la página de inicio</span>
        </label>
        <div className="adm-modal-actions">
          <button
            type="button"
            className="adm-button adm-button-secondary"
            onClick={close}
          >
            Cancelar
          </button>
          <button className="adm-button adm-button-primary" disabled={busy}>
            {busy ? "Guardando…" : "Guardar producto"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function AddonModal({
  addon,
  close,
  save,
}: {
  addon: CatalogAddon | null;
  close: () => void;
  save: (addon: {
    id?: string;
    name: string;
    type: AddonType;
    price: number;
    available: boolean;
  }) => Promise<void>;
}) {
  const [name, setName] = useState(addon?.name ?? "");
  const [type, setType] = useState<AddonType>(addon?.type ?? "extra");
  const [price, setPrice] = useState(String(addon?.price ?? "0"));
  const [available, setAvailable] = useState(addon?.available ?? true);
  const [busy, setBusy] = useState(false);

  return (
    <Modal
      title={addon ? "Editar adicional" : "Nuevo adicional"}
      subtitle="Disponible para pedidos en línea, Atención/Caja y Cocina."
      onClose={close}
    >
      <form
        className="adm-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!name.trim()) return;
          setBusy(true);
          await save({
            ...(addon?.id ? { id: addon.id } : {}),
            name: name.trim(),
            type,
            price: Number(price),
            available,
          });
          setBusy(false);
        }}
      >
        <Field label="Nombre del adicional">
          <input
            required
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ej. Ají especial o Porción extra"
          />
        </Field>
        <div className="adm-form-row">
          <Field label="Tipo">
            <select
              value={type}
              onChange={(event) => setType(event.target.value as AddonType)}
            >
              <option value="cream">Crema</option>
              <option value="extra">Extra</option>
            </select>
          </Field>
          <Field label="Precio (S/)">
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
          </Field>
        </div>
        <label className="adm-checkbox">
          <input
            type="checkbox"
            checked={available}
            onChange={(event) => setAvailable(event.target.checked)}
          />
          <span>Disponible</span>
        </label>
        <div className="adm-modal-actions">
          <button
            type="button"
            className="adm-button adm-button-secondary"
            onClick={close}
          >
            Cancelar
          </button>
          <button className="adm-button adm-button-primary" disabled={busy}>
            {busy ? "Guardando…" : "Guardar adicional"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
