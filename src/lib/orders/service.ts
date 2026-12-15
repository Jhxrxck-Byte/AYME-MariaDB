import "server-only";
import { randomUUID } from "node:crypto";
import {
  buildInPlaceholders,
  inTransaction,
  isDuplicateEntryError,
  query,
  type DbClient,
} from "@/lib/db/pool";
import { recordAuditAndOperation } from "@/lib/audit/logger";
import { DomainError } from "@/lib/errors";
import { centsToMoney, centsToNumber, moneyToCents } from "@/lib/finance/money";
import {
  UUID_PATTERN,
  type CreateOrderInput,
  type RecordPaymentInput,
  type UpdateOrderContentInput,
} from "@/lib/orders/validation";
import { limaDateKey } from "@/lib/time/lima";
import type { AddonType, AdminRole, OrderStatus, ProductCategoryId } from "@/types/admin";

type ProductCatalogRow = {
  id: string;
  category_id: ProductCategoryId;
  name: string;
  price: string;
  is_available: number | boolean;
};

type AddonCatalogRow = {
  id: string;
  name: string;
  addon_type: AddonType;
  price: string;
  is_available: number | boolean;
};

async function resolveOrderLines(
  client: DbClient,
  items: { productId: string; quantity: number }[],
  addons: { addonId: string; quantity: number }[],
) {
  const productIds = items.map((item) => item.productId);
  const productRows = await client.query<ProductCatalogRow>(
    `SELECT id, category_id, name, price, is_available
     FROM products
     WHERE id IN (${buildInPlaceholders(productIds.length)})
     LOCK IN SHARE MODE`,
    productIds,
  );

  const productMap = new Map(productRows.map((row) => [row.id, row]));
  if (productMap.size !== items.length) {
    throw new DomainError("Uno o más productos ya no están disponibles.", 409);
  }

  let subtotalCents = 0;
  const resolvedItems = items.map((item) => {
    const product = productMap.get(item.productId);
    if (!product || !Boolean(product.is_available)) {
      throw new DomainError("Uno o más productos no están disponibles.", 409);
    }
    const unitPriceCents = moneyToCents(product.price);
    subtotalCents += unitPriceCents * item.quantity;
    return {
      productId: product.id,
      categoryId: product.category_id,
      productName: product.name,
      quantity: item.quantity,
      unitPriceCents,
    };
  });

  let addonsTotalCents = 0;
  let resolvedAddons: {
    addonId: string;
    addonName: string;
    addonType: AddonType;
    quantity: number;
    unitPriceCents: number;
  }[] = [];

  if (addons.length > 0) {
    const addonIds = addons.map((addon) => addon.addonId);
    const addonRows = await client.query<AddonCatalogRow>(
      `SELECT id, name, addon_type, price, is_available
       FROM addons
       WHERE id IN (${buildInPlaceholders(addonIds.length)})
       LOCK IN SHARE MODE`,
      addonIds,
    );

    const addonMap = new Map(addonRows.map((row) => [row.id, row]));
    if (addonMap.size !== addons.length) {
      throw new DomainError("Uno o más adicionales no están disponibles.", 409);
    }

    resolvedAddons = addons.map((addon) => {
      const found = addonMap.get(addon.addonId);
      if (!found || !Boolean(found.is_available)) {
        throw new DomainError("Uno o más adicionales no están disponibles.", 409);
      }
      const unitPriceCents = moneyToCents(found.price);
      addonsTotalCents += unitPriceCents * addon.quantity;
      return {
        addonId: found.id,
        addonName: found.name,
        addonType: found.addon_type,
        quantity: addon.quantity,
        unitPriceCents,
      };
    });
  }

  const totalCents = subtotalCents + addonsTotalCents;
  if (!Number.isSafeInteger(totalCents)) {
    throw new DomainError("El total del pedido supera el límite permitido.", 400);
  }

  return {
    resolvedItems,
    resolvedAddons,
    subtotalCents,
    addonsTotalCents,
    totalCents,
  };
}

