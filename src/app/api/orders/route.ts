import { createOrder } from "@/lib/orders/service";
import { validateCreateOrder } from "@/lib/orders/validation";
import { consumeRateLimit, extractClientIp } from "@/lib/auth/login-throttle";
import { DomainError } from "@/lib/errors";
import {
  errorResponse,
  isSameOriginRequest,
  jsonResponse,
  logApiFailure,
  readJsonBody,
} from "@/lib/http/responses";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return errorResponse("Solicitud no válida.", 403);
  }

  try {
    const rate = await consumeRateLimit({
      scope: "public_order",
      identifier: extractClientIp(request),
      maxRequests: 15,
      windowMinutes: 10,
    });
    if (!rate.allowed) {
      return errorResponse(
        "Has enviado demasiados pedidos en pocos minutos. Espera un momento e inténtalo de nuevo.",
        429,
      );
    }
  } catch {
    logApiFailure("public order rate limit");
    return errorResponse(
      "No se pudo registrar el pedido. Inténtalo nuevamente.",
      503,
    );
  }

  const body = await readJsonBody(request, 16_384);
  if (!body) {
    return errorResponse("El pedido no tiene un formato válido.", 400);
  }

  try {
    const input = validateCreateOrder({
      ...body,
      channel: "web",
      fulfillmentMode: "pickup",
    });
    const order = await createOrder(input, null);
    return jsonResponse(
      { orderNumber: order.orderNumber, total: order.total },
      order.duplicate ? 200 : 201,
    );
  } catch (error) {
    if (error instanceof DomainError) {
      return errorResponse(error.message, error.status);
    }
    logApiFailure("public order creation");
    return errorResponse(
      "No se pudo registrar el pedido. Inténtalo nuevamente.",
      503,
    );
  }
}
