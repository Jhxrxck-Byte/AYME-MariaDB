import { query } from "@/lib/db/pool";
import { jsonResponse } from "@/lib/http/responses";

export const dynamic = "force-dynamic";

let cachedHealth: { ok: boolean; expiresAt: number } | null = null;

export async function GET() {
  const now = Date.now();
  if (cachedHealth && now < cachedHealth.expiresAt) {
    return cachedHealth.ok
      ? jsonResponse({ ok: true, database: "mariadb", status: "connected" })
      : jsonResponse(
          { ok: false, database: "mariadb", status: "unavailable" },
          503,
        );
  }

  try {
    await query("SELECT 1 AS ok");
    cachedHealth = { ok: true, expiresAt: now + 3_000 };
    return jsonResponse({ ok: true, database: "mariadb", status: "connected" });
  } catch {
    cachedHealth = { ok: false, expiresAt: now + 3_000 };
    return jsonResponse(
      { ok: false, database: "mariadb", status: "unavailable" },
      503,
    );
  }
}
