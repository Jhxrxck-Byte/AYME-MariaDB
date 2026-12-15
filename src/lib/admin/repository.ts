import "server-only";
import { buildInPlaceholders, query } from "@/lib/db/pool";
import {
  limaDateKey,
  limaRangeToUtcBounds,
  parseDbDate,
  parseDbTimestamp,
  shiftLimaDate,
} from "@/lib/time/lima";
import type {
  AddonType,
  AdminData,
  AdminModuleId,
  AdminOrder,
  AdminProduct,
  AdminReportSummary,
  AdminRole,
  AdminSale,
  AdminUser,
  CashMovement,
  CatalogAddon,
  DailyClosingSummary,
  DailySalesPoint,
  FulfillmentMode,
  InventoryItem,
  InventoryMovement,
  KitchenTicket,
  OperationLogEntry,
  OrderAddon,
  OrderChannel,
  OrderItem,
  OrderStatus,
  OrderStatusHistoryEntry,
  PaymentMethod,
  ProductCategoryId,
  RestaurantSettings,
} from "@/types/admin";

const emptySettings: RestaurantSettings = {
  name: "AYME Broaster",
  phone: "955 362 234",
  whatsappNumber: "51955362234",
  address: "",
  hours: "",
  mapsUrl: "",
  currency: "PEN",
};

function createEmptyAdminData(): AdminData {
  return {
    products: [],
    addons: [],
    orders: [],
    kitchenOrders: [],
    sales: [],
    inventory: [],
    inventoryMovements: [],
    cashMovements: [],
    users: [],
    settings: emptySettings,
    activity: [],
    dailyClosing: null,
    dailySales: [],
  };
}

async function loadOrderItemsMap(orderIds: string[]) {
  const map = new Map<string, OrderItem[]>();
  if (orderIds.length === 0) return map;

  const rows = await query<{
    order_id: string;
    product_id: string;
    category_id: ProductCategoryId;
    product_name: string;
    quantity: number;
    unit_price: string;
  }>(
    `SELECT order_id, product_id, category_id, product_name, quantity, unit_price
     FROM order_items
     WHERE order_id IN (${buildInPlaceholders(orderIds.length)})
     ORDER BY order_id, id`,
    orderIds,
  );

  for (const row of rows) {
    const current = map.get(row.order_id) ?? [];
    current.push({
      productId: row.product_id,
      categoryId: row.category_id,
      name: row.product_name,
      quantity: Number(row.quantity),
      unitPrice: Number(row.unit_price),
    });
    map.set(row.order_id, current);
  }
  return map;
}

async function loadOrderAddonsMap(orderIds: string[]) {
  const map = new Map<string, OrderAddon[]>();
  if (orderIds.length === 0) return map;

  const rows = await query<{
    order_id: string;
    addon_id: string;
    addon_name: string;
    addon_type: AddonType;
    quantity: number;
    unit_price: string;
  }>(
    `SELECT order_id, addon_id, addon_name, addon_type, quantity, unit_price
     FROM order_addons
     WHERE order_id IN (${buildInPlaceholders(orderIds.length)})
     ORDER BY order_id, id`,
    orderIds,
  );

  for (const row of rows) {
    const current = map.get(row.order_id) ?? [];
    current.push({
      addonId: row.addon_id,
      name: row.addon_name,
      type: row.addon_type,
      quantity: Number(row.quantity),
      unitPrice: Number(row.unit_price),
    });
    map.set(row.order_id, current);
  }
  return map;
}

async function loadOrderStatusHistoryMap(orderIds: string[]) {
  const map = new Map<string, OrderStatusHistoryEntry[]>();
  if (orderIds.length === 0) return map;

  const rows = await query<{
    order_id: string;
    previous_status: OrderStatus | null;
    new_status: OrderStatus;
    changed_at: Date | string;
    note: string;
    changed_by: string | null;
  }>(
    `SELECT h.order_id, h.previous_status, h.new_status, h.created_at AS changed_at, h.note,
            u.name AS changed_by
     FROM order_status_history h
     LEFT JOIN users u ON u.id = h.changed_by
     WHERE h.order_id IN (${buildInPlaceholders(orderIds.length)})
     ORDER BY h.order_id, h.created_at ASC, h.id ASC`,
    orderIds,
  );

  for (const row of rows) {
    const current = map.get(row.order_id) ?? [];
    current.push({
      previousStatus: row.previous_status,
      status: row.new_status,
      changedAt: parseDbTimestamp(row.changed_at),
      note: row.note,
      changedBy: row.changed_by ?? "Sistema",
    });
    map.set(row.order_id, current);
  }
  return map;
}

