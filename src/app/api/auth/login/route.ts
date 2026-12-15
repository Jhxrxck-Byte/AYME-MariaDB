import { cookies } from "next/headers";
import { query } from "@/lib/db/pool";
import {
  clearLoginAttempts,
  isLoginLocked,
  makeLoginAttemptKeys,
  recordLoginFailure,
} from "@/lib/auth/login-throttle";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  buildSessionCookieOptions,
  createSessionToken,
  saveSession,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import {
  errorResponse,
  isSameOriginRequest,
  jsonResponse,
  logApiFailure,
  readJsonBody,
} from "@/lib/http/responses";
import type { AdminRole } from "@/types/admin";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return errorResponse("Solicitud no válida.", 403);
  }

  const body = await readJsonBody(request, 4_096);
  const email =
    typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (
    !EMAIL_PATTERN.test(email) ||
    email.length > 254 ||
    password.length < 1 ||
    password.length > 128
  ) {
    return errorResponse("Correo o contraseña incorrectos.", 400);
  }

  const attemptKeys = makeLoginAttemptKeys(email, request);
  try {
    if (await isLoginLocked(attemptKeys)) {
      return errorResponse(
        "Demasiados intentos fallidos. Espera 15 minutos e inténtalo de nuevo.",
        429,
      );
    }

    const found = await query<{
      id: string;
      name: string;
      email: string;
      role: AdminRole;
      password_hash: string;
    }>(
      `SELECT id, name, email, role_id AS role, password_hash
       FROM users
       WHERE email = ? AND is_active = 1
       LIMIT 1`,
      [email],
    );

    const user = found[0];
    const accepted = user
      ? await verifyPassword(password, user.password_hash)
      : false;

    if (!accepted || !user) {
      if (!user) {
        // Protege frente a enumeración por tiempo de respuesta.
        await hashPassword("AYME_timing_guard_password_#12");
      }
      await recordLoginFailure(attemptKeys);
      return errorResponse("Correo o contraseña incorrectos.", 401);
    }

    const token = createSessionToken();
    await saveSession(user.id, token);
    await clearLoginAttempts(attemptKeys);

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, token, buildSessionCookieOptions());

    return jsonResponse({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch {
    logApiFailure("login");
    return errorResponse("No se pudo iniciar sesión en este momento.", 503);
  }
}
