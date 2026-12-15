import type { AddonQuantities, CartQuantities } from "@/features/order/types";

const STORAGE_KEY = "ayme-order-v2";
const STORAGE_EVENT = "ayme-order-updated";

export type OrderSnapshot = {
  quantities: CartQuantities;
  addonQuantities: AddonQuantities;
  customerName: string;
  observations: string;
};

const EMPTY_ORDER: OrderSnapshot = {
  quantities: {},
  addonQuantities: {},
  customerName: "",
  observations: "",
};
const EMPTY_SNAPSHOT = JSON.stringify(EMPTY_ORDER);

let currentSnapshot = EMPTY_SNAPSHOT;
let initialized = false;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function initializeSnapshot() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  try {
    currentSnapshot = localStorage.getItem(STORAGE_KEY) ?? EMPTY_SNAPSHOT;
  } catch {
    currentSnapshot = EMPTY_SNAPSHOT;
  }
}

export function getOrderSnapshot() {
  initializeSnapshot();
  return currentSnapshot;
}

export function getServerOrderSnapshot() {
  return EMPTY_SNAPSHOT;
}

export function subscribeToOrder(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    try {
      currentSnapshot = localStorage.getItem(STORAGE_KEY) ?? EMPTY_SNAPSHOT;
    } catch {
      // Se conserva el estado en memoria si el navegador bloquea storage.
    }
    initialized = true;
    callback();
  };

  window.addEventListener("storage", onStorage);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(STORAGE_EVENT, callback);
  };
}

export function parseOrderSnapshot(
  snapshot: string,
  allowedProductIds?: ReadonlySet<string>,
  allowedAddonIds?: ReadonlySet<string>,
): OrderSnapshot {
  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (!isRecord(parsed)) return EMPTY_ORDER;

    const quantities: CartQuantities = {};
    if (isRecord(parsed.quantities)) {
      for (const [productId, quantity] of Object.entries(parsed.quantities)) {
        const allowed = !allowedProductIds || allowedProductIds.has(productId);
        if (
          allowed &&
          typeof quantity === "number" &&
          Number.isInteger(quantity) &&
          quantity > 0 &&
          quantity <= 999
        ) {
          quantities[productId] = quantity;
        }
      }
    }

    const addonQuantities: AddonQuantities = {};
    if (isRecord(parsed.addonQuantities)) {
      for (const [addonId, quantity] of Object.entries(parsed.addonQuantities)) {
        const allowed = !allowedAddonIds || allowedAddonIds.has(addonId);
        if (
          allowed &&
          typeof quantity === "number" &&
          Number.isInteger(quantity) &&
          quantity > 0 &&
          quantity <= 50
        ) {
          addonQuantities[addonId] = quantity;
        }
      }
    }

    return {
      quantities,
      addonQuantities,
      customerName:
        typeof parsed.customerName === "string"
          ? parsed.customerName.slice(0, 120)
          : "",
      observations:
        typeof parsed.observations === "string"
          ? parsed.observations.slice(0, 1000)
          : "",
    };
  } catch {
    return EMPTY_ORDER;
  }
}

export function updateOrderSnapshot(
  update: (current: OrderSnapshot) => OrderSnapshot,
) {
  const current = parseOrderSnapshot(getOrderSnapshot());
  const nextSnapshot = JSON.stringify(update(current));
  currentSnapshot = nextSnapshot;
  initialized = true;

  try {
    localStorage.setItem(STORAGE_KEY, nextSnapshot);
  } catch {
    // El pedido continúa funcionando en memoria.
  }

  window.dispatchEvent(new Event(STORAGE_EVENT));
}
