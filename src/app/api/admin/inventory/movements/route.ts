import { getApiUser } from "@/lib/auth/api";
import { createInventoryMovement } from "@/lib/admin/mutations";
import { isForeignKeyError } from "@/lib/db/pool";
import { DomainError } from "@/lib/errors";
import {
  errorResponse,
  jsonResponse,
  logApiFailure,
  readJsonBody,
} from "@/lib/http/responses";

export async function POST(request: Request) {
  const auth = await getApiUser(request, {
    module: "inventory",
    permission: "inventory:manage",
    mutating: true,
  });
  if (!auth.user) return auth.response;

  const body = await readJsonBody(request, 4_096);
  if (!body) {
    return errorResponse("Datos del movimiento no válidos.", 400);
  }

  try {
    await createInventoryMovement(body, auth.user.id);
    return jsonResponse({ ok: true }, 201);
  } catch (error) {
    if (error instanceof DomainError) {
      return errorResponse(error.message, error.status);
    }
    if (isForeignKeyError(error)) {
      return errorResponse("No se encontró el artículo de inventario.", 404);
    }
    logApiFailure("inventory movement");
    return errorResponse("No se pudo guardar el movimiento.", 503);
  }
}
