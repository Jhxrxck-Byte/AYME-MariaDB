import { redirect } from "next/navigation";
import { AdminAuthForm } from "@/features/admin/components/admin-auth-form";
import { query } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export default async function AdminInitializePage() {
  const setupToken = process.env.INITIAL_ADMIN_SETUP_TOKEN;
  if (!setupToken || setupToken.length < 32) {
    redirect("/admin/login");
  }

  try {
    const rows = await query<{ total: number }>(
      "SELECT COUNT(*) AS total FROM users",
    );
    if (Number(rows[0]?.total ?? 0) > 0) {
      redirect("/admin/login");
    }
  } catch {
    redirect("/admin/login");
  }

  return <AdminAuthForm mode="initialize" />;
}
