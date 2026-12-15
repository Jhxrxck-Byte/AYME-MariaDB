"use client";

import { useEffect, useState, type ReactNode } from "react";
import type {
  AdminRole,
  FulfillmentMode,
  OrderChannel,
  OrderStatus,
  PaymentMethod,
} from "@/types/admin";

export const money = (amount: number) =>
  new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    maximumFractionDigits: 2,
  }).format(amount);

export const formatDate = (value: string, withTime = true) =>
  new Intl.DateTimeFormat(
    "es-PE",
    withTime
      ? {
          timeZone: "America/Lima",
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        }
      : {
          timeZone: "America/Lima",
          day: "2-digit",
          month: "short",
          year: "numeric",
        },
  ).format(new Date(value));

export const limaDateKey = (value: Date | string = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const part = (type: string) =>
    parts.find((entry) => entry.type === type)?.value ?? "00";
  return `${part("year")}-${part("month")}-${part("day")}`;
};

export const shiftLimaDate = (value: string, days: number) => {
  const date = new Date(`${value}T12:00:00-05:00`);
  date.setDate(date.getDate() + days);
  return limaDateKey(date);
};

export function useLimaClock() {
  const [timestamp, setTimestamp] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setTimestamp(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return { now: timestamp, todayKey: limaDateKey(new Date(timestamp)) };
}

export const elapsed = (value: string) => {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 60000),
  );
  return minutes < 60
    ? `${minutes} min`
    : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
};

export const statusText: Record<OrderStatus, string> = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  preparing: "En preparación",
  ready: "Listo",
  delivered: "Entregado",
  cancelled: "Cancelado",
};

export const methodText: Record<PaymentMethod, string> = {
  cash: "Efectivo",
  yape: "Yape",
  plin: "Plin",
  transfer: "Transferencia",
  other: "Otro",
};

export const channelText: Record<OrderChannel, string> = {
  presencial: "Presencial",
  whatsapp: "WhatsApp",
  telefono: "Teléfono",
  web: "Web",
};

export const fulfillmentText: Record<FulfillmentMode, string> = {
  at_restaurant: "En local",
  pickup: "Recojo en tienda",
};

export const roleText: Record<AdminRole, string> = {
  administrator: "Administrador",
  attendant: "Atención / Caja",
  kitchen: "Cocina",
};

export function Icon({ name, size = 19 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
    orders: (
      <>
        <path d="M8 5h11M8 12h11M8 19h11" />
        <path d="M3.5 5h.01M3.5 12h.01M3.5 19h.01" strokeWidth="3" />
      </>
    ),
    kitchen: (
      <>
        <path d="M7 11h10v10H7zM5 11h14M9 3v4m6-4v4M12 11v10" />
        <path d="M5 7h14v4H5z" />
      </>
    ),
    cash: (
      <>
        <rect x="3" y="6" width="18" height="14" rx="2" />
        <path d="M3 10h18M7 16h3m4 0h3M7 3h10" />
      </>
    ),
    chart: (
      <>
        <path d="M4 19V5m0 14h17" />
        <path d="m7 15 4-4 3 2 6-7" />
        <path d="M17 6h3v3" />
      </>
    ),
    box: (
      <>
        <path d="m12 3 9 5-9 5-9-5 9-5Z" />
        <path d="m3 8 9 5 9-5M3 8v9l9 5 9-5V8M12 13v9" />
      </>
    ),
    inventory: (
      <>
        <path d="M4 7h16v14H4zM3 3h18v4H3z" />
        <path d="M9 11h6" />
      </>
    ),
    report: (
      <>
        <path d="M5 3h10l4 4v14H5z" />
        <path d="M14 3v5h5M8 12h8M8 16h8" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="10" cy="7" r="4" />
        <path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path
          d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a8 8 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 1.9Z"
          transform="translate(-1 -1) scale(.92)"
        />
      </>
    ),
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 5 5" />
      </>
    ),
    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </>
    ),
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    plus: <path d="M12 5v14M5 12h14" />,
    arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
    chevron: <path d="m7 10 5 5 5-5" />,
    check: <path d="m5 12 4 4L19 6" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    eye: (
      <>
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    download: (
      <>
        <path d="M12 3v12m-5-5 5 5 5-5" />
        <path d="M5 17v4h14v-4" />
      </>
    ),
    logout: (
      <>
        <path d="M10 17l5-5-5-5M15 12H3" />
        <path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
      </>
    ),
    filter: <path d="M4 6h16M7 12h10m-7 6h4" />,
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    edit: <path d="m14 5 5 5M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z" />,
    wallet: (
      <>
        <rect x="3" y="5" width="18" height="15" rx="2" />
        <path d="M3 9h18m-5 5h2" />
      </>
    ),
    spark: (
      <>
        <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
        <path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" />
      </>
    ),
    expand: (
      <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
    ),
    compress: (
      <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] ?? paths.spark}
    </svg>
  );
}

