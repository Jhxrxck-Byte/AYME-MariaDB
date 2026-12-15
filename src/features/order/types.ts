import type { MenuItem } from "@/lib/catalog/defaults";
import type { CatalogAddon, ProductCategoryId } from "@/types/admin";

export type CartQuantities = Record<string, number>;
export type AddonQuantities = Record<string, number>;

export type OrderLine = {
  product: MenuItem;
  categoryId: ProductCategoryId;
  categoryLabel: string;
  quantity: number;
};

export type SelectedAddonLine = {
  addon: CatalogAddon;
  quantity: number;
};

export type ConfirmedOrderReceipt = {
  orderNumber: string;
  customerName: string;
  total: number;
  observations: string;
  items: { name: string; quantity: number; unitPrice: number }[];
  addons: { name: string; quantity: number; unitPrice: number }[];
};
