import { AdminProvider } from "@/features/admin/admin-context";
import { AdminPage } from "@/features/admin/components/admin-pages";
import { AdminSecondaryPage } from "@/features/admin/components/admin-pages-secondary";
import { AdminShell } from "@/features/admin/components/admin-shell";
import { loadAdminData } from "@/lib/admin/repository";
import { requireModuleAccess } from "@/lib/auth/authorization";
import type { AdminModuleId } from "@/types/admin";

const secondaryModules = new Set<AdminModuleId>([
  "inventory",
  "reports",
  "users",
  "settings",
]);

export async function renderAdminModule(module: AdminModuleId) {
  const user = await requireModuleAccess(module);
  const initialData = await loadAdminData(user.role, module);
  const page = secondaryModules.has(module) ? (
    <AdminSecondaryPage
      module={module as "inventory" | "reports" | "users" | "settings"}
    />
  ) : (
    <AdminPage module={module} />
  );

  return (
    <AdminProvider
      initialData={initialData}
      role={user.role}
      currentUser={user}
      module={module}
    >
      <AdminShell>{page}</AdminShell>
    </AdminProvider>
  );
}