export async function loadOrders(options?: {
  activeOrTodayOnly?: boolean;
}): Promise<AdminOrder[]> {
  const activeOrTodayOnly = Boolean(options?.activeOrTodayOnly);
  const todayKey = activeOrTodayOnly ? limaDateKey() : null;

  const rows = await query<{
    id: string;
    order_number: string | number;
    customer_name: string;
    channel: OrderChannel;
    fulfillment_mode: FulfillmentMode;
    created_at: Date | string;
    business_date: Date | string;
    status_code: OrderStatus;
    observations: string;
    subtotal: string;
    addons_total: string;
    total: string;
    payment_id: string | null;
    payment_method: PaymentMethod | null;
  }>(
    activeOrTodayOnly
      ? `SELECT o.id, o.order_number, o.customer_name, o.channel, o.fulfillment_mode,
                o.created_at, o.business_date, o.status_code, o.observations,
                o.subtotal, o.addons_total, o.total,
                p.id AS payment_id, p.method AS payment_method
         FROM orders o
         LEFT JOIN payments p ON p.order_id = o.id
         WHERE o.id IN (
           SELECT id FROM (
             SELECT id, created_at FROM orders
             WHERE status_code IN ('pending', 'confirmed', 'preparing', 'ready')
             UNION
             SELECT id, created_at FROM orders
             WHERE business_date = ?
           ) recent_orders
         )
         ORDER BY o.created_at DESC
         LIMIT 200`
      : `SELECT o.id, o.order_number, o.customer_name, o.channel, o.fulfillment_mode,
                o.created_at, o.business_date, o.status_code, o.observations,
                o.subtotal, o.addons_total, o.total,
                p.id AS payment_id, p.method AS payment_method
         FROM orders o
         LEFT JOIN payments p ON p.order_id = o.id
         ORDER BY o.created_at DESC
         LIMIT 500`,
    activeOrTodayOnly && todayKey ? [todayKey] : [],
  );

  const orderIds = rows.map((row) => row.id);
  const [itemsByOrder, addonsByOrder, historyByOrder] = await Promise.all([
    loadOrderItemsMap(orderIds),
    loadOrderAddonsMap(orderIds),
    loadOrderStatusHistoryMap(orderIds),
  ]);

  return rows.map((row) => ({
    id: row.id,
    number: `#${row.order_number}`,
    customerName: row.customer_name,
    channel: row.channel,
    createdAt: parseDbTimestamp(row.created_at),
    businessDate: parseDbDate(row.business_date),
    status: row.status_code,
    paymentStatus: row.payment_id ? "paid" : "pending",
    fulfillmentMode: row.fulfillment_mode,
    ...(row.payment_method ? { paymentMethod: row.payment_method } : {}),
    subtotal: Number(row.subtotal),
    addonsTotal: Number(row.addons_total),
    total: Number(row.total),
    observations: row.observations,
    items: itemsByOrder.get(row.id) ?? [],
    addons: addonsByOrder.get(row.id) ?? [],
    statusHistory: historyByOrder.get(row.id) ?? [],
  }));
}

/**
 * Consulta exclusiva de Cocina: estrictamente SIN precios, importes, totales ni datos financieros.
 */
