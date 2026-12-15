-- AYME Broaster · Esquema relacional inicial para MariaDB 10.11.20+
-- Motor: InnoDB · Codificación: utf8mb4_unicode_ci · Importes: DECIMAL
-- Fechas almacenadas en UTC (DATETIME(3)) y fechas comerciales explícitas en America/Lima (DATE).

SET time_zone = '+00:00';

CREATE TABLE roles (
  id VARCHAR(40) NOT NULL PRIMARY KEY,
  label VARCHAR(80) NOT NULL,
  description VARCHAR(240) NOT NULL DEFAULT '',
  CONSTRAINT chk_roles_id CHECK (id IN ('administrator', 'attendant', 'kitchen'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE permissions (
  id VARCHAR(80) NOT NULL PRIMARY KEY,
  module_id VARCHAR(40) NOT NULL,
  label VARCHAR(120) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE role_permissions (
  role_id VARCHAR(40) NOT NULL,
  permission_id VARCHAR(80) NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_role_permissions_role FOREIGN KEY (role_id) REFERENCES roles(id) ON UPDATE RESTRICT ON DELETE CASCADE,
  CONSTRAINT fk_role_permissions_permission FOREIGN KEY (permission_id) REFERENCES permissions(id) ON UPDATE RESTRICT ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO roles (id, label, description) VALUES
  ('administrator', 'Administrador', 'Acceso completo a operaciones, catálogo, inventario, reportes, usuarios y configuración.'),
  ('attendant', 'Atención / Caja', 'Gestión de pedidos, caja, cobros, consulta de ventas y consulta de productos.'),
  ('kitchen', 'Cocina', 'Comandera exclusiva de preparación de pedidos sin información financiera.');

INSERT INTO permissions (id, module_id, label) VALUES
  ('dashboard:view', 'dashboard', 'Ver resumen ejecutivo'),
  ('orders:view', 'orders', 'Consultar pedidos'),
  ('orders:create', 'orders', 'Registrar pedidos en atención'),
  ('orders:manage', 'orders', 'Gestionar estados y edición de pedidos'),
  ('kitchen:view', 'kitchen', 'Ver comandera de cocina'),
  ('kitchen:advance', 'kitchen', 'Avanzar estados de preparación en cocina'),
  ('cash:view', 'cash', 'Ver interfaz de caja y cierre diario'),
  ('cash:collect', 'cash', 'Registrar cobros de pedidos'),
  ('sales:view', 'sales', 'Consultar historial de ventas'),
  ('products:view', 'products', 'Consultar catálogo de productos y precios'),
  ('products:manage', 'products', 'Crear, editar y pausar productos o adicionales'),
  ('inventory:view', 'inventory', 'Consultar inventario y movimientos'),
  ('inventory:manage', 'inventory', 'Registrar artículos y movimientos de inventario'),
  ('reports:view', 'reports', 'Consultar reportes y cierres diarios'),
  ('users:view', 'users', 'Consultar usuarios y roles'),
  ('users:manage', 'users', 'Crear, editar y desactivar usuarios'),
  ('settings:view', 'settings', 'Consultar configuración del negocio'),
  ('settings:manage', 'settings', 'Actualizar configuración del negocio');

INSERT INTO role_permissions (role_id, permission_id) VALUES
  ('administrator', 'dashboard:view'),
  ('administrator', 'orders:view'),
  ('administrator', 'orders:create'),
  ('administrator', 'orders:manage'),
  ('administrator', 'kitchen:view'),
  ('administrator', 'kitchen:advance'),
  ('administrator', 'cash:view'),
  ('administrator', 'cash:collect'),
  ('administrator', 'sales:view'),
  ('administrator', 'products:view'),
  ('administrator', 'products:manage'),
  ('administrator', 'inventory:view'),
  ('administrator', 'inventory:manage'),
  ('administrator', 'reports:view'),
  ('administrator', 'users:view'),
  ('administrator', 'users:manage'),
  ('administrator', 'settings:view'),
  ('administrator', 'settings:manage'),
  ('attendant', 'orders:view'),
  ('attendant', 'orders:create'),
  ('attendant', 'orders:manage'),
  ('attendant', 'cash:view'),
  ('attendant', 'cash:collect'),
  ('attendant', 'sales:view'),
  ('attendant', 'products:view'),
  ('kitchen', 'kitchen:view'),
  ('kitchen', 'kitchen:advance');

CREATE TABLE users (
  id CHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role_id VARCHAR(40) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role_active (role_id, is_active),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_users_name_len CHECK (CHAR_LENGTH(TRIM(name)) BETWEEN 2 AND 120),
  CONSTRAINT chk_users_email_len CHECK (CHAR_LENGTH(TRIM(email)) BETWEEN 3 AND 254)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_sessions (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_seen_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_user_sessions_token (token_hash),
  KEY idx_user_sessions_user_expiry (user_id, expires_at),
  KEY idx_user_sessions_expiry (expires_at),
  CONSTRAINT fk_user_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT chk_user_sessions_expiry CHECK (expires_at > created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE auth_login_attempts (
  attempt_key CHAR(64) NOT NULL PRIMARY KEY,
  failed_count INT UNSIGNED NOT NULL DEFAULT 0,
  window_started_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  locked_until DATETIME(3) NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_auth_attempts_updated (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE categories (
  id VARCHAR(60) NOT NULL PRIMARY KEY,
  label VARCHAR(80) NOT NULL,
  slug VARCHAR(80) NOT NULL,
  description VARCHAR(300) NOT NULL DEFAULT '',
  includes_note VARCHAR(300) NOT NULL DEFAULT '',
  position INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_categories_slug (slug),
  KEY idx_categories_active_pos (is_active, position)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE products (
  id VARCHAR(80) NOT NULL PRIMARY KEY,
  category_id VARCHAR(60) NOT NULL,
  name VARCHAR(160) NOT NULL,
  description VARCHAR(1000) NOT NULL DEFAULT '',
  price DECIMAL(12, 2) NOT NULL,
  image_url VARCHAR(300) NOT NULL DEFAULT '',
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_products_cat_avail_sort (category_id, is_available, sort_order, name),
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_products_name CHECK (CHAR_LENGTH(TRIM(name)) BETWEEN 1 AND 160),
  CONSTRAINT chk_products_price CHECK (price >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE product_price_history (
  id CHAR(36) NOT NULL PRIMARY KEY,
  product_id VARCHAR(80) NOT NULL,
  previous_price DECIMAL(12, 2) NOT NULL,
  new_price DECIMAL(12, 2) NOT NULL,
  changed_by CHAR(36) NULL,
  changed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_price_history_prod_date (product_id, changed_at),
  CONSTRAINT fk_price_history_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT,
  CONSTRAINT fk_price_history_user FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_price_history_prev CHECK (previous_price >= 0),
  CONSTRAINT chk_price_history_new CHECK (new_price >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE addons (
  id VARCHAR(80) NOT NULL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  addon_type VARCHAR(20) NOT NULL,
  price DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_addons_type_avail (addon_type, is_available, sort_order, name),
  CONSTRAINT chk_addons_type CHECK (addon_type IN ('cream', 'extra')),
  CONSTRAINT chk_addons_price CHECK (price >= 0),
  CONSTRAINT chk_addons_name CHECK (CHAR_LENGTH(TRIM(name)) BETWEEN 1 AND 120)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE order_statuses (
  code VARCHAR(24) NOT NULL PRIMARY KEY,
  label VARCHAR(60) NOT NULL,
  sort_order TINYINT UNSIGNED NOT NULL,
  is_terminal TINYINT(1) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO order_statuses (code, label, sort_order, is_terminal) VALUES
  ('pending', 'Pendiente', 1, 0),
  ('confirmed', 'Confirmado', 2, 0),
  ('preparing', 'En preparación', 3, 0),
  ('ready', 'Listo', 4, 0),
  ('delivered', 'Entregado', 5, 1),
  ('cancelled', 'Cancelado', 6, 1);

CREATE TABLE cash_registers (
  id CHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT chk_cash_registers_name CHECK (CHAR_LENGTH(TRIM(name)) BETWEEN 1 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO cash_registers (id, name, is_active) VALUES
  ('00000000-0000-4000-8000-000000000001', 'Caja Principal AYME', 1);

CREATE TABLE orders (
  id CHAR(36) NOT NULL PRIMARY KEY,
  order_number BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_name VARCHAR(120) NOT NULL,
  channel VARCHAR(20) NOT NULL,
  fulfillment_mode VARCHAR(20) NOT NULL,
  status_code VARCHAR(24) NOT NULL DEFAULT 'pending',
  observations VARCHAR(1000) NOT NULL DEFAULT '',
  subtotal DECIMAL(12, 2) NOT NULL,
  addons_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  total DECIMAL(12, 2) NOT NULL,
  business_date DATE NOT NULL,
  created_by CHAR(36) NULL,
  idempotency_key VARCHAR(100) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_orders_number (order_number),
  UNIQUE KEY uq_orders_idempotency (idempotency_key),
  KEY idx_orders_status_created (status_code, created_at),
  KEY idx_orders_created (created_at),
  KEY idx_orders_business_date (business_date, status_code),
  KEY idx_orders_channel_created (channel, created_at),
  KEY idx_orders_customer (customer_name),
  CONSTRAINT fk_orders_status FOREIGN KEY (status_code) REFERENCES order_statuses(code) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_orders_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_orders_customer CHECK (CHAR_LENGTH(TRIM(customer_name)) BETWEEN 1 AND 120),
  CONSTRAINT chk_orders_channel CHECK (channel IN ('presencial', 'whatsapp', 'telefono', 'web')),
  CONSTRAINT chk_orders_fulfillment CHECK (fulfillment_mode IN ('at_restaurant', 'pickup')),
  CONSTRAINT chk_orders_subtotal CHECK (subtotal >= 0),
  CONSTRAINT chk_orders_addons_total CHECK (addons_total >= 0),
  CONSTRAINT chk_orders_total CHECK (total >= 0 AND total = subtotal + addons_total)
) ENGINE=InnoDB AUTO_INCREMENT=1001 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE order_items (
  id CHAR(36) NOT NULL PRIMARY KEY,
  order_id CHAR(36) NOT NULL,
  product_id VARCHAR(80) NOT NULL,
  category_id VARCHAR(60) NOT NULL,
  product_name VARCHAR(160) NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  unit_price DECIMAL(12, 2) NOT NULL,
  line_total DECIMAL(14, 2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
  KEY idx_order_items_order (order_id),
  KEY idx_order_items_product (product_id),
  KEY idx_order_items_category (category_id),
  CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_order_items_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT,
  CONSTRAINT fk_order_items_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
  CONSTRAINT chk_order_items_qty CHECK (quantity BETWEEN 1 AND 999),
  CONSTRAINT chk_order_items_price CHECK (unit_price >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE order_addons (
  id CHAR(36) NOT NULL PRIMARY KEY,
  order_id CHAR(36) NOT NULL,
  addon_id VARCHAR(80) NOT NULL,
  addon_name VARCHAR(120) NOT NULL,
  addon_type VARCHAR(20) NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  unit_price DECIMAL(12, 2) NOT NULL,
  line_total DECIMAL(14, 2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
  KEY idx_order_addons_order (order_id),
  KEY idx_order_addons_addon (addon_id),
  CONSTRAINT fk_order_addons_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_order_addons_addon FOREIGN KEY (addon_id) REFERENCES addons(id) ON DELETE RESTRICT,
  CONSTRAINT chk_order_addons_type CHECK (addon_type IN ('cream', 'extra')),
  CONSTRAINT chk_order_addons_qty CHECK (quantity BETWEEN 1 AND 999),
  CONSTRAINT chk_order_addons_price CHECK (unit_price >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE order_status_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id CHAR(36) NOT NULL,
  previous_status VARCHAR(24) NULL,
  new_status VARCHAR(24) NOT NULL,
  changed_by CHAR(36) NULL,
  note VARCHAR(300) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_order_status_history_order (order_id, created_at, id),
  CONSTRAINT fk_status_history_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_status_history_prev FOREIGN KEY (previous_status) REFERENCES order_statuses(code) ON DELETE RESTRICT,
  CONSTRAINT fk_status_history_new FOREIGN KEY (new_status) REFERENCES order_statuses(code) ON DELETE RESTRICT,
  CONSTRAINT fk_status_history_user FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE payments (
  id CHAR(36) NOT NULL PRIMARY KEY,
  order_id CHAR(36) NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  method VARCHAR(20) NOT NULL,
  reference VARCHAR(160) NULL,
  received_by CHAR(36) NULL,
  business_date DATE NOT NULL,
  idempotency_key VARCHAR(100) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_payments_order (order_id),
  UNIQUE KEY uq_payments_idempotency (idempotency_key),
  KEY idx_payments_business_date (business_date, method),
  KEY idx_payments_created (created_at),
  CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT,
  CONSTRAINT fk_payments_user FOREIGN KEY (received_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_payments_amount CHECK (amount > 0),
  CONSTRAINT chk_payments_method CHECK (method IN ('cash', 'yape', 'plin', 'transfer', 'other'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sales (
  id CHAR(36) NOT NULL PRIMARY KEY,
  order_id CHAR(36) NOT NULL,
  payment_id CHAR(36) NOT NULL,
  order_number BIGINT UNSIGNED NOT NULL,
  subtotal DECIMAL(12, 2) NOT NULL,
  addons_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  total DECIMAL(12, 2) NOT NULL,
  payment_method VARCHAR(20) NOT NULL,
  cashier_id CHAR(36) NULL,
  business_date DATE NOT NULL,
  sold_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_sales_order (order_id),
  UNIQUE KEY uq_sales_payment (payment_id),
  KEY idx_sales_business_date (business_date, payment_method),
  KEY idx_sales_sold_at (sold_at),
  CONSTRAINT fk_sales_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sales_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE RESTRICT,
  CONSTRAINT fk_sales_cashier FOREIGN KEY (cashier_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_sales_method CHECK (payment_method IN ('cash', 'yape', 'plin', 'transfer', 'other')),
  CONSTRAINT chk_sales_total CHECK (total > 0 AND total = subtotal + addons_total)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE cash_register_movements (
  id CHAR(36) NOT NULL PRIMARY KEY,
  cash_register_id CHAR(36) NOT NULL,
  payment_id CHAR(36) NOT NULL,
  movement_type VARCHAR(24) NOT NULL DEFAULT 'sale_payment',
  amount DECIMAL(12, 2) NOT NULL,
  method VARCHAR(20) NOT NULL,
  business_date DATE NOT NULL,
  recorded_by CHAR(36) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_cash_movements_payment (payment_id),
  KEY idx_cash_movements_reg_date (cash_register_id, business_date, created_at),
  CONSTRAINT fk_cash_movements_reg FOREIGN KEY (cash_register_id) REFERENCES cash_registers(id) ON DELETE RESTRICT,
  CONSTRAINT fk_cash_movements_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE RESTRICT,
  CONSTRAINT fk_cash_movements_user FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_cash_movements_type CHECK (movement_type = 'sale_payment'),
  CONSTRAINT chk_cash_movements_amount CHECK (amount > 0),
  CONSTRAINT chk_cash_movements_method CHECK (method IN ('cash', 'yape', 'plin', 'transfer', 'other'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE inventory_items (
  id CHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT '',
  unit VARCHAR(32) NOT NULL,
  on_hand DECIMAL(12, 3) NOT NULL DEFAULT 0.000,
  minimum_stock DECIMAL(12, 3) NOT NULL DEFAULT 0.000,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_inventory_active_name (is_active, name),
  CONSTRAINT chk_inventory_name CHECK (CHAR_LENGTH(TRIM(name)) BETWEEN 1 AND 160),
  CONSTRAINT chk_inventory_unit CHECK (CHAR_LENGTH(TRIM(unit)) BETWEEN 1 AND 32),
  CONSTRAINT chk_inventory_on_hand CHECK (on_hand >= 0),
  CONSTRAINT chk_inventory_min CHECK (minimum_stock >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE inventory_movements (
  id CHAR(36) NOT NULL PRIMARY KEY,
  item_id CHAR(36) NOT NULL,
  movement_type VARCHAR(20) NOT NULL,
  quantity_delta DECIMAL(12, 3) NOT NULL,
  resulting_on_hand DECIMAL(12, 3) NOT NULL,
  note VARCHAR(500) NOT NULL DEFAULT '',
  recorded_by CHAR(36) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_inventory_mov_item_date (item_id, created_at),
  CONSTRAINT fk_inventory_mov_item FOREIGN KEY (item_id) REFERENCES inventory_items(id) ON DELETE RESTRICT,
  CONSTRAINT fk_inventory_mov_user FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_inventory_mov_type CHECK (movement_type IN ('entry', 'exit', 'adjustment')),
  CONSTRAINT chk_inventory_mov_delta CHECK (quantity_delta <> 0),
  CONSTRAINT chk_inventory_mov_sign CHECK (
    (movement_type = 'entry' AND quantity_delta > 0) OR
    (movement_type = 'exit' AND quantity_delta < 0) OR
    movement_type = 'adjustment'
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE daily_closings (
  id CHAR(36) NOT NULL PRIMARY KEY,
  business_date DATE NOT NULL,
  orders_total INT UNSIGNED NOT NULL DEFAULT 0,
  orders_cancelled INT UNSIGNED NOT NULL DEFAULT 0,
  orders_delivered INT UNSIGNED NOT NULL DEFAULT 0,
  sales_count INT UNSIGNED NOT NULL DEFAULT 0,
  gross_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  cash_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  yape_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  plin_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  transfer_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  other_total DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  notes VARCHAR(500) NOT NULL DEFAULT '',
  closed_by CHAR(36) NULL,
  closed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_daily_closings_date (business_date),
  CONSTRAINT fk_daily_closings_user FOREIGN KEY (closed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE business_settings (
  id TINYINT NOT NULL PRIMARY KEY,
  name VARCHAR(120) NOT NULL DEFAULT 'AYME Broaster',
  phone VARCHAR(40) NOT NULL DEFAULT '955 362 234',
  whatsapp_number VARCHAR(20) NOT NULL DEFAULT '51955362234',
  address VARCHAR(240) NOT NULL DEFAULT '',
  hours VARCHAR(160) NOT NULL DEFAULT '',
  maps_url VARCHAR(500) NOT NULL DEFAULT '',
  currency CHAR(3) NOT NULL DEFAULT 'PEN',
  updated_by CHAR(36) NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT chk_business_settings_id CHECK (id = 1),
  CONSTRAINT chk_business_settings_currency CHECK (currency = 'PEN'),
  CONSTRAINT fk_business_settings_user FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  actor_user_id CHAR(36) NULL,
  action VARCHAR(120) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id VARCHAR(120) NULL,
  details LONGTEXT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_audit_entity_date (entity_type, entity_id, created_at),
  KEY idx_audit_actor_date (actor_user_id, created_at),
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_audit_details_json CHECK (JSON_VALID(details))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE operation_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  actor_user_id CHAR(36) NULL,
  module_id VARCHAR(40) NOT NULL,
  operation_type VARCHAR(80) NOT NULL,
  title VARCHAR(160) NOT NULL,
  summary VARCHAR(300) NOT NULL DEFAULT '',
  tone VARCHAR(16) NOT NULL DEFAULT 'wine',
  reference_id VARCHAR(120) NULL,
  business_date DATE NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_op_history_date (business_date, created_at),
  KEY idx_op_history_module (module_id, created_at),
  CONSTRAINT fk_op_history_actor FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_op_history_tone CHECK (tone IN ('wine', 'gold', 'green', 'muted'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
