import mariadb from "mariadb";
import { resolveDbEnvironment } from "./_env.mjs";

let connection;
try {
  const envInfo = resolveDbEnvironment();
  const { targetEnv, sslMode, config } = envInfo;

  connection = await mariadb.createConnection(config);

  const infoRows = await connection.query(
    "SELECT DATABASE() AS db_name, VERSION() AS version, USER() AS session_user, CURRENT_USER() AS authenticated_user",
  );
  const sslRows = await connection.query("SHOW STATUS LIKE 'Ssl_cipher'");
  const tableRows = await connection.query(
    "SELECT COUNT(*) AS table_count FROM information_schema.tables WHERE table_schema = DATABASE()",
  );

  let migrationCount = 0;
  try {
    const migRows = await connection.query(
      "SELECT COUNT(*) AS total FROM schema_migrations",
    );
    migrationCount = Number(migRows[0]?.total ?? 0);
  } catch {
    migrationCount = 0;
  }

  const info = infoRows[0];
  const sslCipher = sslRows[0]?.Value || "";
  const tableCount = Number(tableRows[0]?.table_count ?? 0);

  console.log("Verificación de conexión MariaDB exitosa:");
  console.log(`  Entorno:          ${targetEnv}`);
  console.log(`  Host / Puerto:    ${config.host}:${config.port}`);
  console.log(`  Base de datos:    ${info.db_name}`);
  console.log(`  Usuario auth:     ${info.authenticated_user} (sesión: ${info.session_user})`);
  console.log(`  Versión servidor: ${info.version}`);
  console.log(`  TLS / SSL:        ${sslCipher ? `ACTIVO (${sslCipher})` : `INACTIVO (DB_SSL=${sslMode})`}`);
  console.log(`  Tablas actuales:  ${tableCount}`);
  console.log(`  Migraciones:      ${migrationCount}`);
} catch (error) {
  const reason = error instanceof Error ? error.message : "Error desconocido";
  console.error(`Error verificando MariaDB: ${reason}`);
  process.exitCode = 1;
} finally {
  if (connection) {
    await connection.end().catch(() => undefined);
  }
}