export async function loadKitchenOrders(): Promise<KitchenTicket[]> {
  const rows = await query<{
    id: string;
    order_number: string | number;
    customer_name: string;
    channel: OrderChannel;
    fulfillment_mode: FulfillmentMode;
    created_at: Date | string;
    updated_at: Date | string;
    status_code: KitchenTicket["status"];
    observations: string;
  }>(
    `SELECT id, order_number, customer_name, channel, fulfillment_mode,
            created_at, updated_at, status_code, observations
     FROM orders
     WHERE status_code IN ('pending', 'confirmed', 'preparing', 'ready')
     ORDER BY created_at ASC
     LIMIT 150`,
  );

  const orderIds = rows.map((row) => row.id);
  if (orderIds.length === 0) return [];

  const [itemRows, addonRows] = await Promise.all([
    query<{ order_id: string; product_name: string; quantity: number }>(
      `SELECT oi.order_id, oi.product_name, oi.quantity
       FROM order_items oi
       WHERE oi.order_id IN (${buildInPlaceholders(orderIds.length)})
       ORDER BY oi.id ASC`,
      orderIds,
    ),
    query<{
      order_id: string;
      addon_name: string;
      addon_type: AddonType;
      quantity: number;
    }>(
      `SELECT oa.order_id, oa.addon_name, oa.addon_type, oa.quantity
       FROM order_addons oa
       WHERE oa.order_id IN (${buildInPlaceholders(orderIds.length)})
       ORDER BY oa.id ASC`,
      orderIds,
    ),
  ]);

  const itemsMap = new Map<string, KitchenTicket["items"]>();
  for (const row of itemRows) {
    const list = itemsMap.get(row.order_id) ?? [];
    list.push({ name: row.product_name, quantity: Number(row.quantity) });
    itemsMap.set(row.order_id, list);
  }

  const addonsMap = new Map<string, KitchenTicket["addons"]>();
  for (const row of addonRows) {
    const list = addonsMap.get(row.order_id) ?? [];
    list.push({
      name: row.addon_name,
      type: row.addon_type,
      quantity: Number(row.quantity),
    });
    addonsMap.set(row.order_id, list);
  }

  return rows.map((row) => ({
    id: row.id,
    number: `#${row.order_number}`,
    customerName: row.customer_name,
    channel: row.channel,
    fulfillmentMode: row.fulfillment_mode,
    createdAt: parseDbTimestamp(row.created_at),
    updatedAt: parseDbTimestamp(row.updated_at),
    status: row.status_code,
    observations: row.observations,
    items: itemsMap.get(row.id) ?? [],
    addons: addonsMap.get(row.id) ?? [],
  }));
}

export async function loadProducts(
  includeUnavailable: boolean,
): Promise<AdminProduct[]> {
  const rows = await query<{
    id: string;
    name: string;
    category_id: ProductCategoryId;
    category_label: string;
    description: string;
    price: string;
    image_url: string;
    is_available: number | boolean;
    is_featured: number | boolean;
    sort_order: number;
    updated_at: Date | string;
  }>(
    `SELECT p.id, p.name, p.category_id, c.label AS category_label, p.description,
            p.price, p.image_url, p.is_available, p.is_featured, p.sort_order, p.updated_at
     FROM products p
     JOIN categories c ON c.id = p.category_id
     WHERE (? = 1 OR p.is_available = 1)
     ORDER BY c.position ASC, p.sort_order ASC, p.name ASC
     LIMIT 500`,
    [includeUnavailable ? 1 : 0],
  );

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    categoryId: row.category_id,
    categoryLabel: row.category_label,
    description: row.description,
    price: Number(row.price),
    image: row.image_url,
    available: Boolean(row.is_available),
    featured: Boolean(row.is_featured),
    sortOrder: Number(row.sort_order),
    updatedAt: parseDbTimestamp(row.updated_at),
  }));
}

export async function loadAddons(
  includeUnavailable: boolean,
): Promise<CatalogAddon[]> {
  const rows = await query<{
    id: string;
    name: string;
    addon_type: AddonType;
    price: string;
    is_available: number | boolean;
    sort_order: number;
  }>(
    `SELECT id, name, addon_type, price, is_available, sort_order
     FROM addons
     WHERE (? = 1 OR is_available = 1)
     ORDER BY sort_order ASC, name ASC`,
    [includeUnavailable ? 1 : 0],
  );

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    type: row.addon_type,
    price: Number(row.price),
    available: Boolean(row.is_available),
    sortOrder: Number(row.sort_order),
  }));
}

