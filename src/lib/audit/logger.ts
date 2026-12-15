import "server-only";
import type { DbClient } from "@/lib/db/pool";
import { limaDateKey } from "@/lib/time/lima";

export type AuditEntryInput = {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  moduleId: string;
  operationType: string;
  title: string;
  tone?: "wine" | "gold" | "green" | "muted";
  extraDetails?: Record<string, unknown>;
};

/**
 * Registra en la misma transacción tanto la auditoría técnica (audit_logs)
 * como el historial de operaciones legible (operation_history).
 */
export async function recordAuditAndOperation(
  client: DbClient,
  entry: AuditEntryInput,
): Promise<void> {
  const detailsJson = JSON.stringify({
    summary: entry.summary,
    ...(entry.extraDetails ?? {}),
  });

  await client.execute(
    `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, details)
     VALUES (?, ?, ?, ?, ?)`,
    [entry.actorId, entry.action, entry.entityType, entry.entityId, detailsJson],
  );

  await client.execute(
    `INSERT INTO operation_history
       (actor_user_id, module_id, operation_type, title, summary, tone, reference_id, business_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      entry.actorId,
      entry.moduleId,
      entry.operationType,
      entry.title.slice(0, 160),
      entry.summary.slice(0, 300),
      entry.tone ?? "wine",
      entry.entityId,
      limaDateKey(),
    ],
  );
}
