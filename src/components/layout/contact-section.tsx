import Image from "next/image";
import Link from "next/link";
import { withBasePath } from "@/lib/base-path";
import {
  BUSINESS_ADDRESS,
  BUSINESS_HOURS,
  MAPS_URL,
  navSections,
  WHATSAPP_DISPLAY,
  WHATSAPP_NUMBER,
  whatsappUrl,
} from "@/lib/catalog/defaults";
import type { RestaurantSettings } from "@/types/admin";

export function ContactSection({ settings }: { settings?: RestaurantSettings }) {
  const phone = settings?.phone || WHATSAPP_DISPLAY;
  const whatsappNumber = settings?.whatsappNumber || WHATSAPP_NUMBER;
  const hours = settings?.hours || BUSINESS_HOURS;
  const address = settings?.address || BUSINESS_ADDRESS;
  const mapsUrl = settings?.mapsUrl || MAPS_URL;

  return (
    <section className="contact-section" aria-labelledby="contact-title">
      <div className="contact-layout">
        <div className="contact-information">
          <div className="contact-identity">
            <span className="contact-logo">
              <Image
                src={withBasePath("/images/logo/ayme-logo.png")}
                alt="AYME Broaster"
                fill
                sizes="160px"
              />
            </span>
            <span>
              BARRIGA LLENA,
              <br />
              CORAZÓN CONTENTO
            </span>
          </div>
          <span className="eyebrow contact-eyebrow">EL SABOR DE LA NOCHE</span>
          <h2 id="contact-title">
            La noche sabe mejor <em>cuando nos visitas</em>
          </h2>
          <p className="contact-description">
            Ven a disfrutar de nuestros sabores o registra tu pedido para recojo
            en tienda.
          </p>

          <div className="contact-details">
            <article className="contact-detail">
              <span className="contact-detail-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" focusable="false">
                  <circle cx="12" cy="12" r="8.5" />
                  <path d="M12 7v5l3.3 2" />
                </svg>
              </span>
              <div className="contact-detail-copy">
                <span className="contact-label">HORARIO DE ATENCIÓN</span>
                <strong>{hours}</strong>
                <span>Recojo en tienda y atención en local</span>
              </div>
            </article>
            <article className="contact-detail">
              <span className="contact-detail-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" focusable="false">
                  <path d="M7.2 3.8h2.4l1.2 4-1.7 1.6a14 14 0 0 0 5.5 5.5l1.6-1.7 4 1.2v2.4a2 2 0 0 1-2.1 2A15.7 15.7 0 0 1 5.2 5.9a2 2 0 0 1 2-2.1Z" />
                </svg>
              </span>
              <div className="contact-detail-copy">
                <span className="contact-label">PEDIDOS POR WHATSAPP</span>
                <strong className="contact-phone">{phone}</strong>
                <span>Atención directa al cliente</span>
              </div>
            </article>
          </div>

          <div className="contact-actions-row">
            <Link className="contact-order-cta" href="/pedido">
              <span>Realizar pedido en línea</span>
              <span aria-hidden="true">↗</span>
            </Link>
            <a
              className="whatsapp-button"
              href={whatsappUrl(undefined, whatsappNumber)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Pedir por WhatsApp al ${phone}`}
            >
              <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
                <path
                  fill="currentColor"
                  d="M16.02 3a12.8 12.8 0 0 0-10.9 19.5L3.4 29l6.7-1.7A12.8 12.8 0 1 0 16.02 3Zm0 23.3c-1.9 0-3.8-.5-5.4-1.5l-.4-.2-4 .99 1.06-3.9-.26-.41a10.5 10.5 0 1 1 9 5.03Zm5.77-7.86c-.32-.16-1.9-.94-2.2-1.04-.3-.11-.51-.16-.73.16-.21.32-.84 1.04-1.03 1.25-.19.22-.38.24-.7.08-.33-.16-1.38-.51-2.63-1.63-.97-.87-1.63-1.95-1.82-2.28-.19-.32-.02-.5.14-.66.14-.14.32-.38.49-.57.16-.19.21-.32.32-.54.1-.21.05-.4-.03-.56-.08-.16-.73-1.75-1-2.39-.27-.63-.54-.54-.73-.55h-.62c-.22 0-.57.08-.87.4-.3.33-1.14 1.11-1.14 2.7s1.17 3.13 1.33 3.35c.16.22 2.29 3.5 5.55 4.9.77.33 1.37.53 1.84.68.77.24 1.47.2 2.03.12.62-.1 1.9-.78 2.17-1.54.27-.75.27-1.4.19-1.54-.08-.13-.3-.22-.62-.38Z"
                />
              </svg>
              <span>Pedir por WhatsApp</span>
              <i aria-hidden="true">↗</i>
            </a>
          </div>
        </div>

        <div className="contact-map-column">
          <span className="contact-label map-overline">
            VISÍTANOS EN VILLA MARÍA DEL TRIUNFO
          </span>
          <div className="map-card">
            <Image
              src={withBasePath("/images/backgrounds/ayme-location-map.png")}
              alt="Mapa ilustrativo de AYME Broaster junto al Parque de los Fundadores, con las avenidas Bolívar, Gálvez, Miguel Grau y San Martín."
              fill
              sizes="(max-width: 700px) calc(100vw - 44px), (max-width: 960px) 88vw, 48vw"
              className="map-image"
            />
          </div>
          <div className="map-address">
            <div className="map-address-heading">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z" />
                <circle cx="12" cy="10" r="2.2" />
              </svg>
              <span className="contact-label">NUESTRA UBICACIÓN</span>
            </div>
            <p>{address}</p>
            <a
              className="map-link"
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M3.5 11.5 20 4l-7.5 16.5-2.1-6.9-6.9-2.1Z" />
                <path d="m10.4 13.6 4.5-4.5" />
              </svg>
              <span>CÓMO LLEGAR</span>
              <i aria-hidden="true">↗</i>
            </a>
          </div>
        </div>
      </div>

      <div className="contact-bottom">
        <span>© {new Date().getFullYear()} AYME BROASTER</span>
        <nav aria-label="Navegación del pie de página">
          {navSections.map(({ href, label }) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
          <Link href="/pedido">PEDIDO</Link>
        </nav>
        <span>HECHO CON ANTOJO</span>
      </div>
    </section>
  );
}
