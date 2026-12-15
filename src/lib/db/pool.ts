import "server-only";
import mariadb, { type Pool, type PoolConnection } from "mariadb";
import { getMariaDbConfig } from "@/lib/db/config";

type DbGlobal = typeof globalThis & {
  aymeMariaPool?: Pool;
};

const dbGlobal = globalThis as DbGlobal;

export type DbRow = Record<string, unknown>;

export type DbQueryResult<Row extends DbRow = DbRow> = {
  rows: Row[];
  affectedRows: number;
  insertId: number | bigint | undefined;
};

export type DbClient = {
  query<Row extends DbRow = DbRow>(
    sql: string,
    params?: unknown[],
  ): Promise<Row[]>;
  execute(
    sql: string,
    params?: unknown[],
  ): Promise<{ affectedRows: number; insertId: number | bigint | undefined }>;
};

const TRANSIENT_ERRNOS = new Set([
  1213, // ER_LOCK_DEADLOCK
  1205, // ER_LOCK_WAIT_TIMEOUT
  2006, // CR_SERVER_GONE_ERROR
  2013, // CR_SERVER_LOST
]);

const TRANSIENT_CODES = new Set([
  "ER_LOCK_DEADLOCK",
  "ER_LOCK_WAIT_TIMEOUT",
  "PROTOCOL_CONNECTION_LOST",
  "ECONNRESET",
  "ETIMEDOUT",
]);

function isTransientError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const err = error as { errno?: number; code?: string };
  return (
    (typeof err.errno === "number" && TRANSIENT_ERRNOS.has(err.errno)) ||
    (typeof err.code === "string" && TRANSIENT_CODES.has(err.code))
  );
}

export function getPool(): Pool {
  if (!dbGlobal.aymeMariaPool) {
    const config = getMariaDbConfig();
    dbGlobal.aymeMariaPool = mariadb.createPool({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      ssl: config.ssl,
      // Límite inicial estricto de 5 conexiones para compatibilidad con cPanel (20 Entry Processes / 1 GB RAM).
      connectionLimit: 5,
      acquireTimeout: 8000,
      connectTimeout: 8000,
      idleTimeout: 10000,
      charset: "utf8mb4",
      timezone: "Z",
      dateStrings: true,
      decimalAsNumber: false,
      multipleStatements: false,
      initSql: "SET time_zone = '+00:00'",
    });
  }
  return dbGlobal.aymeMariaPool;
}

export async function closePool(): Promise<void> {
  if (dbGlobal.aymeMariaPool) {
    const pool = dbGlobal.aymeMariaPool;
    dbGlobal.aymeMariaPool = undefined;
    await pool.end().catch(() => undefined);
  }
}

function wrapConnection(connection: PoolConnection): DbClient {
  return {
    async query<Row extends DbRow = DbRow>(sql: string, params: unknown[] = []) {
      const result = await connection.query(sql, params);
      return Array.isArray(result) ? (result as Row[]) : [];
    },
    async execute(sql: string, params: unknown[] = []) {
      const result = (await connection.query(sql, params)) as {
        affectedRows?: number;
        insertId?: number | bigint;
      };
      return {
        affectedRows: Number(result?.affectedRows ?? 0),
        insertId: result?.insertId,
      };
    },
  };
}

/**
 * Ejecuta una consulta SELECT parametrizada con reintentos controlados ante errores transitorios de red/bloqueo.
 */
export async function query<Row extends DbRow = DbRow>(
  sql: string,
  params: unknown[] = [],
): Promise<Row[]> {
  let attempt = 0;
  while (true) {
    try {
      const result = await getPool().query(sql, params);
      return Array.isArray(result) ? (result as Row[]) : [];
    } catch (error) {
      attempt += 1;
      if (attempt <= 2 && isTransientError(error)) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 60));
        continue;
      }
      throw error;
    }
  }
}

/**
 * Ejecuta una sentencia de escritura (INSERT/UPDATE/DELETE) parametrizada fuera de transacción explícita.
 */
export async function execute(
  sql: string,
  params: unknown[] = [],
): Promise<{ affectedRows: number; insertId: number | bigint | undefined }> {
  const result = (await getPool().query(sql, params)) as {
    affectedRows?: number;
    insertId?: number | bigint;
  };
  return {
    affectedRows: Number(result?.affectedRows ?? 0),
    insertId: result?.insertId,
  };
}

/**
 * Ejecuta una operación atómica dentro de una transacción InnoDB con commit/rollback y liberación garantizada.
 */
export async function inTransaction<Result>(
  operation: (client: DbClient) => Promise<Result>,
): Promise<Result> {
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const result = await operation(wrapConnection(connection));
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Ejecuta una operación crítica serializada mediante GET_LOCK / RELEASE_LOCK en la misma conexión.
 */
export async function withAdvisoryLock<Result>(
  lockName: string,
  timeoutSeconds: number,
  operation: (client: DbClient) => Promise<Result>,
): Promise<Result> {
  const connection = await getPool().getConnection();
  let lockHeld = false;
  try {
    const lockRows = (await connection.query(
      "SELECT GET_LOCK(?, ?) AS acquired",
      [lockName, timeoutSeconds],
    )) as { acquired?: number | bigint }[];

    if (Number(lockRows[0]?.acquired ?? 0) !== 1) {
      throw new Error(`No se pudo adquirir el bloqueo '${lockName}'.`);
    }
    lockHeld = true;

    await connection.beginTransaction();
    const result = await operation(wrapConnection(connection));
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    throw error;
  } finally {
    if (lockHeld) {
      await connection
        .query("DO RELEASE_LOCK(?)", [lockName])
        .catch(() => undefined);
    }
    connection.release();
  }
}

/**
 * Construye marcadores (?, ?, ?) de forma segura para cláusulas IN (...) parametrizadas en MariaDB.
 */
export function buildInPlaceholders(count: number): string {
  if (!Number.isInteger(count) || count < 1) {
    throw new Error("La lista IN debe contener al menos un elemento.");
  }
  return Array.from({ length: count }, () => "?").join(", ");
}

export function getMariaDbErrorCode(error: unknown): {
  errno?: number;
  code?: string;
} {
  if (typeof error !== "object" || error === null) return {};
  const err = error as { errno?: number; code?: string };
  return { errno: err.errno, code: err.code };
}

export function isDuplicateEntryError(error: unknown): boolean {
  const { errno, code } = getMariaDbErrorCode(error);
  return errno === 1062 || code === "ER_DUP_ENTRY";
}

export function isForeignKeyError(error: unknown): boolean {
  const { errno, code } = getMariaDbErrorCode(error);
  return (
    errno === 1451 ||
    errno === 1452 ||
    code === "ER_NO_REFERENCED_ROW_2" ||
    code === "ER_ROW_IS_REFERENCED_2"
  );
}

export function isCheckConstraintError(error: unknown): boolean {
  const { errno, code } = getMariaDbErrorCode(error);
  return errno === 4025 || code === "ER_CONSTRAINT_FAILED";
}
