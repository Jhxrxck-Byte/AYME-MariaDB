-- Migración de endurecimiento de seguridad para MariaDB 10.11.20+
-- Agrega el permiso granular cash:close exclusivo del rol administrator.

INSERT IGNORE INTO permissions (id, module_id, label) VALUES
  ('cash:close', 'reports', 'Confirmar cierre diario de caja');

INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES
  ('administrator', 'cash:close');
