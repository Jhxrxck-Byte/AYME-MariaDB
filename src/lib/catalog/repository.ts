import "server-only";
import { unstable_cache } from "next/cache";
import { query } from "@/lib/db/pool";
import {
  BUSINESS_ADDRESS,
  BUSINESS_HOURS,
  BUSINESS_NAME,
  defaultAddons,
  defaultCategoryCatalog,
  MAPS_URL,
  WHATSAPP_DISPLAY,
  WHATSAPP_NUMBER,
  type MenuItem,
  type ProductCategory,
} from "@/lib/catalog/defaults";
import type { AddonType, CatalogAddon, ProductCategoryId, RestaurantSettings } from "@/types/admin";

export type PublicCatalogBundle = {
  categories: ProductCategory[];
  addons: CatalogAddon[];
  settings: RestaurantSettings;
};

type CategoryRow = {
  id: ProductCategoryId;
  label: string;
  description: string;
  includes_note: string;
};

type ProductRow = {
  id: string;
  category_id: ProductCategoryId;
  name: string;
  description: string;
  price: string;
  image_url: string;
  is_featured: number | boolean;
};

type AddonRow = {
  id: string;
  name: string;
  addon_type: AddonType;
  price: string;
  is_available: number | boolean;
  sort_order: number;
};

type SettingsRow = {
  name: string;
  phone: string;
  whatsapp_number: string;
  address: string;
  hours: string;
  maps_url: string;
  currency: "PEN";
};

const DEFAULT_SETTINGS: RestaurantSettings = {
  name: BUSINESS_NAME,
  phone: WHATSAPP_DISPLAY,
  whatsappNumber: WHATSAPP_NUMBER,
  address: BUSINESS_ADDRESS,
  hours: BUSINESS_HOURS,
  mapsUrl: MAPS_URL,
  currency: "PEN",
};

/**
 * Consulta obligatoria en MariaDB para rutas operativas (/pedido y APIs).
 */
async function fetchPublicCatalogFromDb(): Promise<PublicCatalogBundle> {
  const [categoryRows, productRows, addonRows, settingsRows] = await Promise.all([
    query<CategoryRow>(
      `SELECT id, label, description, includes_note
       FROM categories
       WHERE is_active = 1
       ORDER BY position ASC`,
    ),
    query<ProductRow>(
      `SELECT p.id, p.category_id, p.name, p.description, p.price, p.image_url, p.is_featured
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.is_available = 1 AND c.is_active = 1
       ORDER BY c.position ASC, p.sort_order ASC, p.name ASC`,
    ),
    query<AddonRow>(
      `SELECT id, name, addon_type, price, is_available, sort_order
       FROM addons
       WHERE is_available = 1
       ORDER BY sort_order ASC, name ASC`,
    ),
    query<SettingsRow>(
      `SELECT name, phone, whatsapp_number, address, hours, maps_url, currency
       FROM business_settings
       WHERE id = 1
       LIMIT 1`,
    ),
  ]);

  const presentationById = new Map(
    defaultCategoryCatalog.map((cat) => [cat.id, cat]),
  );

  const itemsByCategory = new Map<ProductCategoryId, MenuItem[]>();
  for (const row of productRows) {
    const current = itemsByCategory.get(row.category_id) ?? [];
    current.push({
      id: row.id,
      name: row.name,
      price: Number(row.price),
      image: row.image_url,
      description: row.description,
      featured: Boolean(row.is_featured),
    });
    itemsByCategory.set(row.category_id, current);
  }

  const categories: ProductCategory[] = categoryRows.map((row) => {
    const meta = presentationById.get(row.id);
    return {
      id: row.id,
      label: row.label,
      title: meta?.title ?? row.label,
      eyebrow: meta?.eyebrow ?? `AYME · ${row.label}`,
      description: row.description || meta?.description || "",
      includes: row.includes_note || meta?.includes,
      items: itemsByCategory.get(row.id) ?? [],
    };
  });

  const addons: CatalogAddon[] = addonRows.map((row) => ({
    id: row.id,
    name: row.name,
    type: row.addon_type,
    price: Number(row.price),
    available: Boolean(row.is_available),
    sortOrder: Number(row.sort_order),
  }));

  const s = settingsRows[0];
  const settings: RestaurantSettings = s
    ? {
        name: s.name || DEFAULT_SETTINGS.name,
        phone: s.phone || DEFAULT_SETTINGS.phone,
        whatsappNumber: s.whatsapp_number || DEFAULT_SETTINGS.whatsappNumber,
        address: s.address || DEFAULT_SETTINGS.address,
        hours: s.hours || DEFAULT_SETTINGS.hours,
        mapsUrl: s.maps_url || DEFAULT_SETTINGS.mapsUrl,
        currency: "PEN",
      }
    : DEFAULT_SETTINGS;

  return { categories, addons, settings };
}

const getCachedPublicCatalog = unstable_cache(
  fetchPublicCatalogFromDb,
  ["ayme-public-catalog"],
  { revalidate: 60, tags: ["ayme-catalog"] },
);

/**
 * Consulta obligatoria en MariaDB para rutas operativas (/pedido y APIs),
 * cacheada brevemente e invalidada al editar productos, adicionales o configuración.
 */
export async function getPublicCatalogFromDb(): Promise<PublicCatalogBundle> {
  if (process.env.VITEST) {
    return fetchPublicCatalogFromDb();
  }
  try {
    return await getCachedPublicCatalog();
  } catch {
    return fetchPublicCatalogFromDb();
  }
}

/**
 * Consulta pública para páginas informativas (/, /broaster, /hamburguesas, /complementos):
 * usa precios reales de MariaDB cuando está disponible y respalda la presentación si el entorno aún no tiene DB.
 */
export async function getMarketingCatalog(): Promise<PublicCatalogBundle> {
  try {
    const fromDb = await getPublicCatalogFromDb();
    if (fromDb.categories.length > 0) {
      return fromDb;
    }
  } catch {
    // Respaldo de presentación cuando se renderiza sin base configurada (build/preview inicial).
  }

  return {
    categories: defaultCategoryCatalog,
    addons: defaultAddons,
    settings: DEFAULT_SETTINGS,
  };
}