export function FullscreenButton() {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const syncState = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      document.body.classList.toggle("adm-workstation-fullscreen", active);
    };

    document.addEventListener("fullscreenchange", syncState);
    return () => {
      document.removeEventListener("fullscreenchange", syncState);
      document.body.classList.remove("adm-workstation-fullscreen");
    };
  }, []);

  const toggleFullscreen = async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      return;
    }

    if (document.documentElement.requestFullscreen) {
      try {
        await document.documentElement.requestFullscreen();
        return;
      } catch {
        // Fallback when browser denies native fullscreen
      }
    }

    const next = !isFullscreen;
    setIsFullscreen(next);
    document.body.classList.toggle("adm-workstation-fullscreen", next);
  };

  return (
    <button
      type="button"
      className={`adm-button ${isFullscreen ? "adm-button-gold" : "adm-button-secondary"} adm-fullscreen-btn`}
      onClick={() => void toggleFullscreen()}
    >
      <Icon name={isFullscreen ? "compress" : "expand"} size={15} />
      <span>
        {isFullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
      </span>
    </button>
  );
}

export function PageTitle({
  eyebrow = "OPERACIÓN AYME",
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="adm-page-heading">
      <div>
        <span className="adm-eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action ? <div className="adm-heading-action">{action}</div> : null}
    </div>
  );
}

export function Card({
  children,
  className = "",
  title,
  action,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
  action?: ReactNode;
}) {
  return (
    <section className={`adm-card ${className}`}>
      {title || action ? (
        <div className="adm-card-head">
          {title ? <h2>{title}</h2> : <span />}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function StatCard({
  label,
  value,
  note,
  icon,
  tone = "wine",
}: {
  label: string;
  value: string;
  note: string;
  icon: string;
  tone?: string;
}) {
  return (
    <article className="adm-stat">
      <span className={`adm-stat-icon adm-tone-${tone}`}>
        <Icon name={icon} />
      </span>
      <span className="adm-stat-label">{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}

export function Badge({
  children,
  tone = "muted",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={`adm-badge adm-badge-${tone}`}>{children}</span>;
}

export function OrderBadge({ status }: { status: OrderStatus }) {
  const tones: Record<OrderStatus, string> = {
    pending: "gold",
    confirmed: "blue",
    preparing: "wine",
    ready: "green",
    delivered: "muted",
    cancelled: "red",
  };
  return <Badge tone={tones[status]}>{statusText[status]}</Badge>;
}

export function PaymentBadge({ paid }: { paid: boolean }) {
  return (
    <Badge tone={paid ? "green" : "gold"}>
      {paid ? "Pagado" : "Por cobrar"}
    </Badge>
  );
}

export function Empty({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="adm-empty">
      <span>
        <Icon name="search" size={23} />
      </span>
      <strong>{title}</strong>
      <p>{detail}</p>
    </div>
  );
}

export function Modal({
  title,
  subtitle,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.classList.add("adm-modal-open");
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.classList.remove("adm-modal-open");
    };
  }, [onClose]);

  return (
    <div
      className="adm-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className={`adm-modal ${wide ? "adm-modal-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="adm-modal-head">
          <div>
            <span className="adm-eyebrow">AYME · OPERACIÓN</span>
            <h2>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <button
            className="adm-icon-button"
            aria-label="Cerrar"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

export function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`adm-field ${className}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export function exportCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((value) => `"${String(value).replaceAll('"', '""')}"`)
        .join(","),
    )
    .join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
