import type { Metadata } from "next";
import { CategoryPage } from "@/features/landing/components/category-page";
import { defaultCategoryCatalog } from "@/lib/catalog/defaults";
import { getMarketingCatalog } from "@/lib/catalog/repository";

export const metadata: Metadata = {
  title: "Complementos | AYME Broaster",
  description:
    "Salchipapas, porción de papas, porción de hot dog, huevo frito, pollito a la plancha y cremas AYME.",
};

export const dynamic = "force-dynamic";

export default async function ComplementosPage() {
  const { categories, addons, settings } = await getMarketingCatalog();
  const categoryData =
    categories.find((c) => c.id === "complementos") ?? defaultCategoryCatalog[2];

  return (
    <CategoryPage
      categoryId="complementos"
      categoryData={categoryData}
      addons={addons}
      settings={settings}
    />
  );
}
