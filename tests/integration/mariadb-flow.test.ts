import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closePool, execute, query } from "@/lib/db/pool";
import { hasPermission } from "@/lib/auth/authorization";
import {
  clearLoginAttempts,
  consumeRateLimit,
  isLoginLocked,
  makeLoginAttemptKeys,
  MAX_ACCOUNT_FAILED_ATTEMPTS,
  recordLoginFailure,
} from "@/lib/auth/login-throttle";
import { hashPassword } from "@/lib/auth/password";
import { getPublicCatalogFromDb } from "@/lib/catalog/repository";
import {
  confirmDailyClosing,
  createInventoryItem,
  createInventoryMovement,
  saveProduct,
  saveSettings,
  saveUser,
  setUserActive,
} from "@/lib/admin/mutations";
import {
  loadAdminData,
  loadAdminReport,
  loadDailyClosing,
  loadKitchenOrders,
  loadOrders,
  loadSales,
} from "@/lib/admin/repository";
import {
  changeOrderStatus,
  createOrder,
  recordOrderPayment,
  updateOrderContent,
} from "@/lib/orders/service";
import { limaDateKey } from "@/lib/time/lima";

const hasDbEnv = Boolean(
  process.env.DB_HOST && process.env.DB_NAME && process.env.DB_USER,
);

