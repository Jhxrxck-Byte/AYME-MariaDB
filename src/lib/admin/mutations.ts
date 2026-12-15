import "server-only";
import { randomUUID } from "node:crypto";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { recordAuditAndOperation } from "@/lib/audit/logger";
import { hashPassword, isPasswordAllowed } from "@/lib/auth/password";
import { inTransaction, type DbClient } from "@/lib/db/pool";
import { DomainError } from "@/lib/errors";
import { centsToMoney, moneyToCents } from "@/lib/finance/money";
import { SLUG_ID_PATTERN, UUID_PATTERN } from "@/lib/orders/validation";
import { limaDateKey, limaRangeToUtcBounds } from "@/lib/time/lima";
import type { AddonType, AdminRole, RestaurantSettings } from "@/types/admin";

const productSchema = z.object({
  name: z.string().trim().min(1, "Indica el nombre del producto.").max(160),
  description: z.string().trim().max(1000).default(""),
  categoryId: z.enum(["broaster", "hamburguesas", "complementos"]),
  price: z.union([z.number(), z.string()]),
  image: z
    .string()
    .trim()
    .regex(
      /^\/images\/products\/[a-zA-Z0-9_/-]+\.(?:jpg|jpeg|png|webp)$/,
      "La ruta de imagen debe pertenecer a /images/products/.",
    ),
  available: z.boolean(),
  featured: z.boolean().optional().default(false),
});

const addonSchema = z.object({
  name: z.string().trim().min(1, "Indica el nombre del adicional.").max(120),
  type: z.enum(["cream", "extra"]),
  price: z.union([z.number(), z.string()]),
  available: z.boolean(),
});

const inventoryItemSchema = z.object({
  name: z.string().trim().min(1, "Indica el nombre del artículo.").max(160),
  category: z.string().trim().max(80).default(""),
  unit: z.string().trim().min(1, "Indica la unidad de medida.").max(32),
  minimum: z.coerce.number().min(0).max(1_000_000),
});

const inventoryMovementSchema = z.object({
  itemId: z.string().regex(UUID_PATTERN, "Artículo de inventario no válido."),
  type: z.enum(["entry", "exit", "adjustment"]),
  quantity: z.coerce.number().gt(0, "La cantidad debe ser mayor que cero.").max(1_000_000),
  note: z.string().trim().max(500).default(""),
});

const userSchema = z.object({
  name: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres.").max(120),
  email: z.string().trim().toLowerCase().email("Correo electrónico no válido.").max(254),
  role: z.enum(["administrator", "attendant", "kitchen"]),
  active: z.boolean().default(true),
  password: z.string().optional(),
});

const settingsSchema = z.object({
  name: z.string().trim().min(1, "El nombre comercial es obligatorio.").max(120),
  phone: z.string().trim().max(40).default(""),
  whatsappNumber: z
    .string()
    .trim()
    .regex(/^\d{8,15}$/, "Número de WhatsApp inválido (solo dígitos con código de país).")
    .default("51955362234"),
  address: z.string().trim().max(240).default(""),
  hours: z.string().trim().max(160).default(""),
  mapsUrl: z.string().trim().max(500).default(""),
  currency: z.literal("PEN").default("PEN"),
});

function invalidatePublicCatalogCache() {
  if (process.env.VITEST) return;
  try {
    revalidateTag("ayme-catalog", "max");
  } catch {
    // Fuera de contexto de request Next.js (p. ej. scripts), no es necesario invalidar.
  }
}

function createSlugId(prefix: string, name: string) {
  const slug = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
  return `${prefix ? `${prefix}-` : ""}${slug || "item"}-${randomUUID().slice(0, 6)}`;
}

