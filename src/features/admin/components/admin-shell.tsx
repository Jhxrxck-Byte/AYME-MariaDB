"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { withBasePath } from "@/lib/base-path";
import { useAdmin } from "@/features/admin/admin-context";
import { Icon, roleText } from "@/features/admin/components/admin-ui";
import type { AdminModuleId, AdminRole } from "@/types/admin";

const navItems: {
  id: AdminModuleId;
  label: string;
  path: string;
  icon: string;
  roles: AdminRole[];
}[] = [
  { id: "dashboard", label: "Resumen", path: "/admin", icon: "grid", roles: ["administrator"] },
  { id: "orders", label: "Pedidos", path: "/admin/pedidos", icon: "orders", roles: ["administrator", "attendant"] },
  { id: "kitchen", label: "Cocina", path: "/admin/cocina", icon: "kitchen", roles: ["administrator", "kitchen"] },
  { id: "cash", label: "Atención / Caja", path: "/admin/caja", icon: "cash", roles: ["administrator", "attendant"] },
  { id: "sales", label: "Ventas", path: "/admin/ventas", icon: "chart", roles: ["administrator", "attendant"] },
  { id: "products", label: "Productos", path: "/admin/productos", icon: "box", roles: ["administrator", "attendant"] },
  { id: "inventory", label: "Inventario", path: "/admin/inventario", icon: "inventory", roles: ["administrator"] },
  { id: "reports", label: "Reportes", path: "/admin/reportes", icon: "report", roles: ["administrator"] },
  { id: "users", label: "Usuarios", path: "/admin/usuarios", icon: "users", roles: ["administrator"] },
  { id: "settings", label: "Configuración", path: "/admin/configuracion", icon: "settings", roles: ["administrator"] },
];

const sectionNames: Record<string, string> = Object.fromEntries(
  navItems.map((item) => [item.path, item.label]),
);

const routeForRole: Record<AdminRole, string> = {
  administrator: "/admin",
  attendant: "/admin/caja",
  kitchen: "/admin/cocina",
};

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data, role, currentUser, notice } = useAdmin();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const visibleItems = navItems.filter((item) => item.roles.includes(role));
  const pageName = sectionNames[pathname] ?? "Panel";
  const pendingOrdersCount = data.orders.filter((order) =>
    ["pending", "confirmed"].includes(order.status),
  ).length;

  const logout = async () => {
    await fetch(withBasePath("/api/auth/logout"), { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  };

  return (
    <div className="adm-shell">
      {mobileOpen ? (
        <button
          className="adm-mobile-scrim"
          aria-label="Cerrar navegación"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={`adm-sidebar ${mobileOpen ? "adm-sidebar-open" : ""}`}
      >
        <div className="adm-brand">
          <Link
            href={routeForRole[role]}
            className="adm-brand-link"
            onClick={() => setMobileOpen(false)}
          >
            <span className="adm-logo-wrap">
              <Image
                src={withBasePath("/images/logo/ayme-logo.png")}
                alt="AYME"
                width={64}
                height={64}
                priority
              />
            </span>
            <span>
              <strong>AYME</strong>
              <small>OPERACIONES</small>
            </span>
          </Link>
          <button
            className="adm-sidebar-close"
            aria-label="Cerrar menú"
            onClick={() => setMobileOpen(false)}
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="adm-nav-caption">ESPACIO DE TRABAJO</div>
        <nav className="adm-nav" aria-label="Navegación administrativa">
          {visibleItems.map((item) => (
            <Link
              key={item.id}
              href={item.path}
              onClick={() => setMobileOpen(false)}
              className={`adm-nav-link ${pathname === item.path ? "is-active" : ""}`}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
              {item.id === "orders" && pendingOrdersCount > 0 ? (
                <i>{pendingOrdersCount}</i>
              ) : null}
            </Link>
          ))}
        </nav>

        <div className="adm-sidebar-spacer" />

        <div className="adm-sidebar-note">
          <Icon name="spark" size={16} />
          <span>
            <strong>
              {role === "kitchen"
                ? "Vista de cocina"
                : role === "attendant"
                  ? "Atención y caja"
                  : "Persistencia MariaDB"}
            </strong>
            <small>
              {role === "kitchen"
                ? "Comandera exclusiva sin montos ni cobros."
                : role === "attendant"
                  ? "Pedidos, caja, cobros y consulta de productos."
                  : "Operación sincronizada en tiempo real con MariaDB."}
            </small>
          </span>
        </div>

        <div className="adm-profile">
          <span className="adm-avatar">
            {currentUser.name
              .split(" ")
              .map((part) => part[0])
              .slice(0, 2)
              .join("")
              .toUpperCase()}
          </span>
          <span className="adm-profile-copy">
            <strong>{currentUser.name}</strong>
            <small>{roleText[role]}</small>
          </span>
          <button title="Cerrar sesión" onClick={() => void logout()}>
            <Icon name="logout" size={17} />
          </button>
        </div>
      </aside>

      <div className="adm-main-wrap">
        <header className="adm-topbar">
          <div className="adm-topbar-left">
            <button
              className="adm-menu-button"
              aria-label="Abrir menú"
              onClick={() => setMobileOpen(true)}
            >
              <Icon name="menu" />
            </button>
            <div className="adm-breadcrumb">
              <span>AYME</span>
              <b>/</b>
              <strong>{pageName}</strong>
            </div>
          </div>

          <div className="adm-topbar-right">
            <span className="adm-live-date">
              <Icon name="calendar" size={16} />
              {new Intl.DateTimeFormat("es-PE", {
                timeZone: "America/Lima",
                weekday: "short",
                day: "numeric",
                month: "long",
              }).format(new Date())}
            </span>

            {role === "administrator" ? (
              <div className="adm-notification-wrap">
                <button
                  className="adm-icon-button adm-notify-button"
                  aria-label="Actividad reciente"
                  aria-expanded={notificationsOpen}
                  onClick={() => setNotificationsOpen(!notificationsOpen)}
                >
                  <Icon name="bell" />
                  <i />
                </button>
                {notificationsOpen ? (
                  <div className="adm-notifications">
                    <strong>Historial de operaciones</strong>
                    {data.activity.length ? (
                      data.activity.slice(0, 4).map((entry) => (
                        <div key={entry.id}>
                          <b>{entry.title}</b>
                          <small>{entry.detail}</small>
                        </div>
                      ))
                    ) : (
                      <small>Sin operaciones recientes.</small>
                    )}
                    <button
                      onClick={() => {
                        setNotificationsOpen(false);
                        router.push("/admin");
                      }}
                    >
                      Ver resumen <Icon name="arrow" size={14} />
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}

            <span className="adm-role-label">{roleText[role]}</span>
          </div>
        </header>

        <main className="adm-content">{children}</main>

        <footer className="adm-footer">
          <span>
            AYME BROASTER <i>·</i> OPERACIÓN
          </span>
          <span>
            <b /> Conectado a MariaDB · America/Lima
          </span>
        </footer>

        {notice ? (
          <div className="adm-toast" role="status" aria-live="polite">
            {notice}
          </div>
        ) : null}
      </div>
    </div>
  );
}
