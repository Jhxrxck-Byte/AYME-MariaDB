import { getApiUser } from "@/lib/auth/api";
import { DomainError } from "@/lib/errors";
import {
  errorResponse,
  jsonResponse,
  logApiFailure,
  readJsonBody,
} from "@/lib/http/responses";
import { createOrder } from "@/lib/orders/service";
import { validateCreateOrder } from "@/lib/orders/validation";

export async function POST(request: Request) {
  const auth = await getApiUser(request, {
    module: "orders",
    permission: "orders:create",
    mutating: true,
  });
  if (!auth.user) return auth.response;

  const body = await readJsonBody(request, 16_384);
  if (!body) {
    return errorResponse("El pedido no tiene un formato válido.", 400);
  }

  try {
    const input = validateCreateOrder({
      ...body,
      channel: body.channel ?? "presencial",
    });
    const order = await createOrder(input, auth.user.id);
    return jsonResponse(
      { id: order.id, orderNumber: order.orderNumber, total: order.total },
      order.duplicate ? 200 : 201,
    );
  } catch (error) {
    if (error instanceof DomainError) {
      return errorResponse(error.message, error.status);
    }
    logApiFailure("staff order creation");
    return errorResponse("No se pudo registrar el pedido.", 503);
  }
}
