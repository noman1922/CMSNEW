import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminShell } from "@/components/layout/admin-shell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireAdmin();
  const admin = createAdminClient();

  const { count: pendingEvaluationsCount } = await admin
    .from("assessment_results")
    .select("*", { count: "exact", head: true })
    .eq("evaluation_status", "pending_review");

  return (
    <AdminShell
      profile={profile}
      pendingEvaluationsCount={pendingEvaluationsCount ?? 0}
    >
      {children}
    </AdminShell>
  );
}
