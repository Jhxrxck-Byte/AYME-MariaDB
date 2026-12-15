# Modelo de datos MariaDB (`db/migrations/`)

El esquema de **AYME** está diseñado desde cero para **MariaDB 10.11.20** utilizando exclusivamente motor **InnoDB**, codificación **`utf8mb4_unicode_ci`**, importes **`DECIMAL(12, 2)`**, existencias **`DECIMAL(12, 3)`**, marcas temporales en **UTC (`DATETIME(3)`)** y fecha comercial explícita en **`America/Lima` (`DATE`)**.

## Migraciones disponibles

1. `001_initial_schema.sql`: crea todas las tablas, restricciones `CHECK`, llaves foráneas, índices, catálogo base de roles/permisos y estados de pedidos.
2. `002_seed_catalog_and_settings.sql`: registra las 3 categorías (`broaster`, `hamburguesas`, `complementos`), los 23 productos oficiales, las 7 cremas y 3 adicionales extra, y la fila inicial de `business_settings`.

El ejecutor `scripts/db-migrate.mjs` adquiere un bloqueo consultivo `GET_LOCK('ayme:schema_migrations', 15)`, valida el checksum SHA-256 en `schema_migrations`, impide ejecuciones duplicadas o alteraciones silenciosas y ofrece `npm run db:status` para inspección.

## Diagrama relacional

```mermaid
erDiagram
  roles ||--o{ role_permissions : grants
  permissions ||--o{ role_permissions : defines
  roles ||--o{ users : assigns
  users ||--o{ user_sessions : owns
  categories ||--o{ products : groups
  products ||--o{ product_price_history : logs
  order_statuses ||--o{ orders : enforces
  orders ||--|{ order_items : contains
  orders ||--o{ order_addons : includes
  addons ||--o{ order_addons : references
  orders ||--o{ order_status_history : tracks
  orders ||--o| payments : receives
  payments ||--|| sales : generates
  cash_registers ||--o{ cash_register_movements : records
  payments ||--|| cash_register_movements : posts
  inventory_items ||--o{ inventory_movements : tracks
  users ||--o{ daily_closings : confirms
  users ||--o{ audit_logs : performs
  users ||--o{ operation_history : records
```

## Reglas de integridad implementadas en MariaDB

- **Precios calculados en servidor:** `orders.subtotal`, `orders.addons_total` y `orders.total` se calculan dentro de una transacción InnoDB leyendo los precios vigentes de `products` y `addons` (`LOCK IN SHARE MODE`), con restricción `CHECK (total = subtotal + addons_total)`.
- **Idempotencia y anti-duplicados:** `orders.idempotency_key` y `payments.idempotency_key` tienen índice `UNIQUE`. Además, `payments.order_id` y `sales.order_id` son `UNIQUE`, evitando cobros duplicados incluso bajo concurrencia.
- **Aislamiento de Cocina:** `loadKitchenOrders()` consulta exclusivamente `orders.id`, `order_number`, `customer_name`, `channel`, `fulfillment_mode`, `created_at`, `status_code`, `observations`, `order_items.product_name/quantity` y `order_addons.addon_name/type/quantity`. Ningún importe o precio viaja al cliente de Cocina.
- **Protección del último administrador:** `saveUser` y `setUserActive` bloquean las filas de administradores activos (`FOR UPDATE`) e impiden desactivar o degradar al último administrador activo.
- **Zona horaria comercial `America/Lima`:** Todas las fechas `DATETIME(3)` se guardan en UTC y los reportes/cierres operan con `business_date` en `America/Lima` (UTC-05:00 fijo, sin depender de tablas `mysql.time_zone_name` del servidor compartido).
