"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { withBasePath } from "@/lib/base-path";
import type {
  AddonType,
  AdminData,
  AdminModuleId,
  AdminOrder,
  AdminProduct,
  AdminRole,
  AdminUser,
  FulfillmentMode,
  InventoryItem,
  OrderChannel,
  OrderStatus,
  PaymentMethod,
  RestaurantSettings,
} from "@/types/admin";

type EditableUser = Omit<AdminUser, "lastActive"> & {
  lastActive?: string | null;
  password?: string;
};

type CreateStaffOrderInput = {
  customerName: string;
  channel: OrderChannel;
  fulfillmentMode: FulfillmentMode;
  observations: string;
  items: { productId: string; quantity: number }[];
  addons: { addonId: string; quantity: number }[];
  idempotencyKey?: string;
};

type UpdateOrderContentInput = {
  customerName?: string;
  observations?: string;
  items: { productId: string; quantity: number }[];
  addons: { addonId: string; quantity: number }[];
};

type AdminContextValue = {
  data: AdminData;
  role: AdminRole;
  currentUser: Pick<AdminUser, "id" | "name" | "email" | "role">;
  notice: string;
  notify: (message: string) => void;
  updateOrderStatus: (id: string, status: OrderStatus) => Promise<boolean>;
  updateOrderContent: (
    id: string,
    input: UpdateOrderContentInput,
  ) => Promise<boolean>;
  createOrder: (
    order: CreateStaffOrderInput,
  ) => Promise<{ id: string; orderNumber: string } | null>;
  recordPayment: (
    id: string,
    method: PaymentMethod,
    reference?: string,
  ) => Promise<boolean>;
  confirmDailyClosing: (notes?: string) => Promise<boolean>;
  saveProduct: (
    product: Omit<AdminProduct, "updatedAt" | "sortOrder"> & {
      updatedAt?: string;
    },
  ) => Promise<boolean>;
  toggleProduct: (id: string) => Promise<boolean>;
  saveAddon: (addon: {
    id?: string;
    name: string;
    type: AddonType;
    price: number;
    available: boolean;
  }) => Promise<boolean>;
  moveInventory: (
    item: InventoryItem,
    type: "entry" | "exit" | "adjustment",
    quantity: number,
    note: string,
  ) => Promise<boolean>;
  createInventoryItem: (item: {
    name: string;
    category: string;
    unit: string;
    minimum: number;
  }) => Promise<boolean>;
  saveUser: (user: EditableUser) => Promise<boolean>;
  toggleUser: (id: string) => Promise<boolean>;
  saveSettings: (settings: RestaurantSettings) => Promise<boolean>;
  reload: () => Promise<void>;
};

const AdminContext = createContext<AdminContextValue | null>(null);

type AdminProviderProps = {
  children: React.ReactNode;
  initialData: AdminData;
  role: AdminRole;
  currentUser: Pick<AdminUser, "id" | "name" | "email" | "role">;
  module: AdminModuleId;
};

