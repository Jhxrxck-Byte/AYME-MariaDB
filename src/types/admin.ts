export type ProductCategoryId = "broaster" | "hamburguesas" | "complementos";

export type AdminRole = "administrator" | "attendant" | "kitchen";

export type PermissionCode =
  | "dashboard:view"
  | "orders:view"
  | "orders:create"
  | "orders:manage"
  | "kitchen:view"
  | "kitchen:advance"
  | "cash:view"
  | "cash:collect"
  | "cash:close"
  | "sales:view"
  | "products:view"
  | "products:manage"
  | "inventory:view"
  | "inventory:manage"
  | "reports:view"
  | "users:view"
  | "users:manage"
  | "settings:view"
  | "settings:manage";

export type AdminModuleId =
  | "dashboard"
  | "orders"
  | "kitchen"
  | "cash"
  | "sales"
  | "products"
  | "inventory"
  | "reports"
  | "users"
  | "settings";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "ready"
  | "delivered"
  | "cancelled";

export type PaymentStatus = "pending" | "paid";
export type PaymentMethod = "cash" | "yape" | "plin" | "transfer" | "other";
export type OrderChannel = "presencial" | "whatsapp" | "telefono" | "web";
export type FulfillmentMode = "at_restaurant" | "pickup";
export type AddonType = "cream" | "extra";

export type CatalogAddon = {
  id: string;
  name: string;
  type: AddonType;
  price: number;
  available: boolean;
  sortOrder: number;
};

export type OrderItem = {
  productId: string;
  categoryId?: ProductCategoryId;
  name: string;
  quantity: number;
  unitPrice: number;
};

export type OrderAddon = {
  addonId: string;
  name: string;
  type: AddonType;
  quantity: number;
  unitPrice: number;
};

export type AdminProduct = {
  id: string;
  name: string;
  categoryId: ProductCategoryId;
  categoryLabel: string;
  description: string;
  price: number;
  image: string;
  available: boolean;
  featured: boolean;
  sortOrder: number;
  updatedAt: string;
};

export type OrderStatusHistoryEntry = {
  previousStatus: OrderStatus | null;
  status: OrderStatus;
  changedAt: string;
  note: string;
  changedBy: string;
};

export type AdminOrder = {
  id: string;
  number: string;
  customerName: string;
  channel: OrderChannel;
  createdAt: string;
  businessDate: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  fulfillmentMode: FulfillmentMode;
  paymentMethod?: PaymentMethod;
  subtotal: number;
  addonsTotal: number;
  total: number;
  items: OrderItem[];
  addons: OrderAddon[];
  observations: string;
  statusHistory?: OrderStatusHistoryEntry[];
};

export type AdminSale = {
  id: string;
  orderId: string;
  orderNumber: string;
  createdAt: string;
  businessDate: string;
  subtotal: number;
  addonsTotal: number;
  total: number;
  paymentMethod: PaymentMethod;
  cashier: string;
  items: OrderItem[];
  addons: OrderAddon[];
};

export type InventoryItem = {
  id: string;
  name: string;
  category: string;
  unit: string;
  onHand: number;
  minimum: number;
  updatedAt: string;
};

export type InventoryMovement = {
  id: string;
  itemId: string;
  itemName: string;
  type: "entry" | "exit" | "adjustment";
  quantity: number;
  resultingOnHand: number;
  note: string;
  createdAt: string;
  userName: string;
};

export type CashMovement = {
  id: string;
  type: "income";
  description: string;
  amount: number;
  method: PaymentMethod;
  createdAt: string;
  userName: string;
};

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  active: boolean;
  lastActive: string | null;
};

/**
 * Ticket de cocina: estrictamente sin precios, totales ni información financiera.
 */
export type KitchenTicket = {
  id: string;
  number: string;
  customerName: string;
  channel: OrderChannel;
  fulfillmentMode: FulfillmentMode;
  createdAt: string;
  updatedAt: string;
  status: "pending" | "confirmed" | "preparing" | "ready";
  observations: string;
  items: { name: string; quantity: number }[];
  addons: { name: string; type: AddonType; quantity: number }[];
};

export type RestaurantSettings = {
  name: string;
  phone: string;
  whatsappNumber: string;
  address: string;
  hours: string;
  mapsUrl: string;
  currency: "PEN";
};

export type OperationLogEntry = {
  id: string;
  moduleId: string;
  operationType: string;
  title: string;
  detail: string;
  createdAt: string;
  tone: "wine" | "gold" | "green" | "muted";
};

export type DailyClosingSummary = {
  businessDate: string;
  isClosedPersisted: boolean;
  closedAt: string | null;
  closedBy: string | null;
  closingNotes: string;
  orders: {
    total: number;
    cancelled: number;
    pending: number;
    preparing: number;
    ready: number;
    delivered: number;
  };
  payments: {
    count: number;
    total: number;
    byMethod: { method: PaymentMethod; count: number; total: number }[];
  };
};

export type DailySalesPoint = {
  businessDate: string;
  count: number;
  total: number;
};

export type AdminReportSummary = {
  from: string;
  to: string;
  ordersCount: number;
  cancelledOrders: number;
  salesCount: number;
  grossTotal: number;
  unitsSold: number;
  methods: { method: PaymentMethod; count: number; total: number }[];
  daily: { businessDate: string; count: number; total: number }[];
  topProducts: { name: string; quantity: number; revenue: number }[];
  byCategory: { categoryId: string; categoryLabel: string; units: number; revenue: number }[];
};

export type AdminData = {
  products: AdminProduct[];
  addons: CatalogAddon[];
  orders: AdminOrder[];
  kitchenOrders: KitchenTicket[];
  sales: AdminSale[];
  inventory: InventoryItem[];
  inventoryMovements: InventoryMovement[];
  cashMovements: CashMovement[];
  users: AdminUser[];
  settings: RestaurantSettings;
  activity: OperationLogEntry[];
  dailyClosing: DailyClosingSummary | null;
  dailySales: DailySalesPoint[];
};
