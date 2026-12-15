import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { withAdvisoryLock } from "@/lib/db/pool";
import { consumeRateLimit, extractClientIp } from "@/lib/auth/login-throttle";
import { hashPassword, isPasswordAllowed } from "@/lib/auth/password";
import {
  buildSessionCookieOptions,
  createSessionToken,
  hashSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_DURATION_SECONDS,
} from "@/lib/auth/session";
import { recordAuditAndOperation } from "@/lib/audit/logger";
import {
  errorResponse,
  isSameOriginRequest,
  jsonResponse,
  logApiFailure,
  readJsonBody,
} from "@/lib/http/responses";
import { toUtcDateTimeString } from "@/lib/time/lima";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function secureTokenEquals(expected: string, supplied: string): boolean {
  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  const suppliedDigest = createHash("sha256").update(supplied, "utf8").digest();
  return timingSafeEqual(expectedDigest, suppliedDigest);
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return errorResponse("Solicitud no válida.", 403);
  }

  const setupToken = process.env.INITIAL_ADMIN_SETUP_TOKEN;
  if (!setupToken || setupToken.length < 32) {
    return errorResponse("La configuración inicial no está habilitada.", 404);
  }

  try {
    const [ipLimit, globalLimit] = await Promise.all([
      consumeRateLimit({
        scope: "admin_init_ip",
        identifier: extractClientIp(request),
        maxRequests: 5,
        windowMinutes: 15,
      }),
      consumeRateLimit({
        scope: "admin_init_global",
        identifier: "global",
        maxRequests: 10,
        windowMinutes: 15,
      }),
    ]);
    if (!ipLimit.allowed || !globalLimit.allowed) {
      return errorResponse(
        "Demasiados intentos de inicialización. Espera 15 minutos.",
        429,
      );
    }
  } catch {
    logApiFailure("initial admin setup rate limit");
    return errorResponse("No se pudo completar la configuración inicial.", 503);
  }

  const body = await readJsonBody(request, 8_192);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email =
    typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const suppliedToken =
    typeof body?.setupToken === "string" ? body.setupToken : "";

  if (!secureTokenEquals(setupToken, suppliedToken)) {
    return errorResponse("Token de configuración incorrecto.", 403);
  }
  if (
    name.length < 2 ||
    name.length > 120 ||
    !EMAIL_PATTERN.test(email) ||
    email.length > 254 ||
    !isPasswordAllowed(password)
  ) {
    return errorResponse(
      "Revisa el nombre, el correo y la contraseña (12 a 128 caracteres).",
      400,
    );
  }

  try {
    const passwordHash = await hashPassword(password);
    const userId = randomUUID();
    const sessionToken = createSessionToken();
    const expiresAt = toUtcDateTimeString(
      new Date(Date.now() + SESSION_DURATION_SECONDS * 1000),
    );

    await withAdvisoryLock("ayme:initial-admin-setup", 10, async (client) => {
      const existing = await client.query<{ total: number }>(
        "SELECT COUNT(*) AS total FROM users",
      );
      if (Number(existing[0]?.total ?? 0) > 0) {
        throw new Error("INITIAL_ADMIN_ALREADY_EXISTS");
      }

      await client.execute(
        `INSERT INTO users (id, name, email, password_hash, role_id, is_active)
         VALUES (?, ?, ?, ?, 'administrator', 1)`,
        [userId, name, email, passwordHash],
      );

      await client.execute(
        `INSERT INTO user_sessions (id, user_id, token_hash, expires_at)
         VALUES (?, ?, ?, ?)`,
        [randomUUID(), userId, hashSessionToken(sessionToken), expiresAt],
      );

      await recordAuditAndOperation(client, {
        actorId: userId,
        action: "initial_admin_created",
        entityType: "user",
        entityId: userId,
        moduleId: "users",
        operationType: "initial_admin_created",
        title: "Administrador inicial creado",
        summary: `${name} (${email})`,
        tone: "green",
      });
    });

    const cookieStore = await cookies();
    cookieStore.set(
      SESSION_COOKIE_NAME,
      sessionToken,
      buildSessionCookieOptions(),
    );

    return jsonResponse({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message === "INITIAL_ADMIN_ALREADY_EXISTS") {
      return errorResponse(
        "Ya existe una cuenta registrada. La configuración inicial quedó cerrada.",
        409,
      );
    }
    logApiFailure("initial admin setup");
    return errorResponse("No se pudo completar la configuración inicial.", 503);
  }
}