export async function loadSales(): Promise<AdminSale[]> {
  const rows = await query<{
    id: string;
    order_id: string;
    order_number: string | number;
    sold_at: Date | string;
    business_date: Date | string;
    subtotal: string;
    addons_total: string;
    total: string;
    payment_method: PaymentMethod;
    cashier_name: string | null;
  }>(
    `SELECT s.id, s.order_id, s.order_number, s.sold_at, s.business_date,
            s.subtotal, s.addons_total, s.total, s.payment_method,
            u.name AS cashier_name
     FROM sales s
     JOIN orders o ON o.id = s.order_id
     LEFT JOIN users u ON u.id = s.cashier_id
     WHERE o.status_code <> 'cancelled'
     ORDER BY s.sold_at DESC
     LIMIT 500`,
  );

  const orderIds = rows.map((row) => row.order_id);
  const [itemsByOrder, addonsByOrder] = await Promise.all([
    loadOrderItemsMap(orderIds),
    loadOrderAddonsMap(orderIds),
  ]);

  return rows.map((row) => ({
    id: row.id,
    orderId: row.order_id,
    orderNumber: `#${row.order_number}`,
    createdAt: parseDbTimestamp(row.sold_at),
    businessDate: parseDbDate(row.business_date),
    subtotal: Number(row.subtotal),
    addonsTotal: Number(row.addons_total),
    total: Number(row.total),
    paymentMethod: row.payment_method,
    cashier: row.cashier_name ?? "—",
    items: itemsByOrder.get(row.order_id) ?? [],
    addons: addonsByOrder.get(row.order_id) ?? [],
  }));
}

export async function loadCashMovements(): Promise<CashMovement[]> {
  const rows = await query<{
    id: string;
    amount: string;
    method: PaymentMethod;
    created_at: Date | string;
    customer_name: string;
    order_number: string | number;
    user_name: string | null;
  }>(
    `SELECT crm.id, crm.amount, crm.method, crm.created_at,
            o.customer_name, o.order_number, u.name AS user_name
     FROM cash_register_movements crm
     JOIN payments p ON p.id = crm.payment_id
     JOIN orders o ON o.id = p.order_id
     LEFT JOIN users u ON u.id = crm.recorded_by
     ORDER BY crm.created_at DESC
     LIMIT 500`,
  );

  return rows.map((row) => ({
    id: row.id,
    type: "income",
    description: `Cobro pedido #${row.order_number} · ${row.customer_name}`,
    amount: Number(row.amount),
    method: row.method,
    createdAt: parseDbTimestamp(row.created_at),
    userName: row.user_name ?? "—",
  }));
}

