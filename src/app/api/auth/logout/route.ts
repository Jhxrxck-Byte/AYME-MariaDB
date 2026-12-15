import { cookies } from "next/headers";
import {
  buildSessionCookieOptions,
  revokeSession,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import {
  errorResponse,
  isSameOriginRequest,
  jsonResponse,
  logApiFailure,
} from "@/lib/http/responses";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return errorResponse("Solicitud no válida.", 403);
  }
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (token) {
      await revokeSession(token);
    }
    cookieStore.set(SESSION_COOKIE_NAME, "", buildSessionCookieOptions(0));
    return jsonResponse({ ok: true });
  } catch {
    logApiFailure("logout");
    return errorResponse("No se pudo cerrar la sesión.", 503);
  }
}
