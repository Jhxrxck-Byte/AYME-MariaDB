import { z } from "zod";
import { DomainError } from "@/lib/errors";
import type { FulfillmentMode, OrderChannel, OrderStatus, PaymentMethod } from "@/types/admin";

export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9:_-]{16,100}$/;
export const SLUG_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,79}$/;
export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const orderLineSchema = z.object({
  productId: z.string().regex(SLUG_ID_PATTERN, "Identificador de producto no válido."),
  quantity: z
    .number()
    .int("La cantidad debe ser entera.")
    .min(1, "La cantidad mínima es 1.")
    .max(999, "La cantidad máxima por línea es 999."),
});

const orderAddonSchema = z.object({
  addonId: z.string().regex(SLUG_ID_PATTERN, "Identificador de adicional no válido."),
  quantity: z
    .number()
    .int("La cantidad del adicional debe ser entera.")
    .min(1, "La cantidad mínima es 1.")
    .max(50, "La cantidad máxima por adicional es 50."),
});

const createOrderSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(1, "Escribe el nombre del cliente.")
    .max(120, "El nombre no puede superar 120 caracteres."),
  channel: z.enum(["presencial", "whatsapp", "telefono", "web"]),
  fulfillmentMode: z.enum(["at_restaurant", "pickup"]),
  observations: z
    .string()
    .trim()
    .max(1000, "Las observaciones no pueden superar 1000 caracteres.")
    .optional()
    .default(""),
  items: z
    .array(orderLineSchema)
    .min(1, "Agrega al menos un producto.")
    .max(50, "Un pedido no puede superar 50 líneas de producto."),
  addons: z
    .array(orderAddonSchema)
    .max(30, "Un pedido no puede superar 30 líneas de adicionales.")
    .optional()
    .default([]),
  idempotencyKey: z
    .string()
    .regex(IDEMPOTENCY_KEY_PATTERN, "Referencia de idempotencia no válida."),
});

const updateOrderContentSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(1, "Escribe el nombre del cliente.")
    .max(120, "El nombre no puede superar 120 caracteres.")
    .optional(),
  observations: z
    .string()
    .trim()
    .max(1000, "Las observaciones no pueden superar 1000 caracteres.")
    .optional(),
  items: z
    .array(orderLineSchema)
    .min(1, "El pedido debe tener al menos un producto.")
    .max(50),
  addons: z.array(orderAddonSchema).max(30).optional().default([]),
});

const recordPaymentSchema = z.object({
  method: z.enum(["cash", "yape", "plin", "transfer", "other"]),
  reference: z.string().trim().max(160).optional().default(""),
  idempotencyKey: z
    .string()
    .regex(IDEMPOTENCY_KEY_PATTERN, "Referencia de cobro no válida."),
});

export type CreateOrderInput = {
  customerName: string;
  channel: OrderChannel;
  fulfillmentMode: FulfillmentMode;
  observations: string;
  items: { productId: string; quantity: number }[];
  addons: { addonId: string; quantity: number }[];
  idempotencyKey: string;
};

export type UpdateOrderContentInput = {
  customerName?: string;
  observations?: string;
  items: { productId: string; quantity: number }[];
  addons: { addonId: string; quantity: number }[];
};

export type RecordPaymentInput = {
  method: PaymentMethod;
  reference: string;
  idempotencyKey: string;
};

function combineItems(items: { productId: string; quantity: number }[]) {
  const quantities = new Map<string, number>();
  for (const item of items) {
    const combined = (quantities.get(item.productId) ?? 0) + item.quantity;
    if (combined > 999) {
      throw new DomainError("La cantidad por producto no puede superar 999.", 400);
    }
    quantities.set(item.productId, combined);
  }
  return Array.from(quantities, ([productId, quantity]) => ({
    productId,
    quantity,
  }));
}

function combineAddons(addons: { addonId: string; quantity: number }[]) {
  const quantities = new Map<string, number>();
  for (const addon of addons) {
    const combined = (quantities.get(addon.addonId) ?? 0) + addon.quantity;
    if (combined > 50) {
      throw new DomainError("La cantidad por adicional no puede superar 50.", 400);
    }
    quantities.set(addon.addonId, combined);
  }
  return Array.from(quantities, ([addonId, quantity]) => ({
    addonId,
    quantity,
  }));
}

export function validateCreateOrder(value: unknown): CreateOrderInput {
  const parsed = createOrderSchema.safeParse(value);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    throw new DomainError(
      firstIssue || "Revisa el nombre, canal, modalidad, productos y referencia del pedido.",
      400,
    );
  }

  return {
    customerName: parsed.data.customerName,
    channel: parsed.data.channel,
    fulfillmentMode: parsed.data.fulfillmentMode,
    observations: parsed.data.observations,
    items: combineItems(parsed.data.items),
    addons: combineAddons(parsed.data.addons),
    idempotencyKey: parsed.data.idempotencyKey,
  };
}

export function validateUpdateOrderContent(value: unknown): UpdateOrderContentInput {
  const parsed = updateOrderContentSchema.safeParse(value);
  if (!parsed.success) {
    throw new DomainError(
      parsed.error.issues[0]?.message || "Los datos del pedido no son válidos.",
      400,
    );
  }

  return {
    ...(parsed.data.customerName !== undefined
      ? { customerName: parsed.data.customerName }
      : {}),
    ...(parsed.data.observations !== undefined
      ? { observations: parsed.data.observations }
      : {}),
    items: combineItems(parsed.data.items),
    addons: combineAddons(parsed.data.addons),
  };
}

export function validateRecordPayment(value: unknown): RecordPaymentInput {
  const parsed = recordPaymentSchema.safeParse(value);
  if (!parsed.success) {
    throw new DomainError(
      parsed.error.issues[0]?.message || "Datos de cobro no válidos.",
      400,
    );
  }
  return parsed.data;
}

const VALID_STATUSES = new Set<OrderStatus>([
  "pending",
  "confirmed",
  "preparing",
  "ready",
  "delivered",
  "cancelled",
]);

export function validateOrderStatus(status: unknown): OrderStatus {
  if (typeof status !== "string" || !VALID_STATUSES.has(status as OrderStatus)) {
    throw new DomainError("Estado de pedido no válido.", 400);
  }
  return status as OrderStatus;
}