export async function createOrder(
  input: CreateOrderInput,
  actorId: string | null,
) {
  const runCreation = () =>
    inTransaction(async (client) => {
      const existing = await client.query<{
        id: string;
        order_number: string | number;
        total: string;
      }>(
        `SELECT id, order_number, total
         FROM orders
         WHERE idempotency_key = ?
         LIMIT 1`,
        [input.idempotencyKey],
      );

      if (existing[0]) {
        return {
          id: existing[0].id,
          orderNumber: `#${existing[0].order_number}`,
          total: Number(existing[0].total),
          duplicate: true,
        };
      }

      const {
        resolvedItems,
        resolvedAddons,
        subtotalCents,
        addonsTotalCents,
        totalCents,
      } = await resolveOrderLines(client, input.items, input.addons);

      const orderId = randomUUID();
      const businessDate = limaDateKey();

      await client.execute(
        `INSERT INTO orders
           (id, customer_name, channel, fulfillment_mode, status_code, observations,
            subtotal, addons_total, total, business_date, created_by, idempotency_key)
         VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          input.customerName,
          input.channel,
          input.fulfillmentMode,
          input.observations,
          centsToMoney(subtotalCents),
          centsToMoney(addonsTotalCents),
          centsToMoney(totalCents),
          businessDate,
          actorId,
          input.idempotencyKey,
        ],
      );

      const createdRows = await client.query<{ order_number: string | number }>(
        "SELECT order_number FROM orders WHERE id = ? LIMIT 1",
        [orderId],
      );
      const orderNumberRaw = createdRows[0]?.order_number;
      if (!orderNumberRaw) {
        throw new Error("No se pudo recuperar el número de pedido generado.");
      }

      for (const line of resolvedItems) {
        await client.execute(
          `INSERT INTO order_items
             (id, order_id, product_id, category_id, product_name, quantity, unit_price)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            randomUUID(),
            orderId,
            line.productId,
            line.categoryId,
            line.productName,
            line.quantity,
            centsToMoney(line.unitPriceCents),
          ],
        );
      }

      for (const addon of resolvedAddons) {
        await client.execute(
          `INSERT INTO order_addons
             (id, order_id, addon_id, addon_name, addon_type, quantity, unit_price)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            randomUUID(),
            orderId,
            addon.addonId,
            addon.addonName,
            addon.addonType,
            addon.quantity,
            centsToMoney(addon.unitPriceCents),
          ],
        );
      }

      await client.execute(
        `INSERT INTO order_status_history (order_id, previous_status, new_status, changed_by, note)
         VALUES (?, NULL, 'pending', ?, ?)`,
        [orderId, actorId, `Canal: ${input.channel}`],
      );

      await recordAuditAndOperation(client, {
        actorId,
        action: "order_created",
        entityType: "order",
        entityId: orderId,
        moduleId: "orders",
        operationType: "order_created",
        title: `Pedido #${orderNumberRaw} registrado`,
        summary: `${input.customerName} · ${input.channel} · ${input.fulfillmentMode === "pickup" ? "Recojo en tienda" : "En local"}`,
        tone: "wine",
      });

      return {
        id: orderId,
        orderNumber: `#${orderNumberRaw}`,
        total: centsToNumber(totalCents),
        duplicate: false,
      };
    });

  try {
    return await runCreation();
  } catch (error) {
    if (isDuplicateEntryError(error)) {
      const existing = await query<{
        id: string;
        order_number: string | number;
        total: string;
      }>(
        `SELECT id, order_number, total
         FROM orders
         WHERE idempotency_key = ?
         LIMIT 1`,
        [input.idempotencyKey],
      );
      if (existing[0]) {
        return {
          id: existing[0].id,
          orderNumber: `#${existing[0].order_number}`,
          total: Number(existing[0].total),
          duplicate: true,
        };
      }
    }
    throw error;
  }
}

