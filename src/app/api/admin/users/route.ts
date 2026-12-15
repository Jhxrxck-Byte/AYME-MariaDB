import { getApiUser } from "@/lib/auth/api";
import { saveUser } from "@/lib/admin/mutations";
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
    module: "users",
    permission: "users:manage",
    mutating: true,
  });
  if (!auth.user) return auth.response;

  const body = await readJsonBody(request, 8_192);
  if (!body) {
    return errorResponse("Datos de usuario no válidos.", 400);
  }

  try {
    const id = await saveUser(body, auth.user.id);
    return jsonResponse({ id }, 201);
  } catch (error) {
    if (error instanceof DomainError) {
      return errorResponse(error.message, error.status);
    }
    if (isDuplicateEntryError(error)) {
      return errorResponse("Ya existe una cuenta con ese correo.", 409);
    }
    logApiFailure("user creation");
    return errorResponse("No se pudo crear el usuario.", 503);
  }
}
