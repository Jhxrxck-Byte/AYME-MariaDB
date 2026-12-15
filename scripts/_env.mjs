import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Carga variables desde un archivo .env sin sobreescribir las ya definidas en process.env.
 */
function loadEnvFileIfPresent(filePath) {
  if (!existsSync(filePath)) return false;
  const content = readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
  return true;
}

export function parseCliArgs(argv = process.argv.slice(2)) {
  let envName = null;
  let statusOnly = false;
  let confirmProduction = false;
  let allowInsecureRemote = false;

  for (const arg of argv) {
    if (arg.startsWith("--env=")) {
      envName = arg.slice("--env=".length).trim().toLowerCase();
    } else if (arg === "--status") {
      statusOnly = true;
    } else if (arg === "--confirm-production") {
      confirmProduction = true;
    } else if (arg === "--allow-insecure-remote") {
      allowInsecureRemote = true;
    }
  }

  return { envName, statusOnly, confirmProduction, allowInsecureRemote };
}

export function resolveDbEnvironment(argv = process.argv.slice(2)) {
  const args = parseCliArgs(argv);
  const targetEnv = args.envName || process.env.APP_ENV || "development";

  if (targetEnv !== "development" && targetEnv !== "production") {
    throw new Error(
      `Entorno '${targetEnv}' no válido. Usa --env=development o --env=production.`,
    );
  }

  const root = process.cwd();
  if (targetEnv === "development") {
    loadEnvFileIfPresent(join(root, ".env.local"));
  } else {
    loadEnvFileIfPresent(join(root, ".env.production.local"));
  }

  const host = (
    process.env.DB_HOST ||
    (targetEnv === "development" ? "127.0.0.1" : "")
  ).trim();
  const port = Number(process.env.DB_PORT ?? 3306);
  const user = (
    process.env.DB_USER ||
    (targetEnv === "development" ? "ayme_app" : "")
  ).trim();
  const password = process.env.DB_PASSWORD;
  const database = (
    process.env.DB_NAME ||
    (targetEnv === "development" ? "ayme_dev" : "")
  ).trim();
  const sslMode =
    process.env.DB_SSL ?? (targetEnv === "production" ? "require" : "disable");

  if (!host || !user || password === undefined || !database) {
    throw new Error(
      `Faltan credenciales para el entorno '${targetEnv}'. Configura DB_HOST, DB_PORT, DB_USER, DB_PASSWORD y DB_NAME.`,
    );
  }

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("DB_PORT no es válido.");
  }

  if (sslMode !== "require" && sslMode !== "disable") {
    throw new Error("DB_SSL debe ser 'require' o 'disable'.");
  }

  const isLoopback = ["127.0.0.1", "localhost", "::1"].includes(
    host.toLowerCase(),
  );

  if (sslMode === "disable" && !isLoopback && !args.allowInsecureRemote) {
    throw new Error(
      `Conexión remota sin TLS bloqueada hacia ${host}. Usa DB_SSL=require, un túnel SSH sobre 127.0.0.1, o pasa --allow-insecure-remote solo para diagnóstico de lectura.`,
    );
  }

  const sslCaRaw = process.env.DB_SSL_CA?.trim();
  const ssl =
    sslMode === "require"
      ? {
          rejectUnauthorized: true,
          ...(sslCaRaw
            ? {
                ca: sslCaRaw.includes("BEGIN CERTIFICATE")
                  ? sslCaRaw
                  : readFileSync(sslCaRaw, "utf8"),
              }
            : {}),
        }
      : false;

  return {
    targetEnv,
    isLoopback,
    sslMode,
    args,
    config: {
      host,
      port,
      user,
      password,
      database,
      connectTimeout: 8000,
      charset: "utf8mb4",
      timezone: "Z",
      initSql: "SET time_zone = '+00:00'",
      ssl,
    },
  };
}
