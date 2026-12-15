import { getApiUser } from "@/lib/auth/api";
import { confirmDailyClosing } from "@/lib/admin/mutations";
import { DomainError } from "@/lib/errors";
import {
  errorResponse,
  jsonResponse,
  logApiFailure,
  readJsonBody,
} from "@/lib/http/responses";
import { limaDateKey } from "@/lib/time/lima";

export async function POST(request: Request) {
  const auth = await getApiUser(request, {
    module: "reports",
    permission: "cash:close",
    mutating: true,
  });
  if (!auth.user) return auth.response;

  const body = await readJsonBody(request, 4_096);
  const businessDate =
    typeof body?.businessDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.businessDate)
      ? body.businessDate
      : limaDateKey();
  const notes = typeof body?.notes === "string" ? body.notes : "";

  try {
    const result = await confirmDailyClosing(businessDate, notes, auth.user.id);
    return jsonResponse(result, 200);
  } catch (error) {
    if (error instanceof DomainError) {
      return errorResponse(error.message, error.status);
    }
    logApiFailure("daily closing confirm");
    return errorResponse("No se pudo registrar el cierre diario.", 503);
  }
}
