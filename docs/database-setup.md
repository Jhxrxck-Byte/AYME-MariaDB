# Configuración de base de datos MariaDB (Local y cPanel)

Este documento detalla la configuración de entornos independientes, seguridad TLS, pruebas de conexión, migraciones y compatibilidad entre **MariaDB 12.3.4 (desarrollo local)** y **MariaDB 10.11.20 (producción cPanel)**.

---

## 1. Entornos configurados

| Parámetro | Desarrollo local (`development`) | Producción cPanel (`production`) |
| --- | --- | --- |
| **Motor y versión** | MariaDB `12.3.4` | MariaDB `10.11.20-MariaDB` |
| **Host (`DB_HOST`)** | `127.0.0.1` | `127.0.0.1` (dentro de cPanel) o `51.195.88.200` (remoto) |
| **Puerto (`DB_PORT`)** | `3306` | `3306` |
| **Base (`DB_NAME`)** | `ayme_dev` | `rometeus_ayme_produccion` |
| **Usuario (`DB_USER`)** | `ayme_app` | `rometeus_ayme_app` |
| **Archivo / origen** | `.env.local` | Variables de entorno de cPanel Node.js App |

> **Regla de seguridad:** Nunca guardes contraseñas reales en Git, en `.env.example`, en `.env.production.example` ni dentro del código fuente.

---

## 2. Configuración local (`.env.local`)

1. En tu instancia local de MariaDB 12.3.4 (`127.0.0.1:3306`), crea la base y el usuario de desarrollo:

   ```sql
   CREATE DATABASE IF NOT EXISTS ayme_dev
     CHARACTER SET utf8mb4
     COLLATE utf8mb4_unicode_ci;

   CREATE USER IF NOT EXISTS 'ayme_app'@'127.0.0.1'
     IDENTIFIED BY 'TU_CLAVE_LOCAL_SEGURA';

   -- Privilegios mínimos recomendados para la aplicación en ejecución:
   GRANT SELECT, INSERT, UPDATE, DELETE ON ayme_dev.* TO 'ayme_app'@'127.0.0.1';
   -- Usa un usuario separado con privilegios DDL para aplicar db/migrations/*.sql.
   FLUSH PRIVILEGES;
   ```

2. Copia `.env.example` hacia `.env.local`:

   ```powershell
   Copy-Item .env.example .env.local
   ```

3. Edita `.env.local` con la contraseña real de `ayme_app` y un `INITIAL_ADMIN_SETUP_TOKEN` aleatorio de al menos 32 caracteres:

   ```env
   APP_ENV=development
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=ayme_app
   DB_PASSWORD=TU_CLAVE_LOCAL_SEGURA
   DB_NAME=ayme_dev
   DB_SSL=disable
   APP_TIMEZONE=America/Lima
   ```

---

## 3. Configuración cPanel y variables de entorno

Plantilla de referencia disponible en [.env.production.example](../.env.production.example):

- `NODE_ENV=production`
- `APP_ENV=production`
- `DB_HOST`:
  - **Recomendado cuando la app corre en el mismo hosting cPanel:** `127.0.0.1` (o `localhost`), de modo que el tráfico hacia MariaDB nunca salga a Internet.
  - **Solo si necesitas conectar desde otro servidor:** `51.195.88.200`.
- `DB_PORT=3306`
- `DB_USER=rometeus_ayme_app`
- `DB_PASSWORD`: configurada exclusivamente en el panel de **cPanel → Setup Node.js App → Environment variables**.
- `DB_NAME=rometeus_ayme_produccion`
- `DB_SSL`:
  - En conexiones remotas (`51.195.88.200`): debe ser `require`.
  - En conexiones locales dentro del mismo servidor (`127.0.0.1` / `localhost`) o mediante túnel SSH local (`127.0.0.1`): puede ser `disable`.
- `DB_SSL_CA` *(opcional)*: ruta a archivo `.pem` o contenido PEM de la autoridad certificadora si el servidor emplea certificado propio.

---

## 4. Conexión remota y consideraciones TLS

Durante la verificación manual desde Windows hacia `51.195.88.200:3306`, el cliente `mariadb` requirió `--skip-ssl` porque el puerto remoto del servidor cPanel actualmente no negocia TLS.

**Por qué la aplicación NO permite `ssl: false` silencioso en producción remota:**

- Una conexión remota sin cifrado transmite en texto plano credenciales de autenticación, datos de usuarios, clientes y pedidos a través de redes públicas.
- Por seguridad, [src/lib/db/config.ts](../src/lib/db/config.ts) **nunca** aplica `ssl: false` por defecto en `production`, y **bloquea** conexiones sin cifrar (`DB_SSL=disable`) cuando `DB_HOST` no es loopback (`127.0.0.1` / `localhost` / `::1`).