export async function loadDailyClosing(
  dateKey: string = limaDateKey(),
): Promise<DailyClosingSummary> {
  const [orderAggRows, paymentAggRows, closingRows] = await Promise.all([
    query<{
      total: number;
      cancelled: number;
      pending: number;
      preparing: number;
      ready: number;
      delivered: number;
    }>(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(CASE WHEN status_code = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled,
              COALESCE(SUM(CASE WHEN status_code IN ('pending', 'confirmed') THEN 1 ELSE 0 END), 0) AS pending,
              COALESCE(SUM(CASE WHEN status_code = 'preparing' THEN 1 ELSE 0 END), 0) AS preparing,
              COALESCE(SUM(CASE WHEN status_code = 'ready' THEN 1 ELSE 0 END), 0) AS ready,
              COALESCE(SUM(CASE WHEN status_code = 'delivered' THEN 1 ELSE 0 END), 0) AS delivered
       FROM orders
       WHERE business_date = ?`,
      [dateKey],
    ),
    query<{ method: PaymentMethod; count: number; total: string }>(
      `SELECT method, COUNT(*) AS count, COALESCE(SUM(amount), 0) AS total
       FROM cash_register_movements
       WHERE business_date = ?
       GROUP BY method
       ORDER BY method ASC`,
      [dateKey],
    ),
    query<{
      notes: string;
      closed_at: Date | string;
      closed_by_name: string | null;
    }>(
      `SELECT dc.notes, dc.closed_at, u.name AS closed_by_name
       FROM daily_closings dc
       LEFT JOIN users u ON u.id = dc.closed_by
       WHERE dc.business_date = ?
       LIMIT 1`,
      [dateKey],
    ),
  ]);

  const orderAgg = orderAggRows[0];
  const byMethod = paymentAggRows.map((row) => ({
    method: row.method,
    count: Number(row.count),
    total: Number(row.total),
  }));
  const closing = closingRows[0];

  return {
    businessDate: dateKey,
    isClosedPersisted: Boolean(closing),
    closedAt: closing ? parseDbTimestamp(closing.closed_at) : null,
    closedBy: closing?.closed_by_name ?? null,
    closingNotes: closing?.notes ?? "",
    orders: {
      total: Number(orderAgg?.total ?? 0),
      cancelled: Number(orderAgg?.cancelled ?? 0),
      pending: Number(orderAgg?.pending ?? 0),
      preparing: Number(orderAgg?.preparing ?? 0),
      ready: Number(orderAgg?.ready ?? 0),
      delivered: Number(orderAgg?.delivered ?? 0),
    },
    payments: {
      count: byMethod.reduce((sum, item) => sum + item.count, 0),
      total: byMethod.reduce((sum, item) => sum + item.total, 0),
      byMethod,
    },
  };
}

export async function loadDailySales(): Promise<DailySalesPoint[]> {
  const todayKey = limaDateKey();
  const startKey = shiftLimaDate(todayKey, -6);

  const rows = await query<{
    business_date: Date | string;
    count: number;
    total: string;
  }>(
    `SELECT business_date, COUNT(*) AS count, COALESCE(SUM(total), 0) AS total
     FROM sales
     WHERE business_date BETWEEN ? AND ?
     GROUP BY business_date
     ORDER BY business_date ASC`,
    [startKey, todayKey],
  );

  return rows.map((row) => ({
    businessDate: parseDbDate(row.business_date),
    count: Number(row.count),
    total: Number(row.total),
  }));
}

export async function loadAdminReport(
  from: string,
  to: string,
): Promise<AdminReportSummary> {
  const { startUtc, endExclusiveUtc } = limaRangeToUtcBounds(from, to);

  const [orderRows, salesAggRows, methodRows, dailyRows, topProductRows, categoryRows] =
    await Promise.all([
      query<{ count: number; cancelled: number }>(
        `SELECT COUNT(*) AS count,
                COALESCE(SUM(CASE WHEN status_code = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled
         FROM orders
         WHERE business_date BETWEEN ? AND ?`,
        [from, to],
      ),
      query<{ count: number; total: string; units: string }>(
        `SELECT COUNT(*) AS count,
                COALESCE(SUM(s.total), 0) AS total,
                COALESCE(SUM((SELECT SUM(oi.quantity) FROM order_items oi WHERE oi.order_id = s.order_id)), 0) AS units
         FROM sales s
         JOIN orders o ON o.id = s.order_id
         WHERE o.status_code <> 'cancelled'
           AND s.sold_at >= ? AND s.sold_at < ?`,
        [startUtc, endExclusiveUtc],
      ),
      query<{ method: PaymentMethod; count: number; total: string }>(
        `SELECT s.payment_method AS method, COUNT(*) AS count, COALESCE(SUM(s.total), 0) AS total
         FROM sales s
         JOIN orders o ON o.id = s.order_id
         WHERE o.status_code <> 'cancelled'
           AND s.sold_at >= ? AND s.sold_at < ?
         GROUP BY s.payment_method
         ORDER BY s.payment_method ASC`,
        [startUtc, endExclusiveUtc],
      ),
      query<{ business_date: Date | string; count: number; total: string }>(
        `SELECT s.business_date, COUNT(*) AS count, COALESCE(SUM(s.total), 0) AS total
         FROM sales s
         JOIN orders o ON o.id = s.order_id
         WHERE o.status_code <> 'cancelled'
           AND s.sold_at >= ? AND s.sold_at < ?
         GROUP BY s.business_date
         ORDER BY s.business_date ASC`,
        [startUtc, endExclusiveUtc],
      ),
      query<{ name: string; quantity: string; revenue: string }>(
        `SELECT oi.product_name AS name,
                COALESCE(SUM(oi.quantity), 0) AS quantity,
                COALESCE(SUM(oi.line_total), 0) AS revenue
         FROM sales s
         JOIN orders o ON o.id = s.order_id
         JOIN order_items oi ON oi.order_id = s.order_id
         WHERE o.status_code <> 'cancelled'
           AND s.sold_at >= ? AND s.sold_at < ?
         GROUP BY oi.product_name
         ORDER BY quantity DESC, revenue DESC, oi.product_name ASC
         LIMIT 8`,
        [startUtc, endExclusiveUtc],
      ),
      query<{
        category_id: string;
        category_label: string;
        units: string;
        revenue: string;
      }>(
        `SELECT oi.category_id, c.label AS category_label,
                COALESCE(SUM(oi.quantity), 0) AS units,
                COALESCE(SUM(oi.line_total), 0) AS revenue
         FROM sales s
         JOIN orders o ON o.id = s.order_id
         JOIN order_items oi ON oi.order_id = s.order_id
         JOIN categories c ON c.id = oi.category_id
         WHERE o.status_code <> 'cancelled'
           AND s.sold_at >= ? AND s.sold_at < ?
         GROUP BY oi.category_id, c.label, c.position
         ORDER BY c.position ASC`,
        [startUtc, endExclusiveUtc],
      ),
    ]);

  return {
    from,
    to,
    ordersCount: Number(orderRows[0]?.count ?? 0),
    cancelledOrders: Number(orderRows[0]?.cancelled ?? 0),
    salesCount: Number(salesAggRows[0]?.count ?? 0),
    grossTotal: Number(salesAggRows[0]?.total ?? 0),
    unitsSold: Number(salesAggRows[0]?.units ?? 0),
    methods: methodRows.map((row) => ({
      method: row.method,
      count: Number(row.count),
      total: Number(row.total),
    })),
    daily: dailyRows.map((row) => ({
      businessDate: parseDbDate(row.business_date),
      count: Number(row.count),
      total: Number(row.total),
    })),
    topProducts: topProductRows.map((row) => ({
      name: row.name,
      quantity: Number(row.quantity),
      revenue: Number(row.revenue),
    })),
    byCategory: categoryRows.map((row) => ({
      categoryId: row.category_id,
      categoryLabel: row.category_label,
      units: Number(row.units),
      revenue: Number(row.revenue),
    })),
  };
}

export async function loadInventory(): Promise<InventoryItem[]> {
  const rows = await query<{
    id: string;
    name: string;
    category: string;
    unit: string;
    on_hand: string;
    minimum_stock: string;
    updated_at: Date | string;
  }>(
    `SELECT id, name, category, unit, on_hand, minimum_stock, updated_at
     FROM inventory_items
     WHERE is_active = 1
     ORDER BY name ASC
     LIMIT 500`,
  );

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    category: row.category,
    unit: row.unit,
    onHand: Number(row.on_hand),
    minimum: Number(row.minimum_stock),
    updatedAt: parseDbTimestamp(row.updated_at),
  }));
}

export async function loadInventoryMovements(): Promise<InventoryMovement[]> {
  const rows = await query<{
    id: string;
    item_id: string;
    item_name: string;
    movement_type: InventoryMovement["type"];
    quantity_delta: string;
    resulting_on_hand: string;
    note: string;
    created_at: Date | string;
    user_name: string | null;
  }>(
    `SELECT m.id, m.item_id, i.name AS item_name, m.movement_type,
            m.quantity_delta, m.resulting_on_hand, m.note, m.created_at,
            u.name AS user_name
     FROM inventory_movements m
     JOIN inventory_items i ON i.id = m.item_id
     LEFT JOIN users u ON u.id = m.recorded_by
     ORDER BY m.created_at DESC
     LIMIT 500`,
  );

  return rows.map((row) => ({
    id: row.id,
    itemId: row.item_id,
    itemName: row.item_name,
    type: row.movement_type,
    quantity: Number(row.quantity_delta),
    resultingOnHand: Number(row.resulting_on_hand),
    note: row.note,
    createdAt: parseDbTimestamp(row.created_at),
    userName: row.user_name ?? "—",
  }));
}

export async function loadUsers(): Promise<AdminUser[]> {
  const rows = await query<{
    id: string;
    name: string;
    email: string;
    role: AdminRole;
    is_active: number | boolean;
    last_active: Date | string | null;
  }>(
    `SELECT u.id, u.name, u.email, u.role_id AS role, u.is_active,
            MAX(s.last_seen_at) AS last_active
     FROM users u
     LEFT JOIN user_sessions s ON s.user_id = u.id
     GROUP BY u.id, u.name, u.email, u.role_id, u.is_active
     ORDER BY u.name ASC
     LIMIT 500`,
  );

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    active: Boolean(row.is_active),
    lastActive: row.last_active ? parseDbTimestamp(row.last_active) : null,
  }));
}

export async function loadSettings(): Promise<RestaurantSettings> {
  const rows = await query<{
    name: string;
    phone: string;
    whatsapp_number: string;
    address: string;
    hours: string;
    maps_url: string;
    currency: "PEN";
  }>(
    `SELECT name, phone, whatsapp_number, address, hours, maps_url, currency
     FROM business_settings
     WHERE id = 1
     LIMIT 1`,
  );
  const row = rows[0];
  return row
    ? {
        name: row.name,
        phone: row.phone,
        whatsappNumber: row.whatsapp_number,
        address: row.address,
        hours: row.hours,
        mapsUrl: row.maps_url,
        currency: row.currency,
      }
    : emptySettings;
}

export async function loadOperationHistory(): Promise<OperationLogEntry[]> {
  const rows = await query<{
    id: string | number;
    module_id: string;
    operation_type: string;
    title: string;
    summary: string;
    tone: OperationLogEntry["tone"];
    created_at: Date | string;
  }>(
    `SELECT id, module_id, operation_type, title, summary, tone, created_at
     FROM operation_history
     ORDER BY created_at DESC, id DESC
     LIMIT 20`,
  );

  return rows.map((row) => ({
    id: String(row.id),
    moduleId: row.module_id,
    operationType: row.operation_type,
    title: row.title,
    detail: row.summary,
    createdAt: parseDbTimestamp(row.created_at),
    tone: row.tone,
  }));
}

export async function loadAdminData(
  role: AdminRole,
  module: AdminModuleId,
): Promise<AdminData> {
  const data = createEmptyAdminData();

  if (module === "kitchen") {
    data.kitchenOrders = await loadKitchenOrders();
    return data;
  }

  const needsOrders = ["dashboard", "orders", "cash", "reports"].includes(module);
  const needsSales = ["dashboard", "sales", "reports"].includes(module);
  const needsProducts = ["dashboard", "orders", "cash", "products"].includes(module);
  const needsAddons = ["orders", "cash", "products"].includes(module);

  const tasks: Promise<unknown>[] = [];
  if (needsOrders) {
    tasks.push(
      loadOrders({
        activeOrTodayOnly: module === "cash" || module === "dashboard",
      }).then((value) => {
        data.orders = value;
      }),
    );
  }
  if (needsSales) {
    tasks.push(loadSales().then((value) => { data.sales = value; }));
  }
  if (needsProducts) {
    tasks.push(
      loadProducts(role === "administrator").then((value) => {
        data.products = value;
      }),
    );
  }
  if (needsAddons) {
    tasks.push(
      loadAddons(role === "administrator").then((value) => {
        data.addons = value;
      }),
    );
  }
  if (module === "dashboard") {
    tasks.push(loadCashMovements().then((value) => { data.cashMovements = value; }));
    tasks.push(loadDailyClosing().then((value) => { data.dailyClosing = value; }));
    tasks.push(loadDailySales().then((value) => { data.dailySales = value; }));
    tasks.push(loadInventory().then((value) => { data.inventory = value; }));
  }
  if (module === "inventory") {
    tasks.push(loadInventory().then((value) => { data.inventory = value; }));
    tasks.push(
      loadInventoryMovements().then((value) => {
        data.inventoryMovements = value;
      }),
    );
  }
  if (module === "users") {
    tasks.push(loadUsers().then((value) => { data.users = value; }));
  }
  if (module === "settings") {
    tasks.push(loadSettings().then((value) => { data.settings = value; }));
  }
  if (role === "administrator" && module === "dashboard") {
    tasks.push(loadOperationHistory().then((value) => { data.activity = value; }));
  }

  await Promise.all(tasks);
  return data;
}
