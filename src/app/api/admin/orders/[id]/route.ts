import { getApiUser } from "@/lib/auth/api";
import { hasPermission } from "@/lib/auth/authorization";
import { DomainError } from "@/lib/errors";
import {
  errorResponse,
  jsonResponse,
  logApiFailure,
  readJsonBody,
} from "@/lib/http/responses";
import { changeOrderStatus, updateOrderContent } from "@/lib/orders/service";
import {
  validateOrderStatus,
  validateUpdateOrderContent,
} from "@/lib/orders/validation";

type RouteArgs = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteArgs) {
  const auth = await getApiUser(request, { mutating: true });
  if (!auth.user) return auth.response;

  const body = await readJsonBody(request, 4_096);
  if (!body) {
    return errorResponse("Estado de pedido no válido.", 400);
  }

  try {
    const nextStatus = validateOrderStatus(body.status);
    const requiredPermission =
      auth.user.role === "kitchen" ? "kitchen:advance" : "orders:manage";
    if (!(await hasPermission(auth.user.role, requiredPermission))) {
      return errorResponse("No tienes permiso para esta operación.", 403);
    }

    const { id } = await params;
    const result = await changeOrderStatus(
      id,
      nextStatus,
      auth.user.id,
      auth.user.role,
    );
    return jsonResponse(result);
  } catch (error) {
    if (error instanceof DomainError) {
      return errorResponse(error.message, error.status);
    }
    logApiFailure("order status update");
    return errorResponse("No se pudo actualizar el estado del pedido.", 503);
  }
}

export async function PUT(request: Request, { params }: RouteArgs) {
  const auth = await getApiUser(request, {
    module: "orders",
    permission: "orders:manage",
    mutating: true,
  });
  if (!auth.user) return auth.response;

  const body = await readJsonBody(request, 16_384);
  if (!body) {
    return errorResponse("Detalle de pedido no válido.", 400);
  }

  try {
    const input = validateUpdateOrderContent(body);
    const { id } = await params;
    const result = await updateOrderContent(id, input, auth.user.id);
    return jsonResponse(result);
  } catch (error) {
    if (error instanceof DomainError) {
      return errorResponse(error.message, error.status);
    }
    logApiFailure("order content update");
    return errorResponse("No se pudo actualizar el pedido.", 503);
  }
}