export function AdminProvider({
  children,
  initialData,
  role,
  currentUser,
  module,
}: AdminProviderProps) {
  const router = useRouter();
  const [data, setData] = useState(initialData);
  const [notice, setNotice] = useState("");
  const etagRef = useRef<string | null>(null);
  const lastJsonRef = useRef<string>("");

  const notify = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3400);
  }, []);

  const reload = useCallback(async () => {
    const headers: HeadersInit = etagRef.current
      ? { "If-None-Match": etagRef.current }
      : {};
    const response = await fetch(
      withBasePath(`/api/admin/state?module=${encodeURIComponent(module)}`),
      { cache: "no-store", headers },
    );
    if (response.status === 304) {
      return;
    }
    if (response.status === 401) {
      router.replace("/admin/login");
      return;
    }
    if (!response.ok) {
      throw new Error("No se pudieron actualizar los datos.");
    }
    const nextEtag = response.headers.get("etag");
    if (nextEtag) etagRef.current = nextEtag;
    const raw = await response.text();
    if (raw === lastJsonRef.current) {
      return;
    }
    lastJsonRef.current = raw;
    const nextData: AdminData = JSON.parse(raw) as AdminData;
    setData(nextData);
  }, [module, router]);

  useEffect(() => {
    const intervalMs =
      module === "kitchen" ? 5_000 : module === "cash" ? 10_000 : 30_000;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void reload().catch(() => undefined);
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [module, reload]);

  const mutate = useCallback(
    async (
      path: string,
      method: "POST" | "PUT" | "PATCH",
      payload: unknown,
      successMessage: string,
    ) => {
      try {
        const response = await fetch(withBasePath(path), {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const result = (await response.json().catch(() => ({}))) as {
          error?: string;
          id?: string;
          orderNumber?: string;
        };
        if (response.status === 401) {
          router.replace("/admin/login");
          return null;
        }
        if (!response.ok) {
          throw new Error(result.error || "No se pudo completar la operación.");
        }
        await reload();
        notify(successMessage);
        return result;
      } catch (error) {
        notify(
          error instanceof Error
            ? error.message
            : "No se pudo completar la operación.",
        );
        return null;
      }
    },
    [notify, reload, router],
  );

  const value = useMemo<AdminContextValue>(
    () => ({
      data,
      role,
      currentUser,
      notice,
      notify,
      reload,
      updateOrderStatus: async (id, status) =>
        Boolean(
          await mutate(
            `/api/admin/orders/${encodeURIComponent(id)}`,
            "PATCH",
            { status },
            "Estado del pedido actualizado.",
          ),
        ),
      updateOrderContent: async (id, input) =>
        Boolean(
          await mutate(
            `/api/admin/orders/${encodeURIComponent(id)}`,
            "PUT",
            input,
            "Pedido actualizado en MariaDB.",
          ),
        ),
      createOrder: async (order) => {
        const result = await mutate(
          "/api/admin/orders",
          "POST",
          {
            ...order,
            idempotencyKey: order.idempotencyKey ?? crypto.randomUUID(),
          },
          "Pedido registrado en MariaDB.",
        );
        return result?.id && result.orderNumber
          ? { id: result.id, orderNumber: result.orderNumber }
          : null;
      },
      recordPayment: async (id, method, reference = "") =>
        Boolean(
          await mutate(
            `/api/admin/orders/${encodeURIComponent(id)}/payments`,
            "POST",
            { method, reference, idempotencyKey: crypto.randomUUID() },
            "Cobro y venta registrados en MariaDB.",
          ),
        ),
      confirmDailyClosing: async (notes = "") =>
        Boolean(
          await mutate(
            "/api/admin/cash/closing",
            "POST",
            { notes },
            "Cierre diario guardado en MariaDB.",
          ),
        ),
      saveProduct: async (product) => {
        const payload = {
          name: product.name,
          description: product.description,
          price: product.price,
          image: product.image,
          categoryId: product.categoryId,
          available: product.available,
          featured: product.featured,
        };
        return Boolean(
          await mutate(
            product.id
              ? `/api/admin/products/${encodeURIComponent(product.id)}`
              : "/api/admin/products",
            product.id ? "PUT" : "POST",
            payload,
            "Producto guardado en MariaDB.",
          ),
        );
      },
      toggleProduct: async (id) => {
        const product = data.products.find((entry) => entry.id === id);
        if (!product) return false;
        return Boolean(
          await mutate(
            `/api/admin/products/${encodeURIComponent(id)}`,
            "PATCH",
            { available: !product.available },
            "Disponibilidad actualizada.",
          ),
        );
      },
      saveAddon: async (addon) =>
        Boolean(
          await mutate(
            addon.id
              ? `/api/admin/addons/${encodeURIComponent(addon.id)}`
              : "/api/admin/addons",
            addon.id ? "PUT" : "POST",
            {
              name: addon.name,
              type: addon.type,
              price: addon.price,
              available: addon.available,
            },
            "Adicional guardado en MariaDB.",
          ),
        ),
      moveInventory: async (item, type, quantity, note) =>
        Boolean(
          await mutate(
            "/api/admin/inventory/movements",
            "POST",
            { itemId: item.id, type, quantity, note },
            "Movimiento de inventario registrado.",
          ),
        ),
      createInventoryItem: async (item) =>
        Boolean(
          await mutate(
            "/api/admin/inventory/items",
            "POST",
            item,
            "Artículo de inventario creado.",
          ),
        ),
      saveUser: async (user) => {
        const payload = {
          name: user.name,
          email: user.email,
          role: user.role,
          active: user.active,
          ...(user.password ? { password: user.password } : {}),
        };
        return Boolean(
          await mutate(
            user.id
              ? `/api/admin/users/${encodeURIComponent(user.id)}`
              : "/api/admin/users",
            user.id ? "PUT" : "POST",
            payload,
            "Usuario guardado en MariaDB.",
          ),
        );
      },
      toggleUser: async (id) => {
        const user = data.users.find((entry) => entry.id === id);
        if (!user) return false;
        return Boolean(
          await mutate(
            `/api/admin/users/${encodeURIComponent(id)}`,
            "PATCH",
            { active: !user.active },
            "Estado de usuario actualizado.",
          ),
        );
      },
      saveSettings: async (settings) =>
        Boolean(
          await mutate(
            "/api/admin/settings",
            "PUT",
            settings,
            "Configuración guardada en MariaDB.",
          ),
        ),
    }),
    [data, role, currentUser, notice, notify, reload, mutate],
  );

  return (
    <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
  );
}

export function useAdmin() {
  const context = useContext(AdminContext);
  if (!context) {
    throw new Error("useAdmin debe utilizarse dentro de AdminProvider");
  }
  return context;
}

export type { AdminOrder };
