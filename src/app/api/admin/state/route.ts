import { createHash } from "node:crypto";
import { canAccessModule } from "@/lib/auth/authorization";
import { getSession } from "@/lib/auth/session";
import { loadAdminData } from "@/lib/admin/repository";
import {
  errorResponse,
  logApiFailure,
} from "@/lib/http/responses";
import type { AdminModuleId } from "@/types/admin";

const modules = new Set<AdminModuleId>([
  "dashboard",
  "orders",
  "kitchen",
  "cash",
  "sales",
  "products",
  "inventory",
  "reports",
  "users",
  "settings",
]);

export async function GET(request: Request) {
  try {
    const user = await getSession();
    if (!user) {
      return errorResponse("Debes iniciar sesión.", 401);
    }

    const moduleId = new URL(request.url).searchParams.get(
      "module",
    ) as AdminModuleId | null;
    if (!moduleId || !modules.has(moduleId)) {
      return errorResponse("Módulo no válido.", 400);
    }
    if (!canAccessModule(user.role, moduleId)) {
      return errorResponse(
        "No tienes permiso para consultar este módulo.",
        403,
      );
    }

    const data = await loadAdminData(user.role, moduleId);
    const body = JSON.stringify(data);
    const etag = `"${createHash("sha256").update(body, "utf8").digest("base64url").slice(0, 22)}"`;

    if (request.headers.get("if-none-match") === etag) {
      return new Response(null, {
        status: 304,
        headers: {
          ETag: etag,
          "Cache-Control": "private, no-cache",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ETag: etag,
        "Cache-Control": "private, no-cache",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    logApiFailure("admin state read");
    return errorResponse("No se pudieron cargar los datos operativos.", 503);
  }
}
