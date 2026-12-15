import type { ProductCategory } from "@/lib/catalog/defaults";
import { formatPrice } from "@/features/order/lib/order-message";
import type { AddonQuantities, CartQuantities } from "@/features/order/types";
import { ProductCard } from "@/features/order/components/product-card";
import { QuantityStepper } from "@/features/order/components/quantity-stepper";
import type { CatalogAddon, ProductCategoryId } from "@/types/admin";

type ProductCatalogProps = {
  quantities: CartQuantities;
  addonQuantities: AddonQuantities;
  activeCategory: ProductCategoryId;
  onActiveCategoryChange: (category: ProductCategoryId) => void;
  onQuantityChange: (productId: string, quantity: number) => void;
  onAddonQuantityChange: (addonId: string, quantity: number) => void;
  categories: ProductCategory[];
  addons: CatalogAddon[];
};

function CategoryIcon({ category }: { category: ProductCategoryId }) {
  if (category === "broaster") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M7.2 20.5c-2-2-1.8-4.7.2-6.7l7-7c2-2 4.7-2.2 6.7-.2l-14 14Z" />
        <path d="m15.5 6.1 2.4 2.4M13.2 8.4l2.4 2.4M10.9 10.7l2.4 2.4M7.2 20.5l-3.7-.1.1-3.7" />
      </svg>
    );
  }
  if (category === "hamburguesas") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M4 10a8 8 0 0 1 16 0H4ZM3 13h18M4 16h16M5 19h14" />
        <path d="M8 6h.01M12 5h.01M16 6h.01" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M5 8h14l-1 12H6L5 8Z" />
      <path d="M5 8 3 5m6 3L8 4m7 4 1-4m3 4 2-3M9 11v6m3-6v6m3-6v6" />
    </svg>
  );
}

function formatExtraLabel(name: string) {
  const cleaned = name.replace(/^Adicional de\s+/i, "").trim();
  if (!cleaned) return name;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function ProductCatalog({
  quantities,
  addonQuantities,
  activeCategory,
  onActiveCategoryChange,
  onQuantityChange,
  onAddonQuantityChange,
  categories,
  addons,
}: ProductCatalogProps) {
  const creams = addons.filter((addon) => addon.type === "cream" && addon.available);
  const extras = addons.filter((addon) => addon.type === "extra" && addon.available);

  return (
    <div className="order-catalog">
      <nav className="order-category-nav" aria-label="Categorías del catálogo">
        {categories.map((category) => (
          <a
            key={category.id}
            href={`#order-category-${category.id}`}
            className={activeCategory === category.id ? "is-active" : ""}
            aria-current={activeCategory === category.id ? "location" : undefined}
            onClick={() => onActiveCategoryChange(category.id)}
          >
            <CategoryIcon category={category.id} />
            <span>{category.label}</span>
          </a>
        ))}
      </nav>

      {categories.map((category) => (
        <section
          className="order-category"
          id={`order-category-${category.id}`}
          key={category.id}
          aria-labelledby={`order-category-title-${category.id}`}
        >
          <header className="order-category-heading">
            <span>{category.label}</span>
            <h2 id={`order-category-title-${category.id}`}>{category.title}</h2>
            {category.includes && <p>{category.includes}</p>}
          </header>
          <div className="order-product-list">
            {category.items.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                quantity={quantities[product.id] ?? 0}
                onQuantityChange={(quantity) =>
                  onQuantityChange(product.id, quantity)
                }
              />
            ))}
          </div>
        </section>
      ))}

      {creams.length > 0 && (
        <section className="order-creams" aria-labelledby="order-creams-title">
          <header className="order-addon-section-heading">
            <span>PARA ACOMPAÑAR</span>
            <h2 id="order-creams-title">Cremas</h2>
            <p>
              Elige las cremas que prefieras incluir en tu pedido (sin costo
              adicional).
            </p>
          </header>
          <div className="order-addons-grid">
            {creams.map((cream) => {
              const selected = (addonQuantities[cream.id] ?? 0) > 0;
              return (
                <button
                  type="button"
                  key={cream.id}
                  className={`order-addon-chip${selected ? " is-selected" : ""}`}
                  aria-pressed={selected}
                  onClick={() =>
                    onAddonQuantityChange(cream.id, selected ? 0 : 1)
                  }
                >
                  <span>{cream.name}</span>
                  <small>{selected ? "✓ Incluida" : "Incluir"}</small>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {extras.length > 0 && (
        <section className="order-extras" aria-labelledby="order-extras-title">
          <header className="order-addon-section-heading">
            <span>EXTRAS PARA TU PEDIDO</span>
            <h2 id="order-extras-title">Adicionales</h2>
            <p>
              Agrega porciones adicionales para complementar tu pedido.
            </p>
          </header>
          <div className="order-extras-list">
            {extras.map((extra) => (
              <div className="order-extra-row" key={extra.id}>
                <div className="order-extra-info">
                  <h3>{formatExtraLabel(extra.name)}</h3>
                  <strong>+{formatPrice(extra.price)}</strong>
                </div>
                <QuantityStepper
                  label={formatExtraLabel(extra.name)}
                  quantity={addonQuantities[extra.id] ?? 0}
                  max={50}
                  compact
                  onChange={(quantity) =>
                    onAddonQuantityChange(extra.id, quantity)
                  }
                />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
