import "server-only";
import { redirect } from "next/navigation";
import { query } from "@/lib/db/pool";
import { getSession, type AuthenticatedUser } from "@/lib/auth/session";
import type { AdminModuleId, AdminRole, PermissionCode } from "@/types/admin";

const roleHome: Record<AdminRole, string> = {
  administrator: "/admin",
  attendant: "/admin/caja",
  kitchen: "/admin/cocina",
};

const moduleAccess: Record<AdminModuleId, AdminRole[]> = {
  dashboard: ["administrator"],
  orders: ["administrator", "attendant"],
  kitchen: ["administrator", "kitchen"],
  cash: ["administrator", "attendant"],
  sales: ["administrator", "attendant"],
  products: ["administrator", "attendant"],
  inventory: ["administrator"],
  reports: ["administrator"],
  users: ["administrator"],
  settings: ["administrator"],
};

const defaultPermissionsByRole: Record<AdminRole, Set<PermissionCode>> = {
  administrator: new Set<PermissionCode>([
    "dashboard:view",
    "orders:view",
    "orders:create",
    "orders:manage",
    "kitchen:view",
    "kitchen:advance",
    "cash:view",
    "cash:collect",
    "cash:close",
    "sales:view",
    "products:view",
    "products:manage",
    "inventory:view",
    "inventory:manage",
    "reports:view",
    "users:view",
    "users:manage",
    "settings:view",
    "settings:manage",
  ]),
  attendant: new Set<PermissionCode>([
    "orders:view",
    "orders:create",
    "orders:manage",
    "cash:view",
    "cash:collect",
    "cash:close",
    "sales:view",
    "products:view",
  ]),
  kitchen: new Set<PermissionCode>(["kitchen:view", "kitchen:advance"]),
};

export function canAccessModule(role: AdminRole, module: AdminModuleId): boolean {
  return moduleAccess[module].includes(role);
}

export function homeForRole(role: AdminRole): string {
  return roleHome[role];
}

const ROLE_PERM_TTL_MS = 60_000;
const rolePermCache = new Map<
  AdminRole,
  { perms: Set<PermissionCode>; expiresAt: number }
>();

export async function getRolePermissions(
  role: AdminRole,
): Promise<Set<PermissionCode>> {
  const cached = rolePermCache.get(role);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.perms;
  }

  const rows = await query<{ permission_id: PermissionCode }>(
    `SELECT permission_id FROM role_permissions WHERE role_id = ?`,
    [role],
  );
  const perms =
    rows.length === 0
      ? defaultPermissionsByRole[role]
      : new Set(rows.map((row) => row.permission_id));

  rolePermCache.set(role, {
    perms,
    expiresAt: Date.now() + ROLE_PERM_TTL_MS,
  });
  return perms;
}

export async function hasPermission(
  role: AdminRole,
  permission: PermissionCode,
): Promise<boolean> {
  const perms = await getRolePermissions(role);
  return perms.has(permission);
}

export async function requireUser(): Promise<AuthenticatedUser> {
  const user = await getSession();
  if (!user) redirect("/admin/login");
  return user;
}

export async function requireModuleAccess(
  module: AdminModuleId,
): Promise<AuthenticatedUser> {
  const user = await requireUser();
  if (!canAccessModule(user.role, module)) {
    redirect(roleHome[user.role]);
  }
  return user;
}
