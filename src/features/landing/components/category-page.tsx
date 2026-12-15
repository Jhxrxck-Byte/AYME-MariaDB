import Link from "next/link";
import { SiteFooter } from "@/components/layout/site-footer";
import { FrameSequence } from "@/features/landing/components/frame-sequence";
import { MenuList } from "@/features/landing/components/menu-list";
import { defaultCreams, sequences, type ProductCategory } from "@/lib/catalog/defaults";
import type { CatalogAddon, ProductCategoryId, RestaurantSettings } from "@/types/admin";

type CategoryPageProps = {
  categoryId: ProductCategoryId;
  categoryData: ProductCategory;
  addons: CatalogAddon[];
  settings: RestaurantSettings;
};

function CreamsPanel({ creams }: { creams: string[] }) {
  return (
    <div className="creams-note">
      <span className="eyebrow">UN POQUITO DE TODO</span>
      <h3>
        Nuestras <em>cremas</em>
      </h3>
      <div className="cream-list">
        {creams.map((cream, index) => (
          <span key={cream}>
            <i>{String(index + 1).padStart(2, "0")}</i>
            {cream}
          </span>
        ))}
      </div>
    </div>
  );
}

export function CategoryPage({
  categoryId,
  categoryData,
  addons,
  settings,
}: CategoryPageProps) {
  const catalogId = `${categoryId}-carta`;
  const creamNames = addons
    .filter((addon) => addon.type === "cream" && addon.available)
    .map((addon) => addon.name);
  const creams = creamNames.length > 0 ? creamNames : [...defaultCreams];

  return (
    <>
      <main className={`category-page category-page-${categoryId}`}>
        <FrameSequence
          sectionId={categoryId}
          frames={sequences[categoryId]}
          eyebrow={categoryData.eyebrow}
          title={categoryData.title}
          description={categoryData.description}
          animationViewports={2.5}
          holdViewports={0.5}
        />
        <section
          className={`catalog-section ${categoryId === "hamburguesas" ? "catalog-warm" : ""}`}
          id={catalogId}
        >
          <div className="catalog-kicker">
            <span>AYME / {categoryData.label}</span>
            <span>{categoryData.label}</span>
            <span>HECHO AL MOMENTO</span>
          </div>
          <MenuList
            items={categoryData.items}
            categoryId={categoryId}
            category={categoryData.label}
            includes={categoryData.includes}
            whatsappNumber={settings.whatsappNumber}
          />

          {categoryId === "broaster" && (
            <div className="portion-note">
              <span className="portion-mark" aria-hidden="true">
                ★
              </span>
              <div>
                <strong>Todas las porciones salen al instante</strong>
                <div>
                  PAPAS FRITAS · ARROZ · ENSALADA · CREMAS AYME
                </div>
              </div>
              <Link href="/pedido">ORDENAR AHORA ↗</Link>
            </div>
          )}

          {categoryId === "hamburguesas" && (
            <div className="burger-note">
              <div>
                <strong>Acompañamientos incluidos</strong>
                <div>PAPAS FRITAS Y/O AL HILO · ENSALADA · CREMAS</div>
              </div>
              <Link href="/pedido#order-category-hamburguesas">
                ARMAR PEDIDO ↗
              </Link>
            </div>
          )}

          {(categoryId === "broaster" || categoryId === "complementos") && (
            <CreamsPanel creams={creams} />
          )}
        </section>
      </main>
      <SiteFooter settings={settings} />
    </>
  );
}