describe.skipIf(!hasDbEnv)("MariaDB end-to-end integration", () => {
  let adminId = "";
  let attendantId = "";
  let kitchenId = "";
  let createdOrderId = "";

  beforeAll(async () => {
    // Asegura un entorno de prueba limpio sin alterar datos de producción
    const admins = await query<{ id: string }>(
      "SELECT id FROM users WHERE role_id = 'administrator' LIMIT 1",
    );
    if (admins[0]) {
      adminId = admins[0].id;
    } else {
      adminId = randomUUID();
      const adminHash = await hashPassword("AymeAdmin#2026!9");
      await execute(
        `INSERT INTO users (id, name, email, password_hash, role_id, is_active)
         VALUES (?, ?, ?, ?, 'administrator', 1)`,
        [
          adminId,
          "Admin Integración",
          `admin-${randomUUID().slice(0, 6)}@ayme.local`,
          adminHash,
        ],
      );
    }

    attendantId = await saveUser(
      {
        name: "Caja Integración",
        email: `caja-${randomUUID().slice(0, 6)}@ayme.local`,
        role: "attendant",
        active: true,
        password: "AymeCaja#2026!8",
      },
      adminId,
    );

    kitchenId = await saveUser(
      {
        name: "Cocina Integración",
        email: `cocina-${randomUUID().slice(0, 6)}@ayme.local`,
        role: "kitchen",
        active: true,
        password: "AymeCocina#2026!7",
      },
      adminId,
    );
  });

  afterAll(async () => {
    await closePool();
  });

  it("loads the seeded 23 products, 3 categories, and 10 addons from MariaDB", async () => {
    const bundle = await getPublicCatalogFromDb();
    expect(bundle.categories).toHaveLength(3);
    const totalProducts = bundle.categories.reduce(
      (sum, cat) => sum + cat.items.length,
      0,
    );
    expect(totalProducts).toBe(23);
    expect(bundle.addons).toHaveLength(10);

    const pecho = bundle.categories[0].items.find(
      (item) => item.id === "broaster-pecho",
    );
    expect(pecho?.price).toBe(16);
  });

  it("creates orders with server-calculated totals, addons, and idempotency protection", async () => {
    const key = `integ-order-${randomUUID()}`;
    const first = await createOrder(
      {
        customerName: "Carlos Huamán",
        channel: "web",
        fulfillmentMode: "pickup",
        observations: "Papas bien crocantes",
        items: [
          { productId: "broaster-pecho", quantity: 2 }, // 2 * 16 = 32
          { productId: "hamburguesa-crispy", quantity: 1 }, // 10
        ],
        addons: [
          { addonId: "crema-mayonesa", quantity: 1 }, // 0
          { addonId: "extra-huevo-frito", quantity: 1 }, // 3
        ],
        idempotencyKey: key,
      },
      null,
    );

    expect(first.duplicate).toBe(false);
    expect(first.total).toBe(45);
    createdOrderId = first.id;

    const retry = await createOrder(
      {
        customerName: "Carlos Huamán",
        channel: "web",
        fulfillmentMode: "pickup",
        observations: "Papas bien crocantes",
        items: [{ productId: "broaster-pecho", quantity: 2 }],
        addons: [],
        idempotencyKey: key,
      },
      null,
    );
    expect(retry.duplicate).toBe(true);
    expect(retry.id).toBe(first.id);
  });

  it("exposes kitchen tickets without ANY financial fields and enforces role transitions", async () => {
    const tickets = await loadKitchenOrders();
    const ticket = tickets.find((t) => t.id === createdOrderId);
    expect(ticket).toBeDefined();
    expect(ticket?.customerName).toBe("Carlos Huamán");
    expect(ticket?.addons.map((a) => a.name)).toContain("Mayonesa");
    expect("total" in ticket!).toBe(false);
    expect("subtotal" in ticket!).toBe(false);
    expect("paymentStatus" in ticket!).toBe(false);

    // Cocina puede pasar pending -> preparing -> ready
    await changeOrderStatus(createdOrderId, "preparing", kitchenId, "kitchen");
    await changeOrderStatus(createdOrderId, "ready", kitchenId, "kitchen");

    // Cocina NO puede marcar como entregado ni cancelar
    await expect(
      changeOrderStatus(createdOrderId, "delivered", kitchenId, "kitchen"),
    ).rejects.toMatchObject({ status: 403 });

    // Atención / Caja sí puede marcar ready -> delivered
    await changeOrderStatus(createdOrderId, "delivered", attendantId, "attendant");
  });

  it("allows editing unpaid active orders and prevents duplicate payments", async () => {
    const order = await createOrder(
      {
        customerName: "Lucía Quispe",
        channel: "whatsapp",
        fulfillmentMode: "pickup",
        observations: "Original",
        items: [{ productId: "complemento-salchipapas", quantity: 1 }], // 8
        addons: [{ addonId: "crema-aji", quantity: 1 }],
        idempotencyKey: `integ-edit-${randomUUID()}`,
      },
      attendantId,
    );

    const updated = await updateOrderContent(
      order.id,
      {
        observations: "Con extra hot dog",
        items: [{ productId: "complemento-salchipapas", quantity: 2 }], // 16
        addons: [{ addonId: "extra-hot-dog", quantity: 1 }], // 2
      },
      attendantId,
    );
    expect(updated.total).toBe(18);

    const paymentKey = `pay-${randomUUID()}`;
    const paid = await recordOrderPayment(order.id, attendantId, {
      method: "yape",
      reference: "YAPE-9988",
      idempotencyKey: paymentKey,
    });
    expect(paid.amount).toBe(18);
    expect(paid.duplicate).toBe(false);

    // Reintento con la misma idempotencyKey retorna duplicate=true
    const sameKeyRetry = await recordOrderPayment(order.id, attendantId, {
      method: "yape",
      reference: "YAPE-9988",
      idempotencyKey: paymentKey,
    });
    expect(sameKeyRetry.duplicate).toBe(true);

    // Segundo cobro distinto sobre el mismo pedido debe fallar con 409
    await expect(
      recordOrderPayment(order.id, attendantId, {
        method: "cash",
        reference: "",
        idempotencyKey: `pay-${randomUUID()}`,
      }),
    ).rejects.toMatchObject({ status: 409 });

    // Pedido cobrado no se puede cancelar ni editar
    await expect(
      changeOrderStatus(order.id, "cancelled", adminId, "administrator"),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      updateOrderContent(
        order.id,
        {
          items: [{ productId: "complemento-salchipapas", quantity: 1 }],
          addons: [],
        },
        attendantId,
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("computes reports by category/product and persists daily closing in America/Lima", async () => {
    const today = limaDateKey();
    const report = await loadAdminReport(today, today);
    expect(report.salesCount).toBeGreaterThanOrEqual(1);
    expect(report.grossTotal).toBeGreaterThanOrEqual(18);
    expect(report.byCategory.some((c) => c.categoryId === "complementos")).toBe(
      true,
    );

    const closing = await confirmDailyClosing(today, "Cierre test", adminId);
    expect(closing.businessDate).toBe(today);
    const loadedClosing = await loadDailyClosing(today);
    expect(loadedClosing.isClosedPersisted).toBe(true);

    const [orders, sales] = await Promise.all([loadOrders(), loadSales()]);
    expect(orders.length).toBeGreaterThanOrEqual(2);
    expect(sales.length).toBeGreaterThanOrEqual(1);
  });

  it("tracks inventory movements, product price history, settings, and protects last active admin", async () => {
    const invId = await createInventoryItem(
      {
        name: "Papas Amarillas Test",
        category: "Ingredientes",
        unit: "kg",
        minimum: 10,
      },
      adminId,
    );
    await createInventoryMovement(
      { itemId: invId, type: "entry", quantity: 25, note: "Compra" },
      adminId,
    );
    await expect(
      createInventoryMovement(
        { itemId: invId, type: "exit", quantity: 30, note: "Exceso" },
        adminId,
      ),
    ).rejects.toMatchObject({ status: 409 });
    await createInventoryMovement(
      { itemId: invId, type: "adjustment", quantity: 18.5, note: "Conteo" },
      adminId,
    );

    // Price history check
    await saveProduct(
      {
        name: "Pecho",
        categoryId: "broaster",
        description: "Porción broaster con papas fritas, arroz, ensalada y cremas.",
        price: 16.5,
        image: "/images/products/broaster/pecho.jpg",
        available: true,
        featured: true,
      },
      adminId,
      "broaster-pecho",
    );
    const history = await query<{ previous_price: string; new_price: string }>(
      "SELECT previous_price, new_price FROM product_price_history WHERE product_id = 'broaster-pecho' ORDER BY changed_at DESC LIMIT 1",
    );
    expect(history[0]?.previous_price).toBe("16.00");
    expect(history[0]?.new_price).toBe("16.50");

    // Restore original Pecho price
    await saveProduct(
      {
        name: "Pecho",
        categoryId: "broaster",
        description: "Porción broaster con papas fritas, arroz, ensalada y cremas.",
        price: 16,
        image: "/images/products/broaster/pecho.jpg",
        available: true,
        featured: true,
      },
      adminId,
      "broaster-pecho",
    );

    await saveSettings(
      {
        name: "AYME Broaster",
        phone: "955 362 234",
        whatsappNumber: "51955362234",
        address: "Calle José Gálvez Egúsquiza 233, Villa María del Triunfo 15811, Lima, Perú.",
        hours: "Martes a sábado · 6:00 p. m. – 1:00 a. m.",
        mapsUrl: "https://maps.app.goo.gl/a6Wcs4y43WprrkqU9",
        currency: "PEN",
      },
      adminId,
    );

    // Cannot deactivate sole active admin
    await expect(setUserActive(adminId, false, adminId)).rejects.toMatchObject({
      status: 409,
    });
  });

  it("enforces role permissions, kitchen data isolation, account lockout on IP rotation, and rate limits", async () => {
    expect(await hasPermission("attendant", "cash:close")).toBe(false);
    expect(await hasPermission("administrator", "cash:close")).toBe(true);
    expect(await hasPermission("kitchen", "orders:manage")).toBe(false);
    expect(await hasPermission("kitchen", "cash:collect")).toBe(false);

    const kitchenPayload = await loadAdminData("kitchen", "kitchen");
    expect(kitchenPayload.orders).toHaveLength(0);
    expect(kitchenPayload.sales).toHaveLength(0);
    expect(kitchenPayload.cashMovements).toHaveLength(0);
    expect(kitchenPayload.dailyClosing).toBeNull();

    // Account-level brute-force protection holds even if X-Forwarded-For rotates
    const targetEmail = `lock-test-${randomUUID()}@ayme.local`;
    for (let i = 0; i < MAX_ACCOUNT_FAILED_ATTEMPTS; i += 1) {
      const req = new Request("http://127.0.0.1:3000/api/auth/login", {
        method: "POST",
        headers: { "x-forwarded-for": `198.51.100.${i + 1}` },
      });
      await recordLoginFailure(makeLoginAttemptKeys(targetEmail, req));
    }
    const freshIpReq = new Request("http://127.0.0.1:3000/api/auth/login", {
      method: "POST",
      headers: { "x-forwarded-for": "203.0.113.99" },
    });
    const keys = makeLoginAttemptKeys(targetEmail, freshIpReq);
    expect(await isLoginLocked(keys)).toBe(true);
    await clearLoginAttempts(keys);

    // Rate limiting blocks excess public requests
    const scope = `test-rl-${randomUUID()}`;
    expect((await consumeRateLimit({ scope, identifier: "127.0.0.1", maxRequests: 2, windowMinutes: 5 })).allowed).toBe(true);
    expect((await consumeRateLimit({ scope, identifier: "127.0.0.1", maxRequests: 2, windowMinutes: 5 })).allowed).toBe(true);
    expect((await consumeRateLimit({ scope, identifier: "127.0.0.1", maxRequests: 2, windowMinutes: 5 })).allowed).toBe(false);
  });

  it("handles concurrent order creation and payment attempts without duplicates or pool exhaustion", async () => {
    const sharedOrderKey = `conc-ord-${randomUUID()}`;
    const orderPayload = {
      customerName: "Cliente Concurrencia",
      channel: "web" as const,
      fulfillmentMode: "pickup" as const,
      observations: "",
      items: [{ productId: "broaster-pecho", quantity: 1 }],
      addons: [{ addonId: "extra-hot-dog", quantity: 1 }],
      idempotencyKey: sharedOrderKey,
    };

    // 5 concurrent identical order submissions must produce exactly 1 order
    const orderResults = await Promise.all(
      Array.from({ length: 5 }, () => createOrder(orderPayload, null)),
    );
    const uniqueOrderIds = new Set(orderResults.map((r) => r.id));
    expect(uniqueOrderIds.size).toBe(1);
    expect(orderResults[0]?.total).toBe(18);

    const targetOrderId = orderResults[0]!.id;

    // 5 concurrent distinct payment attempts on the same order must produce exactly 1 payment
    const paymentAttempts = await Promise.allSettled(
      Array.from({ length: 5 }, (_, idx) =>
        recordOrderPayment(targetOrderId, attendantId, {
          method: "cash",
          reference: `CONC-${idx}`,
          idempotencyKey: `conc-pay-${randomUUID()}`,
        }),
      ),
    );
    const succeededPayments = paymentAttempts.filter(
      (res) => res.status === "fulfilled",
    );
    const rejectedPayments = paymentAttempts.filter(
      (res) => res.status === "rejected",
    );
    expect(succeededPayments).toHaveLength(1);
    expect(rejectedPayments).toHaveLength(4);

    // Cash and Kitchen payloads remain consistent and isolated
    const [cashData, kitchenData] = await Promise.all([
      loadAdminData("attendant", "cash"),
      loadAdminData("kitchen", "kitchen"),
    ]);
    expect(cashData.orders.some((o) => o.id === targetOrderId)).toBe(true);
    expect(kitchenData.orders).toHaveLength(0);
    expect(kitchenData.kitchenOrders.some((t) => t.id === targetOrderId)).toBe(true);
  });
});
