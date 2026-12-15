# AYME Broaster · Plataforma Web y Operaciones (MariaDB)

Implementación completa y desde cero de **AYME Broaster** (*«Barriga llena, corazón contento»*), construida exclusivamente sobre **MariaDB 10.11+** con **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS 4**, **GSAP + ScrollTrigger**, **Zod**, **bcryptjs** y **Vitest**.

## Arquitectura principal

- **Sitio público:**
  - `/` — Portada interactiva (secuencia de carta 120 frames con GSAP ScrollTrigger), presentación de AYME, categorías, productos destacados, horarios, mapa/ubicación y acceso directo a pedidos y WhatsApp (`955 362 234`).
  - `/broaster`, `/hamburguesas`, `/complementos` — Páginas por categoría con secuencias visuales ScrollTrigger y precios sincronizados desde MariaDB.
  - `/pedido` — Sistema de pedidos en línea (**Recojo en tienda**) con validación server-side, cálculo de totales en MariaDB, protección de idempotencia y botón de envío del detalle confirmado por WhatsApp.
- **Panel administrativo y operativo (`/admin`):**
  - `/admin` — Resumen ejecutivo diario (solo `administrator`).
  - `/admin/pedidos` — Gestión de pedidos, detalle e historial de estados (`administrator`, `attendant`).
  - `/admin/caja` — Interfaz de Atención / Caja de 3 columnas optimizada para tablets, cola FIFO, catálogo, adicionales, cobro único por total exacto y cierre diario (`administrator`, `attendant`).
  - `/admin/cocina` — Comandera en tiempo real de 3 columnas optimizada para tablets, sin precios ni importes financieros (`administrator`, `kitchen`).
  - `/admin/ventas` — Historial de ventas pagadas y exportación CSV (`administrator`, `attendant`).
  - `/admin/productos` — Gestión de productos, precios, disponibilidad y adicionales (`administrator`) y consulta de solo lectura (`attendant`).
  - `/admin/inventario` — Control manual de existencias y movimientos (`administrator`).
  - `/admin/reportes` — Reportes por rango de fechas en `America/Lima`, métodos de pago, productos y categorías (`administrator`).
  - `/admin/usuarios` — Gestión de cuentas, roles y permisos (`administrator`).
  - `/admin/configuracion` — Datos comerciales del negocio (`administrator`).

## Requisitos técnicos

- Node.js `>= 22.0.0` (compatible con Node.js `22.23.5` en cPanel)
- MariaDB `10.11.20` (motor InnoDB, `utf8mb4_unicode_ci`)

## Inicio rápido en desarrollo local

1. Copia `.env.example` a `.env.local` y completa los datos de tu base MariaDB local o de pruebas:

   ```bash
   cp .env.example .env.local
   ```

2. Instala dependencias y verifica la base de datos:

   ```bash
   npm install
   npm run db:check
   npm run db:status
   npm run db:migrate
   ```

3. Ejecuta las validaciones y el servidor de desarrollo:

   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run dev
   ```

4. Abre `/admin/initialize` para crear el primer usuario **Administrador** utilizando el valor privado de `INITIAL_ADMIN_SETUP_TOKEN`. Después de crearlo, retira o vacía `INITIAL_ADMIN_SETUP_TOKEN` del entorno.

## Documentación adicional

- [Configuración de base de datos MariaDB (Local y cPanel)](./docs/database-setup.md)
- [Modelo de datos MariaDB](./docs/data-model.md)
- [Guía de despliegue en cPanel (Passenger / Node.js)](./docs/cpanel-deployment.md)
- [Procedimiento de respaldo y recuperación](./docs/backup-recovery.md)
