import Image from "next/image";
import Link from "next/link";
import { ContactSection } from "@/components/layout/contact-section";
import { FrameSequence } from "@/features/landing/components/frame-sequence";
import { withBasePath } from "@/lib/base-path";
import { sequences, type ProductCategory } from "@/lib/catalog/defaults";
import { formatPen } from "@/lib/finance/money";
import type { RestaurantSettings } from "@/types/admin";

type HomePageProps = {
  categories: ProductCategory[];
  settings: RestaurantSettings;
};

const categoryShowcase = [
  {
    id: "broaster",
    number: "01",
    title: "Pollo Broaster",
    href: "/broaster",
    image: "/images/products/broaster/pecho.jpg",
    summary: "Crujiente al instante con papas fritas, arroz, ensalada y cremas.",
  },
  {
    id: "hamburguesas",
    number: "02",
    title: "Hamburguesas",
    href: "/hamburguesas",
    image: "/images/products/hamburguesas/hamburguesa-crispy.jpg",
    summary: "Crispy, carne, pollo deshilachado, milanesa y chorizo al momento.",
  },
  {
    id: "complementos",
    number: "03",
    title: "Complementos",
    href: "/complementos",
    image: "/images/products/complementos/salchipapas.jpg",
    summary: "Salchipapas, porción de papas, hot dog, huevo frito y plancha.",
  },
] as const;

export function HomePage({ categories, settings }: HomePageProps) {
  const featuredItems = categories.flatMap((category) =>
    category.items
      .filter((item) => item.featured)
      .map((item) => ({
        ...item,
        categoryId: category.id,
        categoryLabel: category.label,
      })),
  );

  const displayFeatured =
    featuredItems.length > 0
      ? featuredItems.slice(0, 6)
      : categories.flatMap((cat) =>
          cat.items.slice(0, 2).map((item) => ({
            ...item,
            categoryId: cat.id,
            categoryLabel: cat.label,
          })),
        );

  return (
    <main className="home-page">
      <section className="home-menu" aria-label="Carta AYME">
        <h1 className="sr-only">
          AYME Broaster — Barriga llena, corazón contento
        </h1>
        <FrameSequence
          sectionId="inicio"
          frames={sequences.menu}
          eyebrow="CARTA AYME"
          title="Nuestra carta"
          description="Portada, broaster, hamburguesas y complementos."
          tone="light"
          showCopy={false}
          fit="contain"
          animationViewports={4.5}
          holdViewports={1.5}
        />
      </section>

      <section className="welcome-section" aria-labelledby="welcome-heading">
        <div className="welcome-copy">
          <span className="eyebrow">BIENVENIDOS A AYME</span>
          <h2 id="welcome-heading">
            Barriga llena,
            <br />
            <em>corazón contento.</em>
          </h2>
          <p>
            Pollo broaster recién salido, hamburguesas generosas y complementos
            para compartir. Haz tu pedido en línea para recojo en tienda o
            explora nuestra carta por categoría.
          </p>
          <div className="welcome-actions">
            <Link className="button button-light" href="/pedido">
              Realizar pedido <span aria-hidden="true">↗</span>
            </Link>
            <a className="button button-outline-light" href="#carta-categorias">
              Explorar la carta <span aria-hidden="true">↓</span>
            </a>
          </div>
        </div>
        <div className="welcome-stamp" aria-hidden="true">
          <span>AYME</span>
          <i>★</i>
          <small>
            BROASTER · HAMBURGUESAS
            <br />
            DESDE SIEMPRE
          </small>
        </div>
      </section>

      <section
        className="categories-section"
        id="carta-categorias"
        aria-labelledby="categories-heading"
      >
        <header className="section-heading">
          <div>
            <span className="eyebrow">NUESTRAS ESPECIALIDADES</span>
            <h2 id="categories-heading">
              Descubre la <em>carta.</em>
            </h2>
          </div>
          <span className="section-aside">
            HECHO AL MOMENTO
            <br />
            {settings.hours}
          </span>
        </header>

        <div className="category-grid">
          {categoryShowcase.map((card) => (
            <Link className="category-card" href={card.href} key={card.id}>
              <Image
                src={withBasePath(card.image)}
                alt={card.title}
                fill
                sizes="(max-width: 700px) 100vw, 33vw"
                className="category-image"
              />
              <span className="category-number">/{card.number}</span>
              <div className="category-card-bottom">
                <div>
                  <strong>{card.title}</strong>
                  <small>{card.summary}</small>
                </div>
                <i aria-hidden="true">↗</i>
              </div>
            </Link>
          ))}
        </div>
        <p className="categories-footnote">
          Todas nuestras porciones de broaster incluyen papas fritas, arroz,
          ensalada y cremas AYME.
        </p>
      </section>

      <section
        className="featured-section"
        aria-labelledby="featured-heading"
      >
        <header className="section-heading">
          <div>
            <span className="eyebrow">FAVORITOS DE LA CASA</span>
            <h2 id="featured-heading">
              Productos <em>destacados.</em>
            </h2>
          </div>
          <Link className="button button-dark" href="/pedido">
            Ir al catálogo completo <span aria-hidden="true">↗</span>
          </Link>
        </header>

        <div className="featured-grid">
          {displayFeatured.map((product) => (
            <article className="featured-card" key={product.id}>
              <div className="featured-card-media">
                <Image
                  src={withBasePath(product.image)}
                  alt={product.name}
                  fill
                  sizes="(max-width: 700px) 100vw, (max-width: 1200px) 50vw, 33vw"
                />
                <span className="featured-card-tag">
                  {product.categoryLabel}
                </span>
              </div>
              <div className="featured-card-body">
                <div>
                  <h3>{product.name}</h3>
                  <p>{product.description}</p>
                </div>
                <div className="featured-card-foot">
                  <strong>{formatPen(product.price)}</strong>
                  <Link
                    className="featured-card-link"
                    href={`/pedido?producto=${encodeURIComponent(product.id)}#order-category-${product.categoryId}`}
                  >
                    Pedir ↗
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="closing-line" aria-hidden="true">
        <span>AYME BROASTER · VILLA MARÍA DEL TRIUNFO</span>
        <span>★</span>
        <span>BARRIGA LLENA, CORAZÓN CONTENTO</span>
      </div>

      <ContactSection settings={settings} />
    </main>
  );
}
