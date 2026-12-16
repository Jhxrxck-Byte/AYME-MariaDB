import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { BASE_PATH } from "@/lib/base-path";
import { cleanupExpiredAuthRecords } from "@/lib/auth/login-throttle";
import { execute, query } from "@/lib/db/pool";
import { toUtcDateTimeString } from "@/lib/time/lima";
import type { AdminRole } from "@/types/admin";

export const SESSION_COOKIE_NAME = "ayme_session";
export const SESSION_DURATION_SECONDS = 12 * 60 * 60;
export const SESSION_IDLE_TIMEOUT_SECONDS = 2 * 60 * 60;

export type AuthenticatedUser = {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
};

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function createSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function buildSessionCookieOptions(maxAge = SESSION_DURATION_SECONDS) {
  const isProd = process.env.NODE_ENV === "production";
  const allowInsecureDev = !isProd && process.env.COOKIE_SECURE === "false";
  return {
    httpOnly: true,
    secure: isProd ? true : !allowInsecureDev,
    sameSite: "lax" as const,
    path: BASE_PATH,
    maxAge,
  };
}

export async function saveSession(userId: string, token: string): Promise<void> {
  const expiresAt = toUtcDateTimeString(
    new Date(Date.now() + SESSION_DURATION_SECONDS * 1000),
  );
  await execute(
    `INSERT INTO user_sessions (id, user_id, token_hash, expires_at)
     VALUES (?, ?, ?, ?)`,
    [randomUUID(), userId, hashSessionToken(token), expiresAt],
  );
}

export async function revokeSession(token: string): Promise<void> {
  await execute("DELETE FROM user_sessions WHERE token_hash = ?", [
    hashSessionToken(token),
  ]);
}

export async function getSession(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token || token.length > 128) return null;

  const tokenHash = hashSessionToken(token);
  const rows = await query<AuthenticatedUser>(
    `SELECT u.id, u.name, u.email, u.role_id AS role
     FROM user_sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?
       AND s.expires_at > UTC_TIMESTAMP(3)
       AND s.last_seen_at > DATE_SUB(UTC_TIMESTAMP(3), INTERVAL ? SECOND)
       AND u.is_active = 1
     LIMIT 1`,
    [tokenHash, SESSION_IDLE_TIMEOUT_SECONDS],
  );

  const user = rows[0];
  if (!user) return null;

  void cleanupExpiredAuthRecords(SESSION_IDLE_TIMEOUT_SECONDS);

  // Actualiza last_seen_at como máximo cada 5 minutos para no saturar escrituras durante el polling de cocina/caja.
  void execute(
    `UPDATE user_sessions
     SET last_seen_at = UTC_TIMESTAMP(3)
     WHERE token_hash = ?
       AND last_seen_at < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 5 MINUTE)`,
    [tokenHash],
  ).catch(() => undefined);

  return user;
}
