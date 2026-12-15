import { getApiUser } from "@/lib/auth/api";
import { saveAddon } from "@/lib/admin/mutations";
import { isDuplicateEntryError } from "@/lib/db/pool";
import { DomainError } from "@/lib/errors";
import {
  errorResponse,
  jsonResponse,
  logApiFailure,
  readJsonBody,
} from "@/lib/http/responses";

export async function POST(request: Request) {
  const auth = await getApiUser(request, {
    module: "products",
    permission: "products:manage",
    mutating: true,
  });
  if (!auth.user) return auth.response;

  const body = await readJsonBody(request, 4_096);
  if (!body) {
    return errorResponse("Datos de adicional no válidos.", 400);
  }

  try {
    const id = await saveAddon(body, auth.user.id);
    return jsonResponse({ id }, 201);
  } catch (error) {
    if (error instanceof DomainError) {
      return errorResponse(error.message, error.status);
    }
    if (isDuplicateEntryError(error)) {
      return errorResponse("El adicional ya existe.", 409);
    }
    logApiFailure("addon creation");
    return errorResponse("No se pudo guardar el adicional.", 503);
  }
}
