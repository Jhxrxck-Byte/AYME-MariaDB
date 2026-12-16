# Guía de despliegue en cPanel (Node.js Application Manager / Passenger)

Esta guía está optimizada para el entorno compartido disponible:
- **Panel:** cPanel Jupiter 138 (sin acceso root ni Docker, sin asumir terminal SSH en el servidor)
- **Runtime:** Node.js `22.23.5` + Phusion Passenger
- **Base de datos:** MariaDB `10.11.20`
- **Recursos del plan:** ~1 GB almacenamiento, ~1 GB RAM, 100% CPU, 20 Entry Processes, 100 NPROC

## 1. Optimizaciones incluidas para hosting compartido

1. **Pool acotado (`connectionLimit: 5`):** evita agotar conexiones simultáneas o procesos de entrada en MariaDB y Passenger.
2. **Imágenes sin procesador en memoria (`images: { unoptimized: true }`):** evita que Sharp levante subprocesos pesados que puedan exceder el límite de 1 GB de RAM.
3. **Sin dependencia de módulos nativos C++:** las contraseñas usan `bcryptjs` en JavaScript puro y las consultas usan el conector oficial `mariadb`, evitando fallos de compilación (`node-gyp`) en cPanel.
4. **Archivo de arranque dedicado (`server.js`):** compatible con **Setup Node.js App** / Passenger.

## 2. Preparación de la base de datos antes del primer arranque

Para el detalle completo de entornos, seguridad TLS y compatibilidad MariaDB 10.11.20 / 12.3.4, consulta [database-setup.md](./database-setup.md).

Dado que el plan puede no tener terminal SSH habilitada en cPanel:

1. En cPanel, crea un usuario de **migraciones** (privilegios DDL temporales o `ALL PRIVILEGES`) para aplicar `db/migrations/*.sql`, y un usuario de **ejecución runtime** (`rometeus_ayme_app`) con privilegios mínimos (`SELECT, INSERT, UPDATE, DELETE`) sobre `rometeus_ayme_produccion`.
2. En tu máquina local (sin subir credenciales al repositorio), configura un archivo `.env.production.local` temporal o variables de entorno de sesión con:
   - `DB_HOST`
   - `DB_PORT=3306`
   - `DB_USER`
   - `DB_PASSWORD`
   - `DB_NAME`
   - `DB_SSL=disable` (o `require` si el proveedor provee certificado válido)
3. Verifica conexión y aplica las migraciones una sola vez desde tu equipo local:

   ```powershell
   node --env-file=.env.production.local scripts/db-check.mjs
   node --env-file=.env.production.local scripts/db-migrate.mjs --status
   node --env-file=.env.production.local scripts/db-migrate.mjs
   ```

   > **Alternativa sin acceso remoto:** también puedes importar `db/migrations/001_initial_schema.sql` y `db/migrations/002_seed_catalog_and_settings.sql` en orden desde **phpMyAdmin** en cPanel y registrar ambas versiones en `schema_migrations`.

## 3. Compilación y despliegue del código

1. En tu equipo o en el flujo de compilación previo al despliegue, genera el build de producción:

   ```bash
   npm ci
   npm run build
   ```

2. Sube el proyecto al directorio de la aplicación en cPanel (mediante **Git Version Control** de cPanel o paquete comprimido), incluyendo:
   - `src/`, `public/`, `db/`, `scripts/`
   - `package.json`, `package-lock.json`, `next.config.ts`, `postcss.config.mjs`, `tsconfig.json`, `server.js`
   - `.next/` (si cPanel no cuenta con suficiente RAM para ejecutar `next build` en el servidor, sube la carpeta `.next` compilada desde una máquina Linux/compatible o ejecuta `npm run build` si el proveedor lo permite).
3. En **cPanel → Setup Node.js App**:
   - **Node.js version:** `22.23.5` (o `22.x`).
   - **Application mode:** `Production`.
   - **Application root:** ruta de tu carpeta `ayme-mariadb`.
   - **Application URL:** tu dominio o subdominio configurado.
   - **Application startup file:** `server.js`.
4. En la sección **Environment variables** de la aplicación Node.js en cPanel, define:
   - `NODE_ENV=production`
   - `npm_config_omit=dev` *(evita instalar `eslint`, `typescript`, `vitest`, `tailwindcss` y `@types/*` en `nodevenv`, ahorrando cientos de MB)*
   - `APP_ORIGIN=https://tudominio.com`
   - `DB_HOST=127.0.0.1` *(conexión interna segura dentro del servidor cPanel)*
   - `DB_PORT=3306`
   - `DB_USER=rometeus_ayme_app` *(usuario runtime de mínimos privilegios)*
   - `DB_PASSWORD`
   - `DB_NAME=rometeus_ayme_produccion`
   - `DB_SSL=disable` *(permitido solo para `127.0.0.1`; nunca usar `DB_SSL=disable` hacia hosts remotos)*
   - `APP_TIMEZONE=America/Lima`
   - `INITIAL_ADMIN_SETUP_TOKEN` (token aleatorio de 32+ caracteres solo para la creación inicial)
5. Ejecuta **Run NPM Install** en la UI de cPanel (si subiste código fuente sin `node_modules`) y presiona **Restart**.
6. *(Opcional para ahorrar cuota)* En **Administrador de archivos → Mostrar archivos ocultos**, elimina `~/.npm/_cacache` tras instalar dependencias y nunca subas `.next/cache` (`~55 MB`). Si compilas con `output: "standalone"` en Linux x64, puedes copiar `public/` y `.next/static/` dentro de `.next/standalone/` para evitar `nodevenv` pesado.

## 4. Inicialización del primer administrador y verificación post-despliegue

1. Verifica `https://tudominio.com/api/health` → debe responder `{"ok":true,"database":"mariadb","status":"connected"}`.
2. Abre `https://tudominio.com/admin/initialize` y crea la primera cuenta de Administrador con una contraseña segura (12 a 128 caracteres) y el `INITIAL_ADMIN_SETUP_TOKEN`.
3. **Importante:** regresa a cPanel → Setup Node.js App → **Environment variables**, elimina `INITIAL_ADMIN_SETUP_TOKEN` y reinicia la aplicación (`Restart`).
4. Crea las cuentas operativas de **Atención / Caja** y **Cocina** desde `/admin/usuarios`.
