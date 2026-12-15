import { getApiUser } from "@/lib/auth/api";
import { saveAddon } from "@/lib/admin/mutations";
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
    const { id } = await params;
    await saveAddon(body, auth.user.id, id);
    return jsonResponse({ ok: true });
  } catch (error) {
    if (error instanceof DomainError) {
      return errorResponse(error.message, error.status);
    }
    logApiFailure("addon update");
    return errorResponse("No se pudo actualizar el adicional.", 503);
  }
}
