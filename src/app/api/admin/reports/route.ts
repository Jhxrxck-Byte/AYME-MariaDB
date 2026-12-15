import { getApiUser } from "@/lib/auth/api";
import { loadAdminReport } from "@/lib/admin/repository";
import {
  errorResponse,
  jsonResponse,
  logApiFailure,
} from "@/lib/http/responses";

function isDateKey(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export async function GET(request: Request) {
  const auth = await getApiUser(request, {
    module: "reports",
    permission: "reports:view",
  });
  if (!auth.user) return auth.response;

  const parameters = new URL(request.url).searchParams;
  const from = parameters.get("from");
  const to = parameters.get("to");

  if (!isDateKey(from) || !isDateKey(to) || from > to) {
    return errorResponse("El periodo de fechas no es válido.", 400);
  }

  const days =
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000 + 1;
  if (days > 366) {
    return errorResponse("El periodo máximo de consulta es de 366 días.", 400);
  }

  try {
    const report = await loadAdminReport(from, to);
    return jsonResponse(report);
  } catch {
    logApiFailure("admin report read");
    return errorResponse("No se pudo cargar el reporte.", 503);
  }
}
