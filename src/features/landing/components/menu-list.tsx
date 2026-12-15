import Link from "next/link";
import type { MenuItem } from "@/lib/catalog/defaults";
import { whatsappUrl } from "@/lib/catalog/defaults";
import type { ProductCategoryId } from "@/types/admin";

type MenuListProps = {
  items: MenuItem[];
  categoryId: ProductCategoryId;
  category: string;
  includes?: string;
  whatsappNumber?: string;
};

export function MenuList({
  items,
  categoryId,
  category,
  includes,
  whatsappNumber,
}: MenuListProps) {
  return (
    <div className="catalog-layout">
      <div className="catalog-intro">
        <span className="eyebrow">LA CARTA</span>
        <h2>
          Elige tu
          <br />
          <em>favorito.</em>
        </h2>
        {includes && <p className="catalog-includes">{includes}</p>}
        <div className="catalog-cta-group">
          <Link
            className="button button-dark"
            href={`/pedido#order-category-${categoryId}`}
          >
            Realizar pedido en línea <span aria-hidden="true">↗</span>
          </Link>
          <a
            className="button button-outline-dark"
            href={whatsappUrl(
              `¡Hola AYME! Quisiera pedir de la carta ${category}.`,
              whatsappNumber,
            )}
            target="_blank"
            rel="noreferrer"
          >
            Consultar por WhatsApp <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
      <div className="menu-list" aria-label={`Carta de ${category}`}>
        {items.map((item, index) => (
          <Link
            className="menu-item"
            key={item.id}
            href={`/pedido?producto=${encodeURIComponent(item.id)}#order-category-${categoryId}`}
          >
            <span className="menu-index">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="menu-name">{item.name}</span>
            <span className="menu-price">
              <small>S/</small> {item.price.toFixed(2)}
            </span>
            <span className="menu-order" aria-label={`Pedir ${item.name}`}>
              ↗
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