**Alternativas seguras cuando el servidor remoto no ofrece TLS en el puerto 3306:**

1. **Despliegue co-ubicado en el mismo servidor cPanel (opción recomendada):**
   Al ejecutar Next.js dentro del mismo servidor mediante Passenger / Node.js Application Manager con `DB_HOST=127.0.0.1` y `DB_SSL=disable`, la comunicación se realiza por loopback interno del servidor sin atravesar Internet.
2. **Túnel SSH cifrado (si el hosting habilita acceso SSH):**
   Reenvía el puerto local hacia el servidor MariaDB por SSH y conecta con `DB_HOST=127.0.0.1`, `DB_PORT=3307`, `DB_SSL=disable`:
   ```bash
   ssh -N -L 3307:127.0.0.1:3306 usuario_cpanel@51.195.88.200
   ```
3. **Habilitar TLS en MariaDB del hosting:**
   Solicitar al proveedor soporte TLS con certificado válido para `DB_SSL=require` (o CA privada con `DB_SSL_CA`).

---

## 5. Prueba de conexión (`scripts/db-check.mjs`)

El script verifica conexión, versión del servidor, base seleccionada, usuario autenticado, estado del cifrado TLS, número de tablas y migraciones aplicadas, sin imprimir nunca contraseñas ni cadenas de conexión.

- **Desarrollo local (`.env.local`):**
  ```bash
  npm run db:check
  ```
- **Producción (lectura, requiere variables de entorno definidas):**
  ```bash
  npm run db:check:prod
  ```
  *(Si realizas un diagnóstico de lectura puntual hacia `51.195.88.200` sin TLS previo a habilitar túnel/TLS, debes añadir explícitamente `--allow-insecure-remote` y `DB_SSL=disable`; el runtime web nunca habilita ese modo por defecto).*

---

## 6. Migraciones seguras (`scripts/db-migrate.mjs`)

Por protección, el ejecutor de migraciones **selecciona `development` por defecto** y **rechaza** aplicar cambios sobre `production` o sobre `51.195.88.200` / `rometeus_ayme_produccion` a menos que pases explícitamente ambas banderas de confirmación.

- **Consultar estado sin modificar tablas:**
  ```bash
  npm run db:status
  npm run db:status:prod
  ```
- **Aplicar migraciones en desarrollo local:**
  ```bash
  npm run db:migrate
  ```
- **Aplicar migraciones en producción (solo cuando lo autorices):**
  ```bash
  node scripts/db-migrate.mjs --env=production --confirm-production
  ```
  *(O importa `db/migrations/001_initial_schema.sql` y `db/migrations/002_seed_catalog_and_settings.sql` en orden desde phpMyAdmin en cPanel si no hay acceso remoto cifrado).*

---

## 7. Respaldo y recuperación

Consulta el procedimiento completo de `mariadb-dump`, exportación en cPanel y restauración en [backup-recovery.md](./backup-recovery.md).

---

## 8. Diferencias y compatibilidad entre MariaDB 12.3.4 (local) y 10.11.20 (producción)

Todo el esquema (`db/migrations/`) y las consultas (`src/lib/`) cumplen con **MariaDB 10.11.20** evitando características introducidas posteriormente en 11.x o 12.x:

1. **Valores `DEFAULT` en `DATETIME(3)`:** se utiliza `DEFAULT CURRENT_TIMESTAMP(3)` junto con `SET time_zone = '+00:00'` en la sesión y en la migración inicial, evitando discrepancias con funciones sin paréntesis en versiones 10.11.
2. **Bloqueos compartidos:** se emplea `LOCK IN SHARE MODE` (compatible con MariaDB 5.1+ y 10.11.20) en lugar de sintaxis `FOR SHARE` exclusiva de MySQL 8.
3. **JSON y restricciones:** `audit_logs.details` usa `LONGTEXT` con `CHECK (JSON_VALID(details))` (soportado desde MariaDB 10.2.3).
4. **Cotejo (`COLLATE`):** todas las tablas usan `utf8mb4_unicode_ci` (compatible universalmente en 10.11 y 12.3, evitando colaciones `uca1400` más recientes que podrían variar entre instalaciones).
5. **Zona horaria comercial (`America/Lima`):** no se usa `CONVERT_TZ(..., 'UTC', 'America/Lima')` porque en hostings compartidos cPanel las tablas `mysql.time_zone_name` suelen estar vacías; en su lugar las marcas temporales se guardan en UTC y la fecha comercial se calcula y persiste como `DATE` (`business_date`) en `America/Lima` (UTC-05:00 fijo).
6. **Pool y timeouts:** `mariadb` configurado con `connectionLimit: 5`, `acquireTimeout: 8000`, `connectTimeout: 8000`, `idleTimeout: 10000`, `multipleStatements: false` y `decimalAsNumber: false` para conservar exactitud decimal.
