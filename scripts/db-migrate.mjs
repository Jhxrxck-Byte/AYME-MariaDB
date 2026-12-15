import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import mariadb from "mariadb";
import { resolveDbEnvironment } from "./_env.mjs";

const MIGRATION_DIR = join(process.cwd(), "db", "migrations");
const MIGRATION_LOCK_NAME = "ayme:schema_migrations";

function sha256(contents) {
  return createHash("sha256").update(contents, "utf8").digest("hex");
}

let connection;
let lockAcquired = false;

try {
  const { targetEnv, args, config } = resolveDbEnvironment();
  const { statusOnly, confirmProduction } = args;

  const pointsToProdTarget =
    config.host === "51.195.88.200" ||
    config.database === "rometeus_ayme_produccion";

  if (!statusOnly && (targetEnv === "production" || pointsToProdTarget)) {
    if (targetEnv !== "production" || !confirmProduction) {
      throw new Error(
        "Seguridad de producción: para aplicar migraciones en producción debes indicar explícitamente '--env=production --confirm-production'.",
      );
    }
  }

  connection = await mariadb.createConnection({
    ...config,
    multipleStatements: !statusOnly,
  });

  if (!statusOnly) {
    const lockRows = await connection.query(
      "SELECT GET_LOCK(?, 15) AS acquired",
      [MIGRATION_LOCK_NAME],
    );
    if (Number(lockRows[0]?.acquired ?? 0) !== 1) {
      throw new Error(
        "No se pudo obtener el bloqueo de migraciones en MariaDB (otra ejecución en curso).",
      );
    }
    lockAcquired = true;

    await connection.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(120) NOT NULL PRIMARY KEY,
        checksum CHAR(64) NOT NULL,
        applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  const files = (await readdir(MIGRATION_DIR))
    .filter((file) => /^\d+_[a-z0-9_-]+\.sql$/.test(file))
    .sort((left, right) => left.localeCompare(right));

  let appliedRows = [];
  try {
    appliedRows = await connection.query(
      "SELECT version, checksum, applied_at FROM schema_migrations ORDER BY version ASC",
    );
  } catch (error) {
    if (!statusOnly) throw error;
  }

  const appliedMap = new Map(appliedRows.map((row) => [row.version, row]));

  if (statusOnly) {
    console.log(`Estado del esquema MariaDB (${targetEnv} · ${config.database}):`);
    for (const file of files) {
      const version = basename(file, ".sql");
      const contents = await readFile(join(MIGRATION_DIR, file), "utf8");
      const digest = sha256(contents);
      const existing = appliedMap.get(version);
      if (!existing) {
        console.log(`  [PENDIENTE] ${version}`);
      } else if (existing.checksum !== digest) {
        console.log(
          `  [MODIFICADA!] ${version} (checksum distinto al registrado)`,
        );
      } else {
        console.log(`  [APLICADA]  ${version} (${existing.applied_at})`);
      }
    }
    process.exit(0);
  }

  for (const file of files) {
    const version = basename(file, ".sql");
    const contents = await readFile(join(MIGRATION_DIR, file), "utf8");
    const digest = sha256(contents);
    const existing = appliedMap.get(version);

    if (existing) {
      if (existing.checksum !== digest) {
        throw new Error(
          `La migración ya aplicada '${version}' fue modificada. Crea una nueva migración en lugar de alterar la existente.`,
        );
      }
      console.log(`Omitida (ya aplicada): ${version}`);
      continue;
    }

    await connection.beginTransaction();
    try {
      await connection.query(contents);
      await connection.query(
        "INSERT INTO schema_migrations (version, checksum) VALUES (?, ?)",
        [version, digest],
      );
      await connection.commit();
      console.log(`Aplicada (${targetEnv}): ${version}`);
    } catch (error) {
      await connection.rollback().catch(() => undefined);
      throw error;
    }
  }

  console.log(
    `Migraciones de MariaDB completadas correctamente (${targetEnv} · ${config.database}).`,
  );
} catch (error) {
  const message = error instanceof Error ? error.message : "Error desconocido";
  console.error(`Error ejecutando migraciones MariaDB: ${message}`);
  process.exitCode = 1;
} finally {
  if (connection && lockAcquired) {
    await connection
      .query("DO RELEASE_LOCK(?)", [MIGRATION_LOCK_NAME])
      .catch(() => undefined);
  }
  if (connection) {
    await connection.end().catch(() => undefined);
  }
}
