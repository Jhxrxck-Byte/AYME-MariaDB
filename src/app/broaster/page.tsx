import type { Metadata } from "next";
import { CategoryPage } from "@/features/landing/components/category-page";
import { defaultCategoryCatalog } from "@/lib/catalog/defaults";
import { getMarketingCatalog } from "@/lib/catalog/repository";

export const metadata: Metadata = {
  title: "Pollo Broaster | AYME Broaster",
  description:
    "Pecho, muslo, pierna, pulpitas, alitas, cuellito y mollejitas broaster con papas fritas, arroz, ensalada y cremas.",
};

export const dynamic = "force-dynamic";

export default async function BroasterPage() {
  const { categories, addons, settings } = await getMarketingCatalog();
  const categoryData =
    categories.find((c) => c.id === "broaster") ?? defaultCategoryCatalog[0];

  return (
    <CategoryPage
      categoryId="broaster"
      categoryData={categoryData}
      addons={addons}
      settings={settings}
    />
  );
}
