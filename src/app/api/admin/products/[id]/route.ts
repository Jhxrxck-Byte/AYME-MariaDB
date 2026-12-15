import { getApiUser } from "@/lib/auth/api";
import { saveProduct, setProductAvailability } from "@/lib/admin/mutations";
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
    module: "products",
    permission: "products:manage",
    mutating: true,
  });
  if (!auth.user) return auth.response;

  const body = await readJsonBody(request, 8_192);
  if (!body) {
    return errorResponse("Datos de producto no válidos.", 400);
  }

  try {
    const { id } = await params;
    await saveProduct(body, auth.user.id, id);
    return jsonResponse({ ok: true });
  } catch (error) {
    if (error instanceof DomainError) {
      return errorResponse(error.message, error.status);
    }
    if (isDuplicateEntryError(error)) {
      return errorResponse("Ya existe un producto con ese identificador.", 409);
    }
    logApiFailure("product update");
    return errorResponse("No se pudo actualizar el producto.", 503);
  }
}

export async function PATCH(request: Request, { params }: RouteArgs) {
  const auth = await getApiUser(request, {
    module: "products",
    permission: "products:manage",
    mutating: true,
  });
  if (!auth.user) return auth.response;

  const body = await readJsonBody(request, 2_048);
  if (!body || typeof body.available !== "boolean") {
    return errorResponse("Disponibilidad no válida.", 400);
  }

  try {
    const { id } = await params;
    await setProductAvailability(id, body.available, auth.user.id);
    return jsonResponse({ ok: true });
  } catch (error) {
    if (error instanceof DomainError) {
      return errorResponse(error.message, error.status);
    }
    logApiFailure("product availability update");
    return errorResponse("No se pudo actualizar la disponibilidad.", 503);
  }
}