export async function saveProduct(
  rawInput: unknown,
  actorId: string,
  existingId?: string,
) {
  const parsed = productSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new DomainError(
      parsed.error.issues[0]?.message || "Revisa los datos del producto.",
      400,
    );
  }
  if (existingId && !SLUG_ID_PATTERN.test(existingId)) {
    throw new DomainError("Identificador de producto no válido.", 400);
  }

  let priceCents: number;
  try {
    priceCents = moneyToCents(parsed.data.price);
  } catch {
    throw new DomainError("Precio no válido.", 400);
  }
  if (priceCents <= 0) {
    throw new DomainError("El precio del producto debe ser mayor a cero.", 400);
  }

  const productId = existingId ?? createSlugId("", parsed.data.name);

  await inTransaction(async (client) => {
    const categories = await client.query<{ id: string }>(
      "SELECT id FROM categories WHERE id = ? AND is_active = 1 LIMIT 1",
      [parsed.data.categoryId],
    );
    if (!categories[0]) {
      throw new DomainError("La categoría no está disponible.", 400);
    }

    if (existingId) {
      const currentRows = await client.query<{ price: string }>(
        "SELECT price FROM products WHERE id = ? FOR UPDATE",
        [existingId],
      );
      if (!currentRows[0]) {
        throw new DomainError("No se encontró el producto.", 404);
      }

      const previousCents = moneyToCents(currentRows[0].price);
      await client.execute(
        `UPDATE products
         SET category_id = ?, name = ?, description = ?, price = ?,
             image_url = ?, is_available = ?, is_featured = ?, updated_at = UTC_TIMESTAMP(3)
         WHERE id = ?`,
        [
          parsed.data.categoryId,
          parsed.data.name,
          parsed.data.description,
          centsToMoney(priceCents),
          parsed.data.image,
          parsed.data.available ? 1 : 0,
          parsed.data.featured ? 1 : 0,
          existingId,
        ],
      );

      if (previousCents !== priceCents) {
        await client.execute(
          `INSERT INTO product_price_history
             (id, product_id, previous_price, new_price, changed_by)
           VALUES (?, ?, ?, ?, ?)`,
          [
            randomUUID(),
            existingId,
            centsToMoney(previousCents),
            centsToMoney(priceCents),
            actorId,
          ],
        );
      }

      await recordAuditAndOperation(client, {
        actorId,
        action: "product_updated",
        entityType: "product",
        entityId: existingId,
        moduleId: "products",
        operationType: "product_updated",
        title: `Producto actualizado · ${parsed.data.name}`,
        summary: `S/ ${centsToMoney(priceCents)} · ${parsed.data.available ? "Disponible" : "Pausado"}`,
        tone: "gold",
      });
      return;
    }

    await client.execute(
      `INSERT INTO products
         (id, category_id, name, description, price, image_url, is_available, is_featured)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        productId,
        parsed.data.categoryId,
        parsed.data.name,
        parsed.data.description,
        centsToMoney(priceCents),
        parsed.data.image,
        parsed.data.available ? 1 : 0,
        parsed.data.featured ? 1 : 0,
      ],
    );

    await recordAuditAndOperation(client, {
      actorId,
      action: "product_created",
      entityType: "product",
      entityId: productId,
      moduleId: "products",
      operationType: "product_created",
      title: `Producto creado · ${parsed.data.name}`,
      summary: `S/ ${centsToMoney(priceCents)} en ${parsed.data.categoryId}`,
      tone: "green",
    });
  });

  invalidatePublicCatalogCache();
  return productId;
}

export async function setProductAvailability(
  id: string,
  available: boolean,
  actorId: string,
) {
  if (!SLUG_ID_PATTERN.test(id)) {
    throw new DomainError("Identificador de producto no válido.", 400);
  }

  await inTransaction(async (client) => {
    const rows = await client.query<{ name: string }>(
      "SELECT name FROM products WHERE id = ? FOR UPDATE",
      [id],
    );
    if (!rows[0]) {
      throw new DomainError("No se encontró el producto.", 404);
    }
    await client.execute(
      "UPDATE products SET is_available = ?, updated_at = UTC_TIMESTAMP(3) WHERE id = ?",
      [available ? 1 : 0, id],
    );

    await recordAuditAndOperation(client, {
      actorId,
      action: "product_availability_updated",
      entityType: "product",
      entityId: id,
      moduleId: "products",
      operationType: "product_updated",
      title: `Producto ${available ? "habilitado" : "pausado"}`,
      summary: `${rows[0].name} ahora está ${available ? "disponible" : "pausado"}`,
      tone: "gold",
    });
  });

  invalidatePublicCatalogCache();
}

export async function saveAddon(
  rawInput: unknown,
  actorId: string,
  existingId?: string,
) {
  const parsed = addonSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new DomainError(
      parsed.error.issues[0]?.message || "Revisa los datos del adicional.",
      400,
    );
  }
  if (existingId && !SLUG_ID_PATTERN.test(existingId)) {
    throw new DomainError("Identificador de adicional no válido.", 400);
  }

  let priceCents: number;
  try {
    priceCents = moneyToCents(parsed.data.price);
  } catch {
    throw new DomainError("Precio de adicional no válido.", 400);
  }
  if (parsed.data.type === "extra" && priceCents < 0) {
    throw new DomainError("Precio de adicional no válido.", 400);
  }

  const addonId =
    existingId ??
    createSlugId(parsed.data.type === "cream" ? "crema" : "extra", parsed.data.name);

  await inTransaction(async (client) => {
    if (existingId) {
      const current = await client.query<{ id: string }>(
        "SELECT id FROM addons WHERE id = ? FOR UPDATE",
        [existingId],
      );
      if (!current[0]) {
        throw new DomainError("No se encontró el adicional.", 404);
      }
      await client.execute(
        `UPDATE addons
         SET name = ?, addon_type = ?, price = ?, is_available = ?, updated_at = UTC_TIMESTAMP(3)
         WHERE id = ?`,
        [
          parsed.data.name,
          parsed.data.type as AddonType,
          centsToMoney(priceCents),
          parsed.data.available ? 1 : 0,
          existingId,
        ],
      );
    } else {
      await client.execute(
        `INSERT INTO addons (id, name, addon_type, price, is_available)
         VALUES (?, ?, ?, ?, ?)`,
        [
          addonId,
          parsed.data.name,
          parsed.data.type as AddonType,
          centsToMoney(priceCents),
          parsed.data.available ? 1 : 0,
        ],
      );
    }

    await recordAuditAndOperation(client, {
      actorId,
      action: existingId ? "addon_updated" : "addon_created",
      entityType: "addon",
      entityId: addonId,
      moduleId: "products",
      operationType: "addon_saved",
      title: `Adicional ${existingId ? "actualizado" : "creado"} · ${parsed.data.name}`,
      summary: `S/ ${centsToMoney(priceCents)} (${parsed.data.type === "cream" ? "Crema" : "Extra"})`,
      tone: "gold",
    });
  });

  invalidatePublicCatalogCache();
  return addonId;
}

export async function createInventoryItem(rawInput: unknown, actorId: string) {
  const parsed = inventoryItemSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new DomainError(
      parsed.error.issues[0]?.message || "Datos del artículo de inventario no válidos.",
      400,
    );
  }

  const id = randomUUID();
  const minNormalized = Number(parsed.data.minimum.toFixed(3));

  await inTransaction(async (client) => {
    await client.execute(
      `INSERT INTO inventory_items (id, name, category, unit, on_hand, minimum_stock)
       VALUES (?, ?, ?, ?, 0.000, ?)`,
      [id, parsed.data.name, parsed.data.category, parsed.data.unit, minNormalized.toFixed(3)],
    );

    await recordAuditAndOperation(client, {
      actorId,
      action: "inventory_item_created",
      entityType: "inventory_item",
      entityId: id,
      moduleId: "inventory",
      operationType: "inventory_item_created",
      title: `Artículo creado · ${parsed.data.name}`,
      summary: `Unidad: ${parsed.data.unit} · Mínimo: ${minNormalized}`,
      tone: "wine",
    });
  });

  return id;
}

export async function createInventoryMovement(rawInput: unknown, actorId: string) {
  const parsed = inventoryMovementSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new DomainError(
      parsed.error.issues[0]?.message || "Datos del movimiento no válidos.",
      400,
    );
  }

  const normalizedAmount = Number(parsed.data.quantity.toFixed(3));
  if (normalizedAmount <= 0) {
    throw new DomainError("La cantidad debe ser mayor a cero.", 400);
  }

  await inTransaction(async (client) => {
    const rows = await client.query<{ name: string; on_hand: string; unit: string }>(
      `SELECT name, on_hand, unit
       FROM inventory_items
       WHERE id = ? AND is_active = 1
       FOR UPDATE`,
      [parsed.data.itemId],
    );
    const item = rows[0];
    if (!item) {
      throw new DomainError("No se encontró el artículo de inventario.", 404);
    }

    const previous = Number(item.on_hand);
    const delta =
      parsed.data.type === "entry"
        ? normalizedAmount
        : parsed.data.type === "exit"
          ? -normalizedAmount
          : normalizedAmount - previous;

    const deltaRounded = Number(delta.toFixed(3));
    if (parsed.data.type === "exit" && normalizedAmount > previous) {
      throw new DomainError("La salida supera las existencias disponibles.", 409);
    }
    if (parsed.data.type === "adjustment" && deltaRounded === 0) {
      throw new DomainError("El saldo final es igual al saldo actual.", 400);
    }

    const next = Number((previous + deltaRounded).toFixed(3));
    if (next < 0) {
      throw new DomainError("El saldo no puede quedar negativo.", 409);
    }

    await client.execute(
      `UPDATE inventory_items
       SET on_hand = ?, updated_at = UTC_TIMESTAMP(3)
       WHERE id = ?`,
      [next.toFixed(3), parsed.data.itemId],
    );

    await client.execute(
      `INSERT INTO inventory_movements
         (id, item_id, movement_type, quantity_delta, resulting_on_hand, note, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        randomUUID(),
        parsed.data.itemId,
        parsed.data.type,
        deltaRounded.toFixed(3),
        next.toFixed(3),
        parsed.data.note || "Movimiento manual",
        actorId,
      ],
    );

    await recordAuditAndOperation(client, {
      actorId,
      action: "inventory_movement_recorded",
      entityType: "inventory_item",
      entityId: parsed.data.itemId,
      moduleId: "inventory",
      operationType: "inventory_movement_recorded",
      title: `Inventario · ${item.name}`,
      summary: `${parsed.data.type} (${deltaRounded >= 0 ? "+" : ""}${deltaRounded} ${item.unit}) · Nuevo saldo: ${next} ${item.unit}`,
      tone: "gold",
    });
  });
}

