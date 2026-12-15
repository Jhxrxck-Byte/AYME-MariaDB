# Procedimiento de respaldo y recuperación (MariaDB)

## 1. Qué respaldar

1. **Base de datos MariaDB completa:** contiene usuarios, sesiones, catálogo, historial de precios, pedidos, ventas, pagos, inventario, cierres diarios y auditoría.
2. **Variables de entorno de cPanel** (en gestor seguro de secretos, nunca en Git).
3. **Archivos multimedia personalizados** si se agregan nuevas fotografías en `public/images/products/`.

## 2. Respaldo lógico de MariaDB

### Opción A — Desde cPanel (sin terminal)
1. Ingresa a **cPanel → Backup** → *Download a MariaDB/MySQL Database Backup* y descarga el archivo `.sql.gz` de `rometeus_ayme_produccion`.
2. Alternativamente, en **phpMyAdmin**, selecciona `rometeus_ayme_produccion` → pestaña **Export** → método **Custom** → incluye estructura + datos, triggers y transacciones (`Add DROP TABLE`, `Single transaction` para InnoDB).

### Opción B — Desde línea de comandos (`mariadb-dump`)

```bash
mariadb-dump \
  --host="$DB_HOST" \
  --port="${DB_PORT:-3306}" \
  --user="$DB_USER" \
  --password \
  --single-transaction \
  --quick \
  --routines \
  --triggers \
  --default-character-set=utf8mb4 \
  "$DB_NAME" > "ayme_backup_$(date +%Y%m%d_%H%M%S).sql"
```

## 3. Frecuencia recomendada

- **Diario automático:** respaldar después del cierre comercial (después de la 1:30 a. m. hora `America/Lima`).
- **Previo a cambios:** respaldo obligatorio antes de ejecutar cualquier nueva migración `db/migrations/*.sql` o actualización de la app.

## 4. Procedimiento de recuperación

1. **Detén temporalmente la app Node.js** en cPanel (*Stop App*) para evitar escrituras durante la restauración.
2. **Verifica integridad del archivo de respaldo** y restaura en una base de pruebas o sobre la base objetivo:

   ```bash
   mariadb \
     --host="$DB_HOST" \
     --port="${DB_PORT:-3306}" \
     --user="$DB_USER" \
     --password \
     --default-character-set=utf8mb4 \
     "$DB_NAME" < ayme_backup_YYYYMMDD_HHMMSS.sql
   ```

   *(O mediante **cPanel → Backup → Restore a MySQL Database** / **phpMyAdmin → Import**).*
3. **Valida el estado post-restauración:**

   ```bash
   npm run db:check
   npm run db:status
   ```

4. **Reinicia la aplicación** en cPanel (*Start App*) y verifica `/api/health`, `/pedido` y `/admin/login`.
