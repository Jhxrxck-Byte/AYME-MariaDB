import { readFileSync } from "node:fs";
import { z } from "zod";

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

export type MariaDbSslOption =
  | false
  | { rejectUnauthorized: true; ca?: string };

export type MariaDbConnectionOptions = {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  ssl: MariaDbSslOption;
  environment: "development" | "production";
};

function resolveSslCa(rawCa: string | undefined): string | undefined {
  const trimmed = rawCa?.trim();
  if (!trimmed) return undefined;
  if (trimmed.includes("BEGIN CERTIFICATE")) {
    return trimmed;
  }
  return readFileSync(trimmed, "utf8");
}

export function isLoopbackHost(host: string): boolean {
  return LOOPBACK_HOSTS.has(host.trim().toLowerCase());
}

export function getMariaDbConfig(
  env: NodeJS.ProcessEnv = process.env,
): MariaDbConnectionOptions {
  const environment =
    env.APP_ENV === "production" || env.NODE_ENV === "production"
      ? "production"
      : "development";

  const schema = z.object({
    DB_HOST: z.string().trim().min(1, "Falta DB_HOST."),
    DB_PORT: z.coerce
      .number()
      .int()
      .min(1, "DB_PORT debe ser >= 1.")
      .max(65535, "DB_PORT debe ser <= 65535.")
      .default(3306),
    DB_USER: z.string().trim().min(1, "Falta DB_USER."),
    DB_PASSWORD: z.string({ message: "Falta DB_PASSWORD." }),
    DB_NAME: z.string().trim().min(1, "Falta DB_NAME."),
    DB_SSL: z.enum(["require", "disable"], {
      message: "DB_SSL debe especificarse explícitamente como 'require' o 'disable'.",
    }),
    DB_SSL_CA: z.string().optional(),
  });

  // En producción nunca se asume DB_SSL=disable por defecto.
  const rawSsl =
    env.DB_SSL ?? (environment === "production" ? "require" : undefined);

  const parsed = schema.safeParse({
    DB_HOST: env.DB_HOST,
    DB_PORT: env.DB_PORT ?? "3306",
    DB_USER: env.DB_USER,
    DB_PASSWORD: env.DB_PASSWORD,
    DB_NAME: env.DB_NAME,
    DB_SSL: rawSsl,
    DB_SSL_CA: env.DB_SSL_CA,
  });

  if (!parsed.success) {
    const first = parsed.error.issues[0]?.message;
    throw new Error(
      `Configuración MariaDB inválida: ${first || "revisa DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME y DB_SSL."}`,
    );
  }

  const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_SSL, DB_SSL_CA } =
    parsed.data;

  const isLocal = isLoopbackHost(DB_HOST);

  // Nunca permitir conexiones remotas sin cifrar desde la aplicación en tiempo de ejecución.
  if (DB_SSL === "disable" && !isLocal) {
    throw new Error(
      `Conexión remota sin cifrar bloqueada para ${DB_HOST}. Usa DB_SSL=require con certificado válido, conéctate vía túnel SSH (127.0.0.1) o usa DB_HOST=127.0.0.1 en el mismo servidor de producción.`,
    );
  }

  const ca = DB_SSL === "require" ? resolveSslCa(DB_SSL_CA) : undefined;
  const ssl: MariaDbSslOption =
    DB_SSL === "require"
      ? { rejectUnauthorized: true, ...(ca ? { ca } : {}) }
      : false;

  return {
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    ssl,
    environment,
  };
}