async function ensureAnotherActiveAdministrator(
  client: DbClient,
  excludedId: string,
) {
  // Bloquea filas de administradores activos en InnoDB para evitar condición de carrera.
  const activeAdmins = await client.query<{ id: string }>(
    `SELECT id
     FROM users
     WHERE role_id = 'administrator' AND is_active = 1 AND id <> ?
     FOR UPDATE`,
    [excludedId],
  );
  if (activeAdmins.length === 0) {
    throw new DomainError(
      "No puedes desactivar o cambiar el único administrador activo.",
      409,
    );
  }
}

export async function saveUser(
  rawInput: unknown,
  actorId: string,
  existingId?: string,
) {
  const parsed = userSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new DomainError(
      parsed.error.issues[0]?.message || "Revisa los datos del usuario.",
      400,
    );
  }
  if (existingId && !UUID_PATTERN.test(existingId)) {
    throw new DomainError("Identificador de usuario no válido.", 400);
  }

  const hasPassword =
    typeof parsed.data.password === "string" && parsed.data.password.length > 0;
  if (!existingId && !hasPassword) {
    throw new DomainError(
      "Define una contraseña inicial de 12 a 128 caracteres.",
      400,
    );
  }
  if (hasPassword && !isPasswordAllowed(parsed.data.password)) {
    throw new DomainError(
      "La contraseña debe tener 12–128 caracteres y combinar al menos 3 tipos (mayúsculas, minúsculas, números o símbolos).",
      400,
    );
  }

  const passwordHash = hasPassword
    ? await hashPassword(parsed.data.password!)
    : null;
  const userId = existingId ?? randomUUID();

  await inTransaction(async (client) => {
    if (existingId) {
      const previous = await client.query<{
        role_id: AdminRole;
        is_active: number | boolean;
      }>("SELECT role_id, is_active FROM users WHERE id = ? FOR UPDATE", [
        existingId,
      ]);
      if (!previous[0]) {
        throw new DomainError("No se encontró el usuario.", 404);
      }

      const wasActiveAdmin =
        previous[0].role_id === "administrator" && Boolean(previous[0].is_active);
      const removingAdmin =
        wasActiveAdmin &&
        (!parsed.data.active || parsed.data.role !== "administrator");
      if (removingAdmin) {
        await ensureAnotherActiveAdministrator(client, existingId);
      }

      if (passwordHash) {
        await client.execute(
          `UPDATE users
           SET name = ?, email = ?, role_id = ?, is_active = ?, password_hash = ?, updated_at = UTC_TIMESTAMP(3)
           WHERE id = ?`,
          [
            parsed.data.name,
            parsed.data.email,
            parsed.data.role,
            parsed.data.active ? 1 : 0,
            passwordHash,
            existingId,
          ],
        );
      } else {
        await client.execute(
          `UPDATE users
           SET name = ?, email = ?, role_id = ?, is_active = ?, updated_at = UTC_TIMESTAMP(3)
           WHERE id = ?`,
          [
            parsed.data.name,
            parsed.data.email,
            parsed.data.role,
            parsed.data.active ? 1 : 0,
            existingId,
          ],
        );
      }

      if (
        passwordHash ||
        !parsed.data.active ||
        previous[0].role_id !== parsed.data.role
      ) {
        await client.execute("DELETE FROM user_sessions WHERE user_id = ?", [
          existingId,
        ]);
      }

      await recordAuditAndOperation(client, {
        actorId,
        action: "user_updated",
        entityType: "user",
        entityId: existingId,
        moduleId: "users",
        operationType: "user_updated",
        title: `Usuario actualizado · ${parsed.data.name}`,
        summary: `Rol: ${parsed.data.role} · ${parsed.data.active ? "Activo" : "Inactivo"}`,
        tone: "gold",
      });
      return;
    }

    await client.execute(
      `INSERT INTO users (id, name, email, role_id, is_active, password_hash)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        userId,
        parsed.data.name,
        parsed.data.email,
        parsed.data.role,
        parsed.data.active ? 1 : 0,
        passwordHash,
      ],
    );

    await recordAuditAndOperation(client, {
      actorId,
      action: "user_created",
      entityType: "user",
      entityId: userId,
      moduleId: "users",
      operationType: "user_created",
      title: `Usuario creado · ${parsed.data.name}`,
      summary: `Rol asignado: ${parsed.data.role}`,
      tone: "green",
    });
  });

  return userId;
}

export async function setUserActive(
  id: string,
  active: boolean,
  actorId: string,
) {
  if (!UUID_PATTERN.test(id) || typeof active !== "boolean") {
    throw new DomainError("Usuario o estado no válido.", 400);
  }

  await inTransaction(async (client) => {
    const rows = await client.query<{
      name: string;
      role_id: AdminRole;
      is_active: number | boolean;
    }>("SELECT name, role_id, is_active FROM users WHERE id = ? FOR UPDATE", [id]);
    const target = rows[0];
    if (!target) {
      throw new DomainError("No se encontró el usuario.", 404);
    }

    if (
      target.role_id === "administrator" &&
      Boolean(target.is_active) &&
      !active
    ) {
      await ensureAnotherActiveAdministrator(client, id);
    }

    await client.execute(
      "UPDATE users SET is_active = ?, updated_at = UTC_TIMESTAMP(3) WHERE id = ?",
      [active ? 1 : 0, id],
    );

    if (!active) {
      await client.execute("DELETE FROM user_sessions WHERE user_id = ?", [id]);
    }

    await recordAuditAndOperation(client, {
      actorId,
      action: "user_status_updated",
      entityType: "user",
      entityId: id,
      moduleId: "users",
      operationType: "user_updated",
      title: active ? `Usuario activado · ${target.name}` : `Usuario desactivado · ${target.name}`,
      summary: active ? "Acceso habilitado" : "Acceso y sesiones revocadas",
      tone: "gold",
    });
  });
}

export async function saveSettings(rawInput: unknown, actorId: string) {
  const parsed = settingsSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new DomainError(
      parsed.error.issues[0]?.message || "Configuración no válida.",
      400,
    );
  }

  const settings: RestaurantSettings = parsed.data;
  if (settings.mapsUrl) {
    try {
      const url = new URL(settings.mapsUrl);
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        throw new Error();
      }
    } catch {
      throw new DomainError(
        "El enlace de ubicación debe ser una dirección web válida.",
        400,
      );
    }
  }

  await inTransaction(async (client) => {
    await client.execute(
      `INSERT INTO business_settings
         (id, name, phone, whatsapp_number, address, hours, maps_url, currency, updated_by, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))
       ON DUPLICATE KEY UPDATE
         name = VALUES(name),
         phone = VALUES(phone),
         whatsapp_number = VALUES(whatsapp_number),
         address = VALUES(address),
         hours = VALUES(hours),
         maps_url = VALUES(maps_url),
         currency = VALUES(currency),
         updated_by = VALUES(updated_by),
         updated_at = UTC_TIMESTAMP(3)`,
      [
        settings.name,
        settings.phone,
        settings.whatsappNumber,
        settings.address,
        settings.hours,
        settings.mapsUrl,
        settings.currency,
        actorId,
      ],
    );

    await recordAuditAndOperation(client, {
      actorId,
      action: "settings_updated",
      entityType: "business_settings",
      entityId: "1",
      moduleId: "settings",
      operationType: "settings_updated",
      title: "Configuración del negocio actualizada",
      summary: `${settings.name} · ${settings.phone}`,
      tone: "gold",
    });
  });

  invalidatePublicCatalogCache();
}

export async function confirmDailyClosing(
  dateKey: string = limaDateKey(),
  notes: string,
  actorId: string,
) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    throw new DomainError("Fecha de cierre no válida.", 400);
  }

  const cleanNotes = notes.trim().slice(0, 500);
  const { startUtc, endExclusiveUtc } = limaRangeToUtcBounds(dateKey, dateKey);

  return inTransaction(async (client) => {
    const [orderRows, salesRows] = await Promise.all([
      client.query<{
        total: number;
        cancelled: number;
        delivered: number;
      }>(
        `SELECT COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN status_code = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled,
                COALESCE(SUM(CASE WHEN status_code = 'delivered' THEN 1 ELSE 0 END), 0) AS delivered
         FROM orders
         WHERE business_date = ?`,
        [dateKey],
      ),
      client.query<{
        sales_count: number;
        gross_total: string;
        cash_total: string;
        yape_total: string;
        plin_total: string;
        transfer_total: string;
        other_total: string;
      }>(
        `SELECT COUNT(*) AS sales_count,
                COALESCE(SUM(s.total), 0) AS gross_total,
                COALESCE(SUM(CASE WHEN s.payment_method = 'cash' THEN s.total ELSE 0 END), 0) AS cash_total,
                COALESCE(SUM(CASE WHEN s.payment_method = 'yape' THEN s.total ELSE 0 END), 0) AS yape_total,
                COALESCE(SUM(CASE WHEN s.payment_method = 'plin' THEN s.total ELSE 0 END), 0) AS plin_total,
                COALESCE(SUM(CASE WHEN s.payment_method = 'transfer' THEN s.total ELSE 0 END), 0) AS transfer_total,
                COALESCE(SUM(CASE WHEN s.payment_method = 'other' THEN s.total ELSE 0 END), 0) AS other_total
         FROM sales s
         JOIN orders o ON o.id = s.order_id
         WHERE o.status_code <> 'cancelled'
           AND s.sold_at >= ? AND s.sold_at < ?`,
        [startUtc, endExclusiveUtc],
      ),
    ]);

    const oAgg = orderRows[0];
    const sAgg = salesRows[0];
    const closingId = randomUUID();

    await client.execute(
      `INSERT INTO daily_closings
         (id, business_date, orders_total, orders_cancelled, orders_delivered, sales_count,
          gross_total, cash_total, yape_total, plin_total, transfer_total, other_total,
          notes, closed_by, closed_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3))
       ON DUPLICATE KEY UPDATE
         orders_total = VALUES(orders_total),
         orders_cancelled = VALUES(orders_cancelled),
         orders_delivered = VALUES(orders_delivered),
         sales_count = VALUES(sales_count),
         gross_total = VALUES(gross_total),
         cash_total = VALUES(cash_total),
         yape_total = VALUES(yape_total),
         plin_total = VALUES(plin_total),
         transfer_total = VALUES(transfer_total),
         other_total = VALUES(other_total),
         notes = VALUES(notes),
         closed_by = VALUES(closed_by),
         updated_at = UTC_TIMESTAMP(3)`,
      [
        closingId,
        dateKey,
        Number(oAgg?.total ?? 0),
        Number(oAgg?.cancelled ?? 0),
        Number(oAgg?.delivered ?? 0),
        Number(sAgg?.sales_count ?? 0),
        sAgg?.gross_total ?? "0.00",
        sAgg?.cash_total ?? "0.00",
        sAgg?.yape_total ?? "0.00",
        sAgg?.plin_total ?? "0.00",
        sAgg?.transfer_total ?? "0.00",
        sAgg?.other_total ?? "0.00",
        cleanNotes,
        actorId,
      ],
    );

    await recordAuditAndOperation(client, {
      actorId,
      action: "daily_closing_confirmed",
      entityType: "daily_closing",
      entityId: dateKey,
      moduleId: "cash",
      operationType: "daily_closing_confirmed",
      title: `Cierre diario registrado · ${dateKey}`,
      summary: `${Number(sAgg?.sales_count ?? 0)} ventas · Total S/ ${sAgg?.gross_total ?? "0.00"}`,
      tone: "green",
    });

    return {
      businessDate: dateKey,
      salesCount: Number(sAgg?.sales_count ?? 0),
      grossTotal: Number(sAgg?.gross_total ?? 0),
    };
  });
}