export async function updateOrderContent(
  orderId: string,
  input: UpdateOrderContentInput,
  actorId: string,
) {
  if (!UUID_PATTERN.test(orderId)) {
    throw new DomainError("Identificador de pedido no válido.", 400);
  }

  return inTransaction(async (client) => {
    const orderRows = await client.query<{
      id: string;
      order_number: string | number;
      status_code: OrderStatus;
      customer_name: string;
      observations: string;
    }>(
      `SELECT id, order_number, status_code, customer_name, observations
       FROM orders
       WHERE id = ?
       FOR UPDATE`,
      [orderId],
    );
    const order = orderRows[0];
    if (!order) {
      throw new DomainError("No se encontró el pedido.", 404);
    }
    if (order.status_code === "delivered" || order.status_code === "cancelled") {
      throw new DomainError("No se puede modificar un pedido entregado o cancelado.", 409);
    }

    const paidRows = await client.query<{ id: string }>(
      "SELECT id FROM payments WHERE order_id = ? LIMIT 1",
      [orderId],
    );
    if (paidRows[0]) {
      throw new DomainError("No se puede modificar el detalle de un pedido ya cobrado.", 409);
    }

    const {
      resolvedItems,
      resolvedAddons,
      subtotalCents,
      addonsTotalCents,
      totalCents,
    } = await resolveOrderLines(client, input.items, input.addons);

    await client.execute("DELETE FROM order_items WHERE order_id = ?", [orderId]);
    await client.execute("DELETE FROM order_addons WHERE order_id = ?", [orderId]);

    for (const line of resolvedItems) {
      await client.execute(
        `INSERT INTO order_items
           (id, order_id, product_id, category_id, product_name, quantity, unit_price)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          orderId,
          line.productId,
          line.categoryId,
          line.productName,
          line.quantity,
          centsToMoney(line.unitPriceCents),
        ],
      );
    }

    for (const addon of resolvedAddons) {
      await client.execute(
        `INSERT INTO order_addons
           (id, order_id, addon_id, addon_name, addon_type, quantity, unit_price)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          orderId,
          addon.addonId,
          addon.addonName,
          addon.addonType,
          addon.quantity,
          centsToMoney(addon.unitPriceCents),
        ],
      );
    }

    const nextName = input.customerName ?? order.customer_name;
    const nextObservations = input.observations ?? order.observations;

    await client.execute(
      `UPDATE orders
       SET customer_name = ?, observations = ?, subtotal = ?, addons_total = ?, total = ?, updated_at = UTC_TIMESTAMP(3)
       WHERE id = ?`,
      [
        nextName,
        nextObservations,
        centsToMoney(subtotalCents),
        centsToMoney(addonsTotalCents),
        centsToMoney(totalCents),
        orderId,
      ],
    );

    await recordAuditAndOperation(client, {
      actorId,
      action: "order_updated",
      entityType: "order",
      entityId: orderId,
      moduleId: "orders",
      operationType: "order_updated",
      title: `Pedido #${order.order_number} modificado`,
      summary: `Detalle actualizado (${nextName}) · Total S/ ${centsToMoney(totalCents)}`,
      tone: "gold",
    });

    return {
      orderNumber: `#${order.order_number}`,
      total: centsToNumber(totalCents),
    };
  });
}

const allowedTransitions: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "preparing", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

export async function changeOrderStatus(
  orderId: string,
  nextStatus: OrderStatus,
  actorId: string,
  actorRole: AdminRole,
) {
  if (!UUID_PATTERN.test(orderId)) {
    throw new DomainError("Identificador de pedido no válido.", 400);
  }

  return inTransaction(async (client) => {
    const rows = await client.query<{
      id: string;
      order_number: string | number;
      status_code: OrderStatus;
    }>(
      `SELECT id, order_number, status_code
       FROM orders
       WHERE id = ?
       FOR UPDATE`,
      [orderId],
    );
    const order = rows[0];
    if (!order) {
      throw new DomainError("No se encontró el pedido.", 404);
    }
    if (order.status_code === nextStatus) {
      return { orderNumber: `#${order.order_number}`, unchanged: true };
    }
    if (!allowedTransitions[order.status_code].includes(nextStatus)) {
      throw new DomainError("Ese cambio de estado no está permitido.", 409);
    }

    if (actorRole === "kitchen") {
      const validKitchenMove =
        ((order.status_code === "pending" || order.status_code === "confirmed") &&
          nextStatus === "preparing") ||
        (order.status_code === "preparing" && nextStatus === "ready");
      if (!validKitchenMove) {
        throw new DomainError(
          "Cocina solo puede iniciar preparación o marcar el pedido como listo.",
          403,
        );
      }
    }

    if (actorRole === "attendant") {
      const validAttendantMove =
        (order.status_code === "pending" && nextStatus === "confirmed") ||
        (order.status_code === "ready" && nextStatus === "delivered") ||
        nextStatus === "cancelled";
      if (!validAttendantMove) {
        throw new DomainError(
          "Atención / Caja solo puede confirmar pedidos pendientes, entregar pedidos listos o cancelar pedidos sin cobro.",
          403,
        );
      }
    }

    if (nextStatus === "cancelled") {
      const payments = await client.query<{ total: string }>(
        "SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE order_id = ?",
        [orderId],
      );
      if (Number(payments[0]?.total ?? 0) > 0) {
        throw new DomainError(
          "Un pedido cobrado no se puede cancelar desde esta pantalla.",
          409,
        );
      }
    }

    await client.execute(
      `UPDATE orders
       SET status_code = ?, updated_at = UTC_TIMESTAMP(3)
       WHERE id = ?`,
      [nextStatus, orderId],
    );

    await client.execute(
      `INSERT INTO order_status_history (order_id, previous_status, new_status, changed_by)
       VALUES (?, ?, ?, ?)`,
      [orderId, order.status_code, nextStatus, actorId],
    );

    await recordAuditAndOperation(client, {
      actorId,
      action: "order_status_changed",
      entityType: "order",
      entityId: orderId,
      moduleId: actorRole === "kitchen" ? "kitchen" : "orders",
      operationType: "order_status_changed",
      title: `Pedido #${order.order_number} · ${nextStatus}`,
      summary: `Estado cambiado de ${order.status_code} a ${nextStatus}`,
      tone: nextStatus === "ready" || nextStatus === "delivered" ? "green" : "gold",
    });

    return { orderNumber: `#${order.order_number}`, unchanged: false };
  });
}

