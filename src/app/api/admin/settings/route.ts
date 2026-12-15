import { getApiUser } from "@/lib/auth/api";
import { saveSettings } from "@/lib/admin/mutations";
import { isCheckConstraintError } from "@/lib/db/pool";
import { DomainError } from "@/lib/errors";
import {
  errorResponse,
  jsonResponse,
  logApiFailure,
  readJsonBody,
} from "@/lib/http/responses";

export async function PUT(request: Request) {
  const auth = await getApiUser(request, {
    module: "settings",
    permission: "settings:manage",
    mutating: true,
  });
  if (!auth.user) return auth.response;

  const body = await readJsonBody(request, 8_192);
  if (!body) {
    return errorResponse("Configuración no válida.", 400);
  }

  try {
    await saveSettings(body, auth.user.id);
    return jsonResponse({ ok: true });
  } catch (error) {
    if (error instanceof DomainError) {
      return errorResponse(error.message, error.status);
    }
    if (isCheckConstraintError(error)) {
      return errorResponse("Revisa la moneda o formato de la configuración.", 400);
    }
    logApiFailure("business settings update");
    return errorResponse("No se pudo guardar la configuración.", 503);
  }
}
