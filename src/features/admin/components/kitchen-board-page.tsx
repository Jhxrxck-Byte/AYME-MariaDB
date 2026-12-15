"use client";

import { useEffect, useState } from "react";
import { useAdmin } from "@/features/admin/admin-context";
import {
  Badge,
  FullscreenButton,
  Icon,
  channelText,
  elapsed,
  formatDate,
  fulfillmentText,
} from "@/features/admin/components/admin-ui";
import type { KitchenTicket, OrderStatus } from "@/types/admin";

const columns: {
  key: KitchenTicket["status"][];
  title: string;
  color: string;
  next?: KitchenTicket["status"];
  button?: string;
}[] = [
  {
    key: ["pending", "confirmed"],
    title: "Pendientes",
    color: "gold",
    next: "preparing",
    button: "Empezar preparación",
  },
  {
    key: ["preparing"],
    title: "En preparación",
    color: "wine",
    next: "ready",
    button: "Marcar como listo",
  },
  {
    key: ["ready"],
    title: "Listos",
    color: "green",
  },
];

export function KitchenBoardPage() {
  const { data, role, updateOrderStatus } = useAdmin();
  const [, refreshElapsed] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const canDeliverFromKitchen =
    role === "administrator" || role === "attendant";

  useEffect(() => {
    const timer = window.setInterval(
      () => refreshElapsed((tick) => tick + 1),
      30_000,
    );
    return () => window.clearInterval(timer);
  }, []);

  const tickets = data.kitchenOrders;

  const advanceTicket = async (
    ticketId: string,
    nextStatus: OrderStatus,
  ) => {
    setBusyId(ticketId);
    await updateOrderStatus(ticketId, nextStatus);
    setBusyId(null);
  };

  return (
    <div className="adm-workstation adm-kitchen-workstation">
      <header className="adm-workstation-bar">
        <div className="adm-workstation-title">
          <span className="adm-eyebrow">ESTACIÓN OPERATIVA · COCINA (FIFO)</span>
          <h1>Comandera de cocina</h1>
        </div>
        <div className="adm-workstation-actions">
          <span className="adm-kitchen-pill">
            <strong>{tickets.length}</strong> activos
          </span>
          <Badge tone="green">
            <span className="adm-live-dot" /> Sincronización cada 5s
          </Badge>
          <FullscreenButton />
        </div>
      </header>

      <div className="adm-kitchen-board">
        {columns.map((column) => {
          const inColumn = tickets.filter((ticket) =>
            column.key.includes(ticket.status),
          );
          const isPreparingCol = column.color === "wine";
          const isReadyCol = column.color === "green";
          return (
            <section className="adm-kitchen-column" key={column.title}>
              <header>
                <span className={`adm-column-marker marker-${column.color}`} />
                <h2>{column.title}</h2>
                <b>{inColumn.length}</b>
              </header>

              <div className="adm-ticket-list">
                {inColumn.map((ticket) => (
                  <article
                    className={`adm-ticket ticket-${column.color}`}
                    key={ticket.id}
                  >
                    <div className="adm-ticket-head">
                      <strong>{ticket.number}</strong>
                      <Badge tone={column.color}>
                        {isPreparingCol
                          ? `Prep. ${elapsed(ticket.updatedAt)}`
                          : elapsed(ticket.createdAt)}
                      </Badge>
                    </div>

                    {ticket.customerName ? (
                      <p className="adm-ticket-customer">
                        {ticket.customerName}
                      </p>
                    ) : null}

                    <div className="adm-ticket-meta">
                      <span>
                        <Icon name="clock" size={14} />
                        {isPreparingCol
                          ? `Inicio: ${formatDate(ticket.updatedAt)}`
                          : isReadyCol
                            ? `Listo: ${formatDate(ticket.updatedAt)}`
                            : formatDate(ticket.createdAt)}
                      </span>
                      <span>
                        {channelText[ticket.channel]} ·{" "}
                        {fulfillmentText[ticket.fulfillmentMode]}
                      </span>
                    </div>

                    <div className="adm-ticket-items">
                      {ticket.items.map((item, index) => (
                        <div key={`${ticket.id}-item-${index}`}>
                          <b>{item.quantity}×</b>
                          <span>{item.name}</span>
                        </div>
                      ))}
                    </div>

                    {(() => {
                      const extras = ticket.addons.filter(
                        (addon) => addon.type === "extra",
                      );
                      const creams = ticket.addons.filter(
                        (addon) => addon.type === "cream",
                      );
                      return (
                        <>
                          {extras.length > 0 ? (
                            <div
                              className="adm-ticket-addon-group"
                              aria-label="Complementos"
                            >
                              <span className="adm-ticket-group-label">
                                Complementos
                              </span>
                              <div className="adm-ticket-addons">
                                {extras.map((addon, index) => (
                                  <span key={`${ticket.id}-extra-${index}`}>
                                    {addon.quantity > 1
                                      ? `${addon.quantity}× `
                                      : ""}
                                    {addon.name}
                                  </span>
                                ))}
                              </div>
                            </div>
                          ) : null}
                          {creams.length > 0 ? (
                            <div
                              className="adm-ticket-addon-group"
                              aria-label="Cremas"
                            >
                              <span className="adm-ticket-group-label">
                                Cremas
                              </span>
                              <div className="adm-ticket-addons adm-ticket-creams">
                                {creams.map((cream, index) => (
                                  <span key={`${ticket.id}-cream-${index}`}>
                                    {cream.quantity > 1
                                      ? `${cream.quantity}× `
                                      : ""}
                                    {cream.name}
                                  </span>
                                ))}
                              </div>
                            </div>
                          ) : null}
                        </>
                      );
                    })()}

                    {ticket.observations ? (
                      <p className="adm-ticket-note">
                        <strong>Nota:</strong> {ticket.observations}
                      </p>
                    ) : null}

                    {column.next ? (
                      <button
                        type="button"
                        className="adm-button adm-button-kitchen"
                        disabled={busyId === ticket.id}
                        onClick={() => {
                          void advanceTicket(ticket.id, column.next!);
                        }}
                      >
                        {busyId === ticket.id
                          ? "Actualizando…"
                          : column.button}
                        <Icon name="arrow" size={16} />
                      </button>
                    ) : canDeliverFromKitchen ? (
                      <button
                        type="button"
                        className="adm-button adm-button-gold adm-button-kitchen-deliver"
                        disabled={busyId === ticket.id}
                        onClick={() => {
                          void advanceTicket(ticket.id, "delivered");
                        }}
                      >
                        {busyId === ticket.id
                          ? "Actualizando…"
                          : "Marcar como entregado"}
                        <Icon name="check" size={16} />
                      </button>
                    ) : (
                      <div className="adm-ticket-ready">
                        <Icon name="check" size={16} /> Esperando entrega en
                        atención
                      </div>
                    )}
                  </article>
                ))}

                {inColumn.length === 0 ? (
                  <div className="adm-kitchen-empty">
                    <Icon name="check" />
                    <strong>Todo al día</strong>
                    <small>No hay pedidos en esta columna.</small>
                  </div>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
