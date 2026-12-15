import { getApiUser } from "@/lib/auth/api";
import { createInventoryItem } from "@/lib/admin/mutations";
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
    return errorResponse("Datos del artículo no válidos.", 400);
  }

  try {
    const id = await createInventoryItem(body, auth.user.id);
    return jsonResponse({ id, ok: true }, 201);
  } catch (error) {
    if (error instanceof DomainError) {
      return errorResponse(error.message, error.status);
    }
    logApiFailure("inventory item creation");
    return errorResponse("No se pudo crear el artículo.", 503);
  }
}
