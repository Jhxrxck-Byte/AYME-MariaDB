import { getApiUser } from "@/lib/auth/api";
import { saveUser, setUserActive } from "@/lib/admin/mutations";
import { isDuplicateEntryError } from "@/lib/db/pool";
import { DomainError } from "@/lib/errors";
import {
  errorResponse,
  jsonResponse,
  logApiFailure,
  readJsonBody,
} from "@/lib/http/responses";

type RouteArgs = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: RouteArgs) {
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
    const { id } = await params;
    await saveUser(body, auth.user.id, id);
    return jsonResponse({ ok: true });
  } catch (error) {
    if (error instanceof DomainError) {
      return errorResponse(error.message, error.status);
    }
    if (isDuplicateEntryError(error)) {
      return errorResponse("Ya existe una cuenta con ese correo.", 409);
    }
    logApiFailure("user update");
    return errorResponse("No se pudo actualizar el usuario.", 503);
  }
}

export async function PATCH(request: Request, { params }: RouteArgs) {
  const auth = await getApiUser(request, {
    module: "users",
    permission: "users:manage",
    mutating: true,
  });
  if (!auth.user) return auth.response;

  const body = await readJsonBody(request, 2_048);
  if (!body || typeof body.active !== "boolean") {
    return errorResponse("Estado de usuario no válido.", 400);
  }

  try {
    const { id } = await params;
    if (id === auth.user.id && !body.active) {
      return errorResponse("No puedes desactivar tu propia sesión.", 409);
    }
    await setUserActive(id, body.active, auth.user.id);
    return jsonResponse({ ok: true });
  } catch (error) {
    if (error instanceof DomainError) {
      return errorResponse(error.message, error.status);
    }
    logApiFailure("user activation update");
    return errorResponse("No se pudo actualizar el usuario.", 503);
  }
}
