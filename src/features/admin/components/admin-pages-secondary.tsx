"use client";

import { useEffect, useState } from "react";
import { withBasePath } from "@/lib/base-path";
import { useAdmin } from "@/features/admin/admin-context";
import {
  Badge,
  Card,
  Empty,
  Field,
  Icon,
  Modal,
  PageTitle,
  StatCard,
  exportCsv,
  formatDate,
  limaDateKey,
  methodText,
  money,
  roleText,
  shiftLimaDate,
  useLimaClock,
} from "@/features/admin/components/admin-ui";
import type {
  AdminReportSummary,
  AdminRole,
  AdminUser,
  InventoryItem,
  RestaurantSettings,
} from "@/types/admin";

type SecondaryModule = "inventory" | "reports" | "users" | "settings";

export function AdminSecondaryPage({ module }: { module: SecondaryModule }) {
  if (module === "inventory") return <InventoryPage />;
  if (module === "reports") return <ReportsPage />;
  if (module === "users") return <UsersPage />;
  return <SettingsPage />;
}

function InventoryPage() {
  const { data, moveInventory, createInventoryItem } = useAdmin();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [item, setItem] = useState<InventoryItem | null>(null);
  const [movementOpen, setMovementOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const filtered = data.inventory.filter(
    (entry) =>
      (!query ||
        `${entry.name} ${entry.category}`
          .toLowerCase()
          .includes(query.toLowerCase())) &&
      (filter === "all" ||
        (filter === "low"
          ? entry.onHand <= entry.minimum
          : entry.category === filter)),
  );
  const low = data.inventory.filter((entry) => entry.onHand <= entry.minimum);

  return (
    <>
      <PageTitle
        title="Inventario"
        description="Control manual de existencias, entradas, salidas y ajustes guardados en MariaDB."
        action={
          <div className="adm-heading-actions">
            <button
              className="adm-button adm-button-secondary"
              onClick={() =>
                exportCsv("ayme-inventario.csv", [
                  ["Artículo", "Categoría", "Unidad", "Existencias", "Mínimo"],
                  ...filtered.map((entry) => [
                    entry.name,
                    entry.category,
                    entry.unit,
                    entry.onHand,
                    entry.minimum,
                  ]),
                ])
              }
            >
              <Icon name="download" /> Exportar CSV
            </button>
            <button
              className="adm-button adm-button-secondary"
              onClick={() => setCreateOpen(true)}
            >
              <Icon name="plus" /> Agregar artículo
            </button>
            <button
              className="adm-button adm-button-primary"
              onClick={() => {
                setItem(data.inventory[0] ?? null);
                setMovementOpen(true);
              }}
              disabled={!data.inventory.length}
            >
              <Icon name="inventory" /> Registrar movimiento
            </button>
          </div>
        }
      />

      <div className="adm-stat-grid">
        <StatCard
          label="Artículos registrados"
          value={String(data.inventory.length)}
          note="Artículos activos en almacén"
          icon="inventory"
        />
        <StatCard
          label="Stock bajo"
          value={String(low.length)}
          note="En o por debajo del mínimo"
          icon="report"
          tone="gold"
        />
        <StatCard
          label="Movimientos"
          value={String(data.inventoryMovements.length)}
          note="Entradas, salidas y ajustes"
          icon="orders"
          tone="blue"
        />
        <StatCard
          label="Control"
          value="Manual"
          note="Ajustes auditados en MariaDB"
          icon="spark"
          tone="green"
        />
      </div>

      {low.length > 0 ? (
        <div className="adm-low-stock-banner">
          <span>
            <Icon name="report" />
          </span>
          <div>
            <strong>Revisa los niveles de stock</strong>
            <p>
              {low
                .map((entry) => `${entry.name} (${entry.onHand} ${entry.unit})`)
                .join(" · ")}
            </p>
          </div>
          <Badge tone="gold">{low.length} ALERTAS</Badge>
        </div>
      ) : null}

      <Card className="adm-table-card adm-inventory-table">
        <div className="adm-toolbar">
          <label className="adm-search">
            <Icon name="search" size={18} />
            <input
              placeholder="Buscar artículo…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label className="adm-select-wrap">
            <Icon name="filter" size={16} />
            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="all">Todas las categorías</option>
              <option value="low">Stock bajo</option>
              {Array.from(
                new Set(
                  data.inventory
                    .map((entry) => entry.category)
                    .filter(Boolean),
                ),
              ).map((category) => (
                <option value={category} key={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="adm-table-scroll">
          <table className="adm-table">
            <thead>
              <tr>
                <th>ARTÍCULO</th>
                <th>CATEGORÍA</th>
                <th>EXISTENCIAS</th>
                <th>STOCK MÍNIMO</th>
                <th>ESTADO</th>
                <th>ACTUALIZADO</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((entry) => (
                <tr key={entry.id}>
                  <td>
                    <strong>{entry.name}</strong>
                    <small className="adm-table-sub">
                      Unidad: {entry.unit}
                    </small>
                  </td>
                  <td>{entry.category || "—"}</td>
                  <td>
                    <strong>
                      {entry.onHand} {entry.unit}
                    </strong>
                  </td>
                  <td>
                    {entry.minimum} {entry.unit}
                  </td>
                  <td>
                    <Badge
                      tone={entry.onHand <= entry.minimum ? "gold" : "green"}
                    >
                      {entry.onHand <= entry.minimum ? "Reponer" : "En rango"}
                    </Badge>
                  </td>
                  <td>{formatDate(entry.updatedAt)}</td>
                  <td>
                    <button
                      className="adm-icon-button"
                      onClick={() => {
                        setItem(entry);
                        setMovementOpen(true);
                      }}
                      aria-label={`Registrar movimiento de ${entry.name}`}
                    >
                      <Icon name="plus" size={17} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 ? (
            <Empty
              title="Sin artículos para mostrar"
              detail="Agrega un artículo o cambia los filtros."
            />
          ) : null}
        </div>
        <div className="adm-table-foot">
          <span>{filtered.length} artículos</span>
          <span>Existencias iniciales en 0 hasta registrar entradas.</span>
        </div>
      </Card>

      <Card
        className="adm-table-card"
        title="Historial de movimientos"
        action={<span className="adm-muted-caption">TRAZABILIDAD</span>}
      >
        <div className="adm-table-scroll">
          <table className="adm-table">
            <thead>
              <tr>
                <th>FECHA</th>
                <th>ARTÍCULO</th>
                <th>TIPO</th>
                <th>VARIACIÓN</th>
                <th>SALDO RESULTANTE</th>
                <th>NOTA</th>
                <th>RESPONSABLE</th>
              </tr>
            </thead>
            <tbody>
              {data.inventoryMovements.map((movement) => (
                <tr key={movement.id}>
                  <td>{formatDate(movement.createdAt)}</td>
                  <td>
                    <strong>{movement.itemName}</strong>
                  </td>
                  <td>
                    <Badge
                      tone={
                        movement.type === "entry"
                          ? "green"
                          : movement.type === "exit"
                            ? "red"
                            : "blue"
                      }
                    >
                      {movement.type === "entry"
                        ? "Entrada"
                        : movement.type === "exit"
                          ? "Salida"
                          : "Ajuste"}
                    </Badge>
                  </td>
                  <td>
                    {movement.quantity > 0 ? `+${movement.quantity}` : movement.quantity}
                  </td>
                  <td>
                    <strong>{movement.resultingOnHand}</strong>
                  </td>
                  <td>{movement.note}</td>
                  <td>{movement.userName}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.inventoryMovements.length === 0 ? (
            <Empty
              title="Aún no hay movimientos"
              detail="Registra una entrada, salida o ajuste para comenzar."
            />
          ) : null}
        </div>
      </Card>

      {movementOpen && item ? (
        <InventoryMovementModal
          item={item}
          close={() => setMovementOpen(false)}
          save={moveInventory}
        />
      ) : null}
      {createOpen ? (
        <InventoryItemModal
          close={() => setCreateOpen(false)}
          save={createInventoryItem}
        />
      ) : null}
    </>
  );
}

function InventoryItemModal({
  close,
  save,
}: {
  close: () => void;
  save: (item: {
    name: string;
    category: string;
    unit: string;
    minimum: number;
  }) => Promise<boolean>;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [unit, setUnit] = useState("");
  const [minimum, setMinimum] = useState("0");
  const [busy, setBusy] = useState(false);

  return (
    <Modal
      title="Agregar artículo"
      subtitle="El nuevo artículo inicia con existencias en cero."
      onClose={close}
    >
      <form
        className="adm-form"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          const saved = await save({
            name: name.trim(),
            category: category.trim(),
            unit: unit.trim(),
            minimum: Number(minimum),
          });
          setBusy(false);
          if (saved) close();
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
        <div className="adm-form-row">
          <Field label="Categoría">
            <input
              maxLength={80}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              placeholder="Insumos, bebidas…"
            />
          </Field>
          <Field label="Unidad">
            <input
              required
              maxLength={32}
              value={unit}
              onChange={(event) => setUnit(event.target.value)}
              placeholder="kg, unidad, caja…"
            />
          </Field>
        </div>
        <Field label="Stock mínimo">
          <input
            type="number"
            min="0"
            max="1000000"
            step="0.001"
            required
            value={minimum}
            onChange={(event) => setMinimum(event.target.value)}
          />
        </Field>
        <div className="adm-modal-actions">
          <button
            type="button"
            className="adm-button adm-button-secondary"
            onClick={close}
          >
            Cancelar
          </button>
          <button className="adm-button adm-button-primary" disabled={busy}>
            {busy ? "Guardando…" : "Crear artículo"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function InventoryMovementModal({
  item,
  close,
  save,
}: {
  item: InventoryItem;
  close: () => void;
  save: (
    item: InventoryItem,
    type: "entry" | "exit" | "adjustment",
    quantity: number,
    note: string,
  ) => Promise<boolean>;
}) {
  const [type, setType] = useState<"entry" | "exit" | "adjustment">("entry");
  const [quantity, setQuantity] = useState("1");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const amount = Number(quantity);
  const invalid =
    !Number.isFinite(amount) ||
    amount <= 0 ||
    (type === "exit" && amount > item.onHand);

  return (
    <Modal
      title="Registrar movimiento"
      subtitle={`Existencias actuales: ${item.onHand} ${item.unit}.`}
      onClose={close}
    >
      <form
        className="adm-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (invalid) return;
          setBusy(true);
          const saved = await save(
            item,
            type,
            amount,
            note.trim() || "Movimiento manual",
          );
          setBusy(false);
          if (saved) close();
        }}
      >
        <Field label="Artículo">
          <input value={`${item.name} · ${item.unit}`} readOnly />
        </Field>
        <Field label="Tipo de movimiento">
          <select
            value={type}
            onChange={(event) => setType(event.target.value as typeof type)}
          >
            <option value="entry">Entrada · sumar existencias</option>
            <option value="exit">Salida · restar existencias</option>
            <option value="adjustment">Ajuste · definir saldo final</option>
          </select>
        </Field>
        <Field
          label={
            type === "adjustment"
              ? `Saldo final (${item.unit})`
              : `Cantidad (${item.unit})`
          }
        >
          <input
            type="number"
            min="0.001"
            max="1000000"
            step="0.001"
            required
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </Field>
        {type === "exit" && amount > item.onHand ? (
          <p className="adm-validation">
            La salida no puede exceder el saldo disponible.
          </p>
        ) : null}
        <Field label="Nota">
          <textarea
            rows={3}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Motivo o referencia del movimiento"
          />
        </Field>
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
            disabled={busy || invalid}
          >
            {busy ? "Guardando…" : "Guardar movimiento"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ReportsPage() {
  const { todayKey } = useLimaClock();
  const [period, setPeriod] = useState("7");
  const [start, setStart] = useState(() => shiftLimaDate(limaDateKey(), -6));
  const [end, setEnd] = useState(() => limaDateKey());
  const [report, setReport] = useState<AdminReportSummary | null>(null);
  const [loadedRange, setLoadedRange] = useState("");
  const [error, setError] = useState("");

  const validRange = Boolean(start && end && start <= end);
  const from =
    period === "today"
      ? todayKey
      : period === "30"
        ? shiftLimaDate(todayKey, -29)
        : period === "custom"
          ? start
          : shiftLimaDate(todayKey, -6);
  const to = period === "custom" ? end : todayKey;
  const requestRange = `${from}:${to}`;
  const loading = validRange && loadedRange !== requestRange;
  const visibleError = validRange
    ? loadedRange === requestRange
      ? error
      : ""
    : "Elige un rango de fechas válido.";
  const activeReport = loadedRange === requestRange ? report : null;

  useEffect(() => {
    if (!validRange) return;
    let active = true;
    fetch(
      withBasePath(
        `/api/admin/reports?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      ),
      { cache: "no-store" },
    )
      .then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as
          | (AdminReportSummary & { error?: string })
          | undefined;
        if (!response.ok || !body) {
          throw new Error(body?.error || "No se pudo cargar el reporte.");
        }
        return body;
      })
      .then((body) => {
        if (active) {
          setReport(body);
          setError("");
          setLoadedRange(requestRange);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setReport(null);
          setError(
            reason instanceof Error
              ? reason.message
              : "No se pudo cargar el reporte.",
          );
          setLoadedRange(requestRange);
        }
      });
    return () => {
      active = false;
    };
  }, [from, to, validRange, requestRange]);

  const rangeLength = validRange
    ? Math.floor(
        (new Date(`${to}T12:00:00-05:00`).getTime() -
          new Date(`${from}T12:00:00-05:00`).getTime()) /
          86_400_000,
      ) + 1
    : 0;
  const visibleDays = Math.min(30, Math.max(0, rangeLength));
  const salesByDate = new Map(
    (activeReport?.daily ?? []).map((day) => [day.businessDate, day]),
  );
  const daily = Array.from({ length: rangeLength }, (_, index) => {
    const key = shiftLimaDate(from, index);
    const date = new Date(`${key}T12:00:00-05:00`);
    const day = salesByDate.get(key);
    return {
      key,
      label: new Intl.DateTimeFormat("es-PE", {
        timeZone: "America/Lima",
        weekday: "short",
        day: "numeric",
      }).format(date),
      value: day?.total ?? 0,
      count: day?.count ?? 0,
    };
  });

  const chartDaily = daily.slice(-visibleDays);
  const max = Math.max(1, ...chartDaily.map((day) => day.value));
  const total = activeReport?.grossTotal ?? 0;
  const salesCount = activeReport?.salesCount ?? 0;
  const methods = (["cash", "yape", "plin", "transfer", "other"] as const).map(
    (method) =>
      activeReport?.methods.find((entry) => entry.method === method) ?? {
        method,
        count: 0,
        total: 0,
      },
  );
  const maxCategoryRevenue = Math.max(
    1,
    ...(activeReport?.byCategory.map((c) => c.revenue) ?? [1]),
  );

  return (
    <>
      <PageTitle
        title="Reportes"
        description="Resumen diario, ventas por productos, ventas por categorías y métodos de pago (America/Lima)."
        action={
          <button
            className="adm-button adm-button-secondary"
            disabled={!activeReport || loading}
            onClick={() =>
              exportCsv(`ayme-reporte-${from}-a-${to}.csv`, [
                ["Fecha", "Ventas pagadas", "Importe recibido"],
                ...daily.map((day) => [day.key, day.count, day.value.toFixed(2)]),
                [],
                ["Categoría", "Unidades", "Ingresos"],
                ...(activeReport?.byCategory ?? []).map((cat) => [
                  cat.categoryLabel,
                  cat.units,
                  cat.revenue.toFixed(2),
                ]),
                [],
                ["Producto", "Unidades", "Ingresos"],
                ...(activeReport?.topProducts ?? []).map((prod) => [
                  prod.name,
                  prod.quantity,
                  prod.revenue.toFixed(2),
                ]),
              ])
            }
          >
            <Icon name="download" /> Exportar reporte CSV
          </button>
        }
      />

      <div className="adm-report-period">
        <span>
          <Icon name="calendar" size={17} /> Periodo del reporte
        </span>
        <div>
          {[
            { id: "today", label: "Hoy" },
            { id: "7", label: "7 días" },
            { id: "30", label: "30 días" },
            { id: "custom", label: "Personalizado" },
          ].map((item) => (
            <button
              key={item.id}
              className={period === item.id ? "is-selected" : ""}
              onClick={() => setPeriod(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        {period === "custom" ? (
          <div className="adm-custom-range">
            <input
              type="date"
              value={start}
              max={end}
              onChange={(event) => setStart(event.target.value)}
            />
            <span>hasta</span>
            <input
              type="date"
              value={end}
              min={start}
              max={todayKey}
              onChange={(event) => setEnd(event.target.value)}
            />
          </div>
        ) : null}
      </div>

      {loading ? (
        <p className="adm-helper" role="status">
          Cargando datos del periodo desde MariaDB…
        </p>
      ) : null}
      {visibleError ? (
        <p className="adm-report-error" role="alert">
          {visibleError}
        </p>
      ) : null}

      <div className="adm-stat-grid">
        <StatCard
          label="Ventas cobradas"
          value={loading ? "…" : money(total)}
          note="Importe recibido en el periodo"
          icon="chart"
        />
        <StatCard
          label="Pedidos pagados"
          value={loading ? "…" : String(salesCount)}
          note="Cobros completos registrados"
          icon="orders"
          tone="gold"
        />
        <StatCard
          label="Ticket promedio"
          value={money(salesCount ? total / salesCount : 0)}
          note="Importe medio por venta"
          icon="wallet"
          tone="green"
        />
        <StatCard
          label="Unidades vendidas"
          value={loading ? "…" : String(activeReport?.unitsSold ?? 0)}
          note="Según los pedidos pagados"
          icon="box"
          tone="blue"
        />
      </div>

      {activeReport ? (
        <>
          <div className="adm-report-grid">
            <Card
              title="Ventas por día"
              action={<span className="adm-muted-caption">IMPORTE EN S/</span>}
              className="adm-report-chart"
            >
              <div
                className="adm-report-bars"
                style={{
                  gridTemplateColumns: `repeat(${Math.max(chartDaily.length, 1)}, minmax(22px, 1fr))`,
                }}
              >
                {chartDaily.map((day) => (
                  <div className="adm-report-day" key={day.key}>
                    <strong>{day.value ? money(day.value) : "—"}</strong>
                    <div>
                      <i
                        style={{
                          height: `${Math.max(day.value ? 12 : 3, (day.value / max) * 100)}%`,
                        }}
                      />
                    </div>
                    <small>{day.label}</small>
                  </div>
                ))}
              </div>
              <div className="adm-report-axis">
                <span>
                  {rangeLength > 30
                    ? "Gráfico: últimos 30 días del periodo."
                    : "Los días sin cobros aparecen sin valor."}
                </span>
                <span>{salesCount} ventas en periodo</span>
              </div>
            </Card>

            <Card
              title="Métodos de pago"
              action={<span className="adm-muted-caption">VENTAS</span>}
            >
              <div className="adm-method-list">
                {methods.map((entry) => {
                  const percent = salesCount
                    ? (entry.count / salesCount) * 100
                    : 0;
                  return (
                    <div key={entry.method}>
                      <div>
                        <span>{methodText[entry.method]}</span>
                        <strong>
                          {entry.count} <small>· {money(entry.total)}</small>
                        </strong>
                      </div>
                      <i>
                        <b style={{ width: `${percent}%` }} />
                      </i>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card
              title="Productos más vendidos"
              action={<span className="adm-muted-caption">UNIDADES E INGRESOS</span>}
              className="adm-report-top-products"
            >
              {activeReport.topProducts.length ? (
                activeReport.topProducts.map((entry, index) => (
                  <div className="adm-ranking-row" key={entry.name}>
                    <span className="adm-rank">0{index + 1}</span>
                    <span className="adm-ranking-name">{entry.name}</span>
                    <strong>
                      {entry.quantity}
                      <small> u. · {money(entry.revenue)}</small>
                    </strong>
                  </div>
                ))
              ) : (
                <Empty
                  title="Sin ventas en este periodo"
                  detail="Al registrar cobros aparecerán aquí."
                />
              )}
            </Card>

            <Card
              title="Ventas por categoría"
              action={<span className="adm-muted-caption">RESUMEN</span>}
            >
              {activeReport.byCategory.length ? (
                <div className="adm-method-list">
                  {activeReport.byCategory.map((cat) => (
                    <div key={cat.categoryId}>
                      <div>
                        <span>{cat.categoryLabel}</span>
                        <strong>
                          {cat.units} u. <small>· {money(cat.revenue)}</small>
                        </strong>
                      </div>
                      <i>
                        <b
                          style={{
                            width: `${(cat.revenue / maxCategoryRevenue) * 100}%`,
                          }}
                        />
                      </i>
                    </div>
                  ))}
                </div>
              ) : (
                <Empty
                  title="Sin categorías vendidas"
                  detail="Registra cobros para ver el desglose por categoría."
                />
              )}
            </Card>

            <Card title="Resumen operativo del periodo">
              <div className="adm-report-activity">
                <span>
                  <Icon name="orders" /> Pedidos registrados
                  <strong>{activeReport.ordersCount}</strong>
                </span>
                <span>
                  <Icon name="chart" /> Pedidos con pago
                  <strong>{activeReport.salesCount}</strong>
                </span>
                <span>
                  <Icon name="spark" /> Cancelados
                  <strong>{activeReport.cancelledOrders}</strong>
                </span>
              </div>
              <small className="adm-helper">
                Los cobros se agrupan por fecha comercial en la zona horaria America/Lima.
              </small>
            </Card>
          </div>

          <div className="adm-disclaimer">
            <Icon name="spark" size={15} />
            <span>
              Los importes y cálculos se ejecutan en MariaDB con precisión decimal.
            </span>
          </div>
        </>
      ) : null}
    </>
  );
}

function UsersPage() {
  const { data, saveUser, toggleUser } = useAdmin();
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("all");
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [open, setOpen] = useState(false);

  const filtered = data.users.filter(
    (user) =>
      (!query ||
        `${user.name} ${user.email}`
          .toLowerCase()
          .includes(query.toLowerCase())) &&
      (role === "all" || user.role === role),
  );

  return (
    <>
      <PageTitle
        title="Usuarios y permisos"
        description="Administra las cuentas, roles y acceso de cada trabajador."
        action={
          <button
            className="adm-button adm-button-primary"
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Icon name="plus" /> Agregar usuario
          </button>
        }
      />

      <div className="adm-role-cards">
        {(
          [
            {
              id: "administrator",
              name: "Administrador",
              description: "Acceso completo al sistema.",
              icon: "settings",
            },
            {
              id: "attendant",
              name: "Atención / Caja",
              description: "Pedidos, caja, ventas y consulta de productos.",
              icon: "cash",
            },
            {
              id: "kitchen",
              name: "Cocina",
              description: "Comandera sin precios ni importes.",
              icon: "kitchen",
            },
          ] as const
        ).map((item) => (
          <article key={item.id}>
            <span className={`adm-role-icon role-${item.id}`}>
              <Icon name={item.icon} />
            </span>
            <div>
              <strong>{item.name}</strong>
              <p>{item.description}</p>
            </div>
            <b>{data.users.filter((user) => user.role === item.id).length}</b>
          </article>
        ))}
      </div>

      <Card className="adm-table-card">
        <div className="adm-toolbar">
          <label className="adm-search">
            <Icon name="search" size={18} />
            <input
              placeholder="Buscar nombre o correo…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label className="adm-select-wrap">
            <Icon name="filter" size={16} />
            <select
              value={role}
              onChange={(event) => setRole(event.target.value)}
            >
              <option value="all">Todos los perfiles</option>
              <option value="administrator">Administrador</option>
              <option value="attendant">Atención / Caja</option>
              <option value="kitchen">Cocina</option>
            </select>
          </label>
        </div>

        <div className="adm-table-scroll">
          <table className="adm-table">
            <thead>
              <tr>
                <th>USUARIO</th>
                <th>PERFIL</th>
                <th>ESTADO</th>
                <th>ÚLTIMA ACTIVIDAD</th>
                <th>ACCESO</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div className="adm-user-cell">
                      <span className="adm-avatar adm-avatar-light">
                        {user.name
                          .split(" ")
                          .map((part) => part[0])
                          .slice(0, 2)
                          .join("")
                          .toUpperCase()}
                      </span>
                      <span>
                        <strong>{user.name}</strong>
                        <small className="adm-table-sub">{user.email}</small>
                      </span>
                    </div>
                  </td>
                  <td>
                    <Badge
                      tone={
                        user.role === "administrator"
                          ? "wine"
                          : user.role === "attendant"
                            ? "blue"
                            : "gold"
                      }
                    >
                      {roleText[user.role]}
                    </Badge>
                  </td>
                  <td>
                    <Badge tone={user.active ? "green" : "muted"}>
                      {user.active ? "Activo" : "Inactivo"}
                    </Badge>
                  </td>
                  <td>
                    {user.lastActive
                      ? formatDate(user.lastActive)
                      : "Sin actividad"}
                  </td>
                  <td>
                    <button
                      className={`adm-toggle ${user.active ? "toggle-on" : ""}`}
                      role="switch"
                      aria-checked={user.active}
                      aria-label={`${user.active ? "Desactivar" : "Activar"} ${user.name}`}
                      onClick={() => {
                        void toggleUser(user.id);
                      }}
                    >
                      <i />
                    </button>
                  </td>
                  <td>
                    <button
                      className="adm-icon-button"
                      aria-label={`Editar ${user.name}`}
                      onClick={() => {
                        setEditing(user);
                        setOpen(true);
                      }}
                    >
                      <Icon name="edit" size={17} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 ? (
            <Empty
              title="No se encontraron usuarios"
              detail="Intenta cambiar el filtro."
            />
          ) : null}
        </div>
      </Card>

      {open ? (
        <UserModal
          user={editing}
          close={() => setOpen(false)}
          save={saveUser}
        />
      ) : null}
    </>
  );
}

function UserModal({
  user,
  close,
  save,
}: {
  user: AdminUser | null;
  close: () => void;
  save: (
    user: Omit<AdminUser, "lastActive"> & { password?: string },
  ) => Promise<boolean>;
}) {
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [role, setRole] = useState<AdminRole>(user?.role ?? "attendant");
  const [active, setActive] = useState(user?.active ?? true);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <Modal
      title={user ? "Editar usuario" : "Nuevo usuario"}
      subtitle={
        user
          ? "Cambiar la contraseña revoca sus sesiones activas."
          : "Crea una cuenta protegida con hash bcrypt."
      }
      onClose={close}
    >
      <form
        className="adm-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!name.trim() || !email.trim() || (!user && password.length < 12))
            return;
          setBusy(true);
          const saved = await save({
            id: user?.id ?? "",
            name: name.trim(),
            email: email.trim(),
            role,
            active,
            ...(password ? { password } : {}),
          });
          setBusy(false);
          if (saved) close();
        }}
      >
        <Field label="Nombre">
          <input
            required
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nombre y apellido"
          />
        </Field>
        <Field label="Correo">
          <input
            required
            type="email"
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="nombre@ayme.pe"
          />
        </Field>
        <Field label={user ? "Nueva contraseña (opcional)" : "Contraseña inicial"}>
          <input
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required={!user}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        <Field label="Perfil">
          <select
            value={role}
            onChange={(event) => setRole(event.target.value as AdminRole)}
          >
            <option value="administrator">Administrador</option>
            <option value="attendant">Atención / Caja</option>
            <option value="kitchen">Cocina</option>
          </select>
        </Field>
        <label className="adm-checkbox">
          <input
            type="checkbox"
            checked={active}
            onChange={(event) => setActive(event.target.checked)}
          />
          <span>Usuario activo</span>
        </label>
        <p className="adm-helper">
          La contraseña debe tener entre 12 y 128 caracteres.
        </p>
        <div className="adm-modal-actions">
          <button
            type="button"
            className="adm-button adm-button-secondary"
            onClick={close}
          >
            Cancelar
          </button>
          <button className="adm-button adm-button-primary" disabled={busy}>
            {busy ? "Guardando…" : "Guardar usuario"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function SettingsPage() {
  const { data, saveSettings } = useAdmin();
  const [settings, setSettings] = useState<RestaurantSettings>(data.settings);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const update = (key: keyof RestaurantSettings, value: string) => {
    setSaved(false);
    setSettings((current) => ({ ...current, [key]: value }));
  };

  return (
    <>
      <PageTitle
        title="Configuración"
        description="Información comercial de AYME utilizada en el sitio público y panel operativo."
      />
      <div className="adm-settings-layout">
        <div className="adm-settings-nav">
          <a href="#restaurant" className="is-current">
            <Icon name="grid" size={17} /> Negocio
          </a>
          <a href="#contact">
            <Icon name="orders" size={17} /> Contacto y horarios
          </a>
          <a href="#preferences">
            <Icon name="settings" size={17} /> Preferencias
          </a>
        </div>

        <div className="adm-settings-content">
          <Card title="Información del restaurante" className="adm-settings-card">
            <div className="adm-settings-intro">
              <span className="adm-settings-icon">
                <Icon name="grid" size={22} />
              </span>
              <p>Datos comerciales de AYME BROASTER almacenados en MariaDB.</p>
            </div>

            <form
              className="adm-form adm-settings-form"
              id="restaurant"
              onSubmit={async (event) => {
                event.preventDefault();
                setBusy(true);
                const result = await saveSettings(settings);
                setBusy(false);
                setSaved(result);
              }}
            >
              <Field label="Nombre comercial">
                <input
                  required
                  maxLength={120}
                  value={settings.name}
                  onChange={(event) => update("name", event.target.value)}
                />
              </Field>
              <Field label="Dirección">
                <input
                  maxLength={240}
                  value={settings.address}
                  onChange={(event) => update("address", event.target.value)}
                />
              </Field>
              <div className="adm-form-row" id="contact">
                <Field label="Teléfono visible">
                  <input
                    maxLength={40}
                    value={settings.phone}
                    onChange={(event) => update("phone", event.target.value)}
                  />
                </Field>
                <Field label="WhatsApp (código país + número)">
                  <input
                    required
                    pattern="\d{8,15}"
                    maxLength={15}
                    value={settings.whatsappNumber}
                    onChange={(event) =>
                      update("whatsappNumber", event.target.value)
                    }
                  />
                </Field>
              </div>
              <Field label="Horario de atención">
                <input
                  maxLength={160}
                  value={settings.hours}
                  onChange={(event) => update("hours", event.target.value)}
                />
              </Field>
              <Field label="Enlace de ubicación (Google Maps)">
                <input
                  type="url"
                  maxLength={500}
                  value={settings.mapsUrl}
                  onChange={(event) => update("mapsUrl", event.target.value)}
                />
              </Field>
              <div className="adm-settings-section" id="preferences">
                <div>
                  <strong>Moneda y zona horaria</strong>
                  <small>
                    Precios en soles peruanos (PEN) y fechas comerciales en America/Lima.
                  </small>
                </div>
                <Badge tone="muted">PEN · America/Lima</Badge>
              </div>
              <div className="adm-settings-actions">
                <span>
                  {saved ? (
                    <>
                      <Icon name="check" size={15} /> Guardado en MariaDB
                    </>
                  ) : (
                    "Los cambios se guardan al confirmar."
                  )}
                </span>
                <button className="adm-button adm-button-primary" disabled={busy}>
                  {busy ? "Guardando…" : "Guardar cambios"}
                </button>
              </div>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}
