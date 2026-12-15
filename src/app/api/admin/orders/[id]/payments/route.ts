import { getApiUser } from "@/lib/auth/api";
import { DomainError } from "@/lib/errors";
import {
  errorResponse,
  jsonResponse,
  logApiFailure,
  readJsonBody,
} from "@/lib/http/responses";
import { recordOrderPayment } from "@/lib/orders/service";
import { validateRecordPayment } from "@/lib/orders/validation";

type RouteArgs = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteArgs) {
  const auth = await getApiUser(request, {
    module: "cash",
    permission: "cash:collect",
    mutating: true,
  });
  if (!auth.user) return auth.response;

  const body = await readJsonBody(request, 4_096);
  if (!body) {
    return errorResponse("Completa el método y la referencia del cobro.", 400);
  }

  try {
    const input = validateRecordPayment(body);
    const { id } = await params;
    const result = await recordOrderPayment(id, auth.user.id, input);
    return jsonResponse(result, result.duplicate ? 200 : 201);
  } catch (error) {
    if (error instanceof DomainError) {
      return errorResponse(error.message, error.status);
    }
    logApiFailure("payment recording");
    return errorResponse("No se pudo registrar el cobro.", 503);
  }
}
