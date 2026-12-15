import { HomePage } from "@/features/landing/components/home-page";
import { getMarketingCatalog } from "@/lib/catalog/repository";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { categories, settings } = await getMarketingCatalog();
  return <HomePage categories={categories} settings={settings} />;
}
