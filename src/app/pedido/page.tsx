import type { Metadata } from "next";
import { SiteFooter } from "@/components/layout/site-footer";
import { OrderPageClient } from "@/features/order/components/order-page-client";
import { getPublicCatalogFromDb } from "@/lib/catalog/repository";

export const metadata: Metadata = {
  title: "Realiza tu pedido | AYME Broaster",
  description:
    "Elige tus favoritos de la carta AYME, confirma tu pedido para recojo en tienda y envía el detalle por WhatsApp.",
};

export const dynamic = "force-dynamic";

export default async function OrderPage() {
  let categories = null;
  let addons: Awaited<ReturnType<typeof getPublicCatalogFromDb>>["addons"] = [];
  let settings:
    | Awaited<ReturnType<typeof getPublicCatalogFromDb>>["settings"]
    | undefined = undefined;

  try {
    const bundle = await getPublicCatalogFromDb();
    categories = bundle.categories;
    addons = bundle.addons;
    settings = bundle.settings;
  } catch {
    categories = null;
  }

  return (
    <>
      <OrderPageClient
        categories={categories}
        addons={addons}
        whatsappNumber={settings?.whatsappNumber}
      />
      <SiteFooter settings={settings} />
    </>
  );
}
