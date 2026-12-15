import "server-only";
import { createHash } from "node:crypto";
import { execute, query } from "@/lib/db/pool";

export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const MAX_ACCOUNT_FAILED_ATTEMPTS = 8;

let lastCleanupAt = 0;
const CLEANUP_INTERVAL_MS = 10 * 60 * 1000;

export function extractClientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip")?.trim() ??
    "local"
  ).toLowerCase();
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function makeLoginAttemptKey(email: string, request: Request): string {
  const ip = extractClientIp(request);
  return sha256Hex(`ip:${ip}\nemail:${email.toLowerCase()}`);
}

export function makeLoginAttemptKeys(email: string, request: Request) {
  const normalizedEmail = email.trim().toLowerCase();
  return {
    ipAccountKey: makeLoginAttemptKey(normalizedEmail, request),
    accountKey: sha256Hex(`acct:${normalizedEmail}`),
  };
}

export async function isLoginLocked(
  keys: string | { ipAccountKey: string; accountKey: string },
): Promise<boolean> {
  const keyList =
    typeof keys === "string" ? [keys] : [keys.ipAccountKey, keys.accountKey];
  const placeholders = keyList.map(() => "?").join(", ");
  const rows = await query<{ locked: number }>(
    `SELECT MAX(CASE WHEN locked_until IS NOT NULL AND locked_until > UTC_TIMESTAMP(3) THEN 1 ELSE 0 END) AS locked
     FROM auth_login_attempts
     WHERE attempt_key IN (${placeholders})`,
    keyList,
  );
  return Number(rows[0]?.locked ?? 0) === 1;
}

async function recordFailureKey(
  attemptKey: string,
  maxAttempts: number,
): Promise<void> {
  await execute(
    `INSERT INTO auth_login_attempts (attempt_key, failed_count, window_started_at, locked_until, updated_at)
     VALUES (?, 1, UTC_TIMESTAMP(3), NULL, UTC_TIMESTAMP(3))
     ON DUPLICATE KEY UPDATE
       window_started_at = IF(
         updated_at < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 15 MINUTE),
         UTC_TIMESTAMP(3),
         window_started_at
       ),
       failed_count = IF(
         updated_at < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 15 MINUTE),
         1,
         failed_count + 1
       ),
       locked_until = CASE
         WHEN updated_at < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 15 MINUTE) THEN NULL
         WHEN failed_count >= ? THEN DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 15 MINUTE)
         ELSE locked_until
       END,
       updated_at = UTC_TIMESTAMP(3)`,
    [attemptKey, maxAttempts],
  );
}

export async function recordLoginFailure(
  keys: string | { ipAccountKey: string; accountKey: string },
): Promise<void> {
  if (typeof keys === "string") {
    await recordFailureKey(keys, MAX_FAILED_LOGIN_ATTEMPTS);
    return;
  }
  await Promise.all([
    recordFailureKey(keys.ipAccountKey, MAX_FAILED_LOGIN_ATTEMPTS),
    recordFailureKey(keys.accountKey, MAX_ACCOUNT_FAILED_ATTEMPTS),
  ]);
}

export async function clearLoginAttempts(
  keys: string | { ipAccountKey: string; accountKey: string },
): Promise<void> {
  const keyList =
    typeof keys === "string" ? [keys] : [keys.ipAccountKey, keys.accountKey];
  const placeholders = keyList.map(() => "?").join(", ");
  await execute(
    `DELETE FROM auth_login_attempts WHERE attempt_key IN (${placeholders})`,
    keyList,
  );
}

export async function consumeRateLimit(options: {
  scope: string;
  identifier: string;
  maxRequests: number;
  windowMinutes: number;
}): Promise<{ allowed: boolean }> {
  const bucketKey = sha256Hex(`rl:${options.scope}:${options.identifier}`);

  await execute(
    `INSERT INTO auth_login_attempts (attempt_key, failed_count, window_started_at, locked_until, updated_at)
     VALUES (?, 1, UTC_TIMESTAMP(3), NULL, UTC_TIMESTAMP(3))
     ON DUPLICATE KEY UPDATE
       window_started_at = IF(
         window_started_at < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL ? MINUTE),
         UTC_TIMESTAMP(3),
         window_started_at
       ),
       failed_count = IF(
         window_started_at < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL ? MINUTE),
         1,
         failed_count + 1
       ),
       locked_until = CASE
         WHEN window_started_at < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL ? MINUTE) THEN NULL
         WHEN failed_count > ? THEN DATE_ADD(UTC_TIMESTAMP(3), INTERVAL ? MINUTE)
         ELSE locked_until
       END,
       updated_at = UTC_TIMESTAMP(3)`,
    [
      bucketKey,
      options.windowMinutes,
      options.windowMinutes,
      options.windowMinutes,
      options.maxRequests,
      options.windowMinutes,
    ],
  );

  const rows = await query<{ failed_count: number; blocked: number }>(
    `SELECT failed_count,
            CASE WHEN locked_until IS NOT NULL AND locked_until > UTC_TIMESTAMP(3) THEN 1 ELSE 0 END AS blocked
     FROM auth_login_attempts
     WHERE attempt_key = ?
     LIMIT 1`,
    [bucketKey],
  );

  const row = rows[0];
  const blocked =
    Number(row?.blocked ?? 0) === 1 ||
    Number(row?.failed_count ?? 0) > options.maxRequests;

  return { allowed: !blocked };
}

export async function cleanupExpiredAuthRecords(
  idleTimeoutSeconds: number,
): Promise<void> {
  const now = Date.now();
  if (now - lastCleanupAt < CLEANUP_INTERVAL_MS) return;
  lastCleanupAt = now;

  await Promise.all([
    execute(
      `DELETE FROM user_sessions
       WHERE expires_at <= UTC_TIMESTAMP(3)
          OR last_seen_at < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL ? SECOND)`,
      [idleTimeoutSeconds],
    ),
    execute(
      `DELETE FROM auth_login_attempts
       WHERE updated_at < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL 1 DAY)`,
    ),
  ]).catch(() => undefined);
}
