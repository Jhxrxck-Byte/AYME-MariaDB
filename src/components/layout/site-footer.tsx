import Image from "next/image";
import Link from "next/link";
import { withBasePath } from "@/lib/base-path";
import {
  BUSINESS_HOURS,
  MAPS_URL,
  navSections,
  WHATSAPP_DISPLAY,
  WHATSAPP_NUMBER,
  whatsappUrl,
} from "@/lib/catalog/defaults";
import type { RestaurantSettings } from "@/types/admin";

export function SiteFooter({ settings }: { settings?: RestaurantSettings }) {
  const phone = settings?.phone || WHATSAPP_DISPLAY;
  const whatsappNumber = settings?.whatsappNumber || WHATSAPP_NUMBER;
  const hours = settings?.hours || BUSINESS_HOURS;
  const mapsUrl = settings?.mapsUrl || MAPS_URL;

  return (
    <footer className="site-footer">
      <div className="footer-top">
        <div className="footer-brand">
          <span className="footer-logo">
            <Image
              src={withBasePath("/images/logo/ayme-logo.png")}
              alt="AYME Broaster"
              fill
              sizes="170px"
            />
          </span>
          <p>
            Barriga llena,
            <br />
            corazón contento.
          </p>
        </div>
        <div className="footer-details">
          <div>
            <span className="footer-label">HORARIO</span>
            <p>{hours}</p>
          </div>
          <div>
            <span className="footer-label">PEDIDOS</span>
            <p>
              <a
                href={whatsappUrl(undefined, whatsappNumber)}
                target="_blank"
                rel="noreferrer"
              >
                {phone}
              </a>
            </p>
            <a
              className="footer-link"
              href={whatsappUrl(undefined, whatsappNumber)}
              target="_blank"
              rel="noreferrer"
            >
              Escríbenos por WhatsApp ↗
            </a>
          </div>
          <div>
            <span className="footer-label">ENCUÉNTRANOS</span>
            <p>Ven por algo rico.</p>
            <a
              className="footer-link"
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
            >
              Abrir ubicación en Maps ↗
            </a>
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} AYME BROASTER</span>
        <nav aria-label="Navegación del pie de página">
          {navSections.map(({ href, label }) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
          <Link href="/pedido">PEDIDO EN LÍNEA</Link>
        </nav>
        <span>HECHO CON ANTOJO</span>
      </div>
    </footer>
  );
}
