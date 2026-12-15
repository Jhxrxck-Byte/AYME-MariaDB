import type { Metadata } from "next";
import { CategoryPage } from "@/features/landing/components/category-page";
import { defaultCategoryCatalog } from "@/lib/catalog/defaults";
import { getMarketingCatalog } from "@/lib/catalog/repository";

export const metadata: Metadata = {
  title: "Hamburguesas | AYME Broaster",
  description:
    "Hamburguesa Crispy, carne, pollo deshilachado, milanesa de pollo y chorizo con papas, ensalada y cremas.",
};

export const dynamic = "force-dynamic";

export default async function HamburguesasPage() {
  const { categories, addons, settings } = await getMarketingCatalog();
  const categoryData =
    categories.find((c) => c.id === "hamburguesas") ?? defaultCategoryCatalog[1];

  return (
    <CategoryPage
      categoryId="hamburguesas"
      categoryData={categoryData}
      addons={addons}
      settings={settings}
    />
  );
}
