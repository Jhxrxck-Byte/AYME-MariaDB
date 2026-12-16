"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { withBasePath } from "@/lib/base-path";
import { navSections } from "@/lib/catalog/defaults";

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link
          className="brand-mark"
          href="/"
          aria-label="AYME Broaster, inicio"
          onClick={() => setMenuOpen(false)}
        >
          <span className="brand-logo">
            <Image
              src={withBasePath("/images/logo/ayme-logo.png")}
              alt="AYME Broaster"
              fill
              priority
              sizes="150px"
            />
          </span>
          <span className="brand-caption">BROASTER · DESDE SIEMPRE</span>
        </Link>

        <button
          className={`mobile-menu-button${menuOpen ? " is-open" : ""}`}
          type="button"
          aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
        </button>

        <nav
          id="primary-navigation"
          className={`primary-nav${menuOpen ? " is-open" : ""}`}
          aria-label="Navegación principal"
        >
          {navSections.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={pathname === href ? "is-active" : ""}
              aria-current={pathname === href ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
            >
              {label}
            </Link>
          ))}
          <Link
            className={`nav-order${pathname === "/pedido" ? " is-active" : ""}`}
            href="/pedido"
            aria-current={pathname === "/pedido" ? "page" : undefined}
            onClick={() => setMenuOpen(false)}
          >
            REALIZAR PEDIDO <span aria-hidden="true">↗</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
