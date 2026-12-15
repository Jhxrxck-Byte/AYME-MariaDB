import { WHATSAPP_NUMBER } from "@/lib/catalog/defaults";
import type { ConfirmedOrderReceipt } from "@/features/order/types";

export function formatPrice(amount: number) {
  return `S/ ${amount.toFixed(2)}`;
}

export function buildConfirmedOrderWhatsappUrl(
  receipt: ConfirmedOrderReceipt,
  whatsappNumber = WHATSAPP_NUMBER,
): string {
  const lines: string[] = [
    `¡Hola AYME! Acabo de registrar mi pedido ${receipt.orderNumber} para *Recojo en tienda*:`,
    `• Cliente: ${receipt.customerName}`,
    "",
    "*Detalle del pedido:*",
    ...receipt.items.map(
      (item) =>
        `• ${item.quantity}x ${item.name} — ${formatPrice(item.unitPrice * item.quantity)}`,
    ),
  ];

  if (receipt.addons.length > 0) {
    lines.push("", "*Cremas y adicionales:*");
    for (const addon of receipt.addons) {
      const priceText =
        addon.unitPrice > 0
          ? ` (${formatPrice(addon.unitPrice * addon.quantity)})`
          : " (incluido)";
      lines.push(`• ${addon.quantity}x ${addon.name}${priceText}`);
    }
  }

  if (receipt.observations.trim()) {
    lines.push("", `*Observaciones:* ${receipt.observations.trim()}`);
  }

  lines.push("", `*Total confirmado:* ${formatPrice(receipt.total)}`);

  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
}