export async function recordOrderPayment(
  orderId: string,
  actorId: string,
  input: RecordPaymentInput,
) {
  if (!UUID_PATTERN.test(orderId)) {
    throw new DomainError("Identificador de pedido no válido.", 400);
  }

  return inTransaction(async (client) => {
    const orderRows = await client.query<{
      id: string;
      order_number: string | number;
      subtotal: string;
      addons_total: string;
      total: string;
      status_code: OrderStatus;
    }>(
      `SELECT id, order_number, subtotal, addons_total, total, status_code
       FROM orders
       WHERE id = ?
       FOR UPDATE`,
      [orderId],
    );

    const order = orderRows[0];
    if (!order) {
      throw new DomainError("No se encontró el pedido.", 404);
    }
    if (order.status_code === "cancelled") {
      throw new DomainError("No se puede cobrar un pedido cancelado.", 409);
    }

    const totalCents = moneyToCents(order.total);
    if (totalCents <= 0) {
      throw new DomainError("El importe del pedido debe ser mayor a cero para cobrarlo.", 409);
    }

    const existingKey = await client.query<{ id: string; order_id: string }>(
      "SELECT id, order_id FROM payments WHERE idempotency_key = ? LIMIT 1",
      [input.idempotencyKey],
    );
    if (existingKey[0]) {
      if (existingKey[0].order_id !== orderId) {
        throw new DomainError("Referencia de cobro ya utilizada en otro pedido.", 409);
      }
      return {
        paymentId: existingKey[0].id,
        orderNumber: `#${order.order_number}`,
        amount: Number(order.total),
        duplicate: true,
      };
    }

    const existingOrderPayment = await client.query<{ id: string }>(
      "SELECT id FROM payments WHERE order_id = ? LIMIT 1",
      [orderId],
    );
    if (existingOrderPayment[0]) {
      throw new DomainError("Este pedido ya tiene un cobro registrado.", 409);
    }

    const registers = await client.query<{ id: string }>(
      "SELECT id FROM cash_registers WHERE is_active = 1 ORDER BY created_at ASC LIMIT 1",
    );
    if (!registers[0]) {
      throw new DomainError("No hay una caja habilitada.", 503);
    }

    const paymentId = randomUUID();
    const saleId = randomUUID();
    const movementId = randomUUID();
    const businessDate = limaDateKey();

    await client.execute(
      `INSERT INTO payments
         (id, order_id, amount, method, reference, received_by, business_date, idempotency_key)
       VALUES (?, ?, ?, ?, NULLIF(?, ''), ?, ?, ?)`,
      [
        paymentId,
        orderId,
        order.total,
        input.method,
        input.reference.trim(),
        actorId,
        businessDate,
        input.idempotencyKey,
      ],
    );

    await client.execute(
      `INSERT INTO sales
         (id, order_id, payment_id, order_number, subtotal, addons_total, total,
          payment_method, cashier_id, business_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        saleId,
        orderId,
        paymentId,
        order.order_number,
        order.subtotal,
        order.addons_total,
        order.total,
        input.method,
        actorId,
        businessDate,
      ],
    );

    await client.execute(
      `INSERT INTO cash_register_movements
         (id, cash_register_id, payment_id, movement_type, amount, method, business_date, recorded_by)
       VALUES (?, ?, ?, 'sale_payment', ?, ?, ?, ?)`,
      [
        movementId,
        registers[0].id,
        paymentId,
        order.total,
        input.method,
        businessDate,
        actorId,
      ],
    );

    await recordAuditAndOperation(client, {
      actorId,
      action: "payment_recorded",
      entityType: "payment",
      entityId: paymentId,
      moduleId: "cash",
      operationType: "payment_recorded",
      title: `Cobro de pedido #${order.order_number}`,
      summary: `Venta registrada · S/ ${order.total} (${input.method})`,
      tone: "green",
    });

    return {
      paymentId,
      saleId,
      orderNumber: `#${order.order_number}`,
      amount: Number(order.total),
      duplicate: false,
    };
  });
}
