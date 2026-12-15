import { describe, expect, it } from "vitest";
import {
  validateCreateOrder,
  validateOrderStatus,
  validateRecordPayment,
  validateUpdateOrderContent,
} from "@/lib/orders/validation";

const baseOrder = {
  customerName: "Ana Pérez",
  channel: "web" as const,
  fulfillmentMode: "pickup" as const,
  observations: "Sin ensalada",
  idempotencyKey: "order-idempotency-0001",
  items: [{ productId: "broaster-pecho", quantity: 2 }],
  addons: [{ addonId: "crema-mayonesa", quantity: 1 }],
};

describe("order and payment Zod validation", () => {
  it("normalizes text and merges duplicate product and addon lines", () => {
    const parsed = validateCreateOrder({
      ...baseOrder,
      customerName: "  Ana Pérez  ",
      items: [
        { productId: "broaster-pecho", quantity: 2 },
        { productId: "broaster-pecho", quantity: 3 },
      ],
      addons: [
        { addonId: "crema-mayonesa", quantity: 1 },
        { addonId: "crema-mayonesa", quantity: 2 },
      ],
    });

    expect(parsed.customerName).toBe("Ana Pérez");
    expect(parsed.items).toEqual([{ productId: "broaster-pecho", quantity: 5 }]);
    expect(parsed.addons).toEqual([{ addonId: "crema-mayonesa", quantity: 3 }]);
  });

  it("strips client-supplied prices and arbitrary properties", () => {
    const parsed = validateCreateOrder({
      ...baseOrder,
      items: [
        {
          productId: "broaster-pecho",
          quantity: 1,
          unitPrice: 0.01,
          name: "Manipulado",
        },
      ],
    });

    expect(parsed.items[0]).toEqual({ productId: "broaster-pecho", quantity: 1 });
    expect("unitPrice" in parsed.items[0]).toBe(false);
  });

  it("rejects empty items, malformed IDs, and excessive quantities", () => {
    expect(() => validateCreateOrder({ ...baseOrder, items: [] })).toThrow();
    expect(() =>
      validateCreateOrder({
        ...baseOrder,
        items: [{ productId: "../users", quantity: 1 }],
      }),
    ).toThrow();
    expect(() =>
      validateCreateOrder({
        ...baseOrder,
        items: [
          { productId: "broaster-pecho", quantity: 600 },
          { productId: "broaster-pecho", quantity: 400 },
        ],
      }),
    ).toThrow();
    expect(() =>
      validateCreateOrder({ ...baseOrder, idempotencyKey: "short" }),
    ).toThrow();
  });

  it("validates order content updates, statuses, and payment payloads", () => {
    const update = validateUpdateOrderContent({
      customerName: "Luis",
      items: [{ productId: "hamburguesa-crispy", quantity: 1 }],
    });
    expect(update.addons).toEqual([]);

    expect(validateOrderStatus("preparing")).toBe("preparing");
    expect(() => validateOrderStatus("unknown")).toThrow();

    const payment = validateRecordPayment({
      method: "yape",
      reference: " OP-9876 ",
      idempotencyKey: "payment-key-00000001",
    });
    expect(payment.reference).toBe("OP-9876");
  });
});
