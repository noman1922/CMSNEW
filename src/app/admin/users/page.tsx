import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Profile } from "@/types/database";
import { PageHeader } from "@/components/ui/empty-state";
import { UsersTable, type UserRow } from "@/components/admin/users-table";

export default async function AdminUsersPage() {
  const { userId, profile } = await requireAdmin();
  const admin = createAdminClient();

  const [{ data: profiles }, { data: enrollments }, { data: results }] =
    await Promise.all([
      admin
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false }),
      admin.from("course_enrollments").select("user_id"),
      admin.from("assessment_results").select("user_id"),
    ]);

  const enrCount = new Map<string, number>();
  for (const e of enrollments ?? []) {
    enrCount.set(e.user_id, (enrCount.get(e.user_id) ?? 0) + 1);
  }
  const subCount = new Map<string, number>();
  for (const r of results ?? []) {
    subCount.set(r.user_id, (subCount.get(r.user_id) ?? 0) + 1);
  }

  const rows: UserRow[] = ((profiles ?? []) as Profile[]).map((p) => ({
    ...p,
    enrollmentCount: enrCount.get(p.id) ?? 0,
    submissionCount: subCount.get(p.id) ?? 0,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Management"
        description="Search registered learners, manage account status, assign courses, and inspect performance."
      />
      <UsersTable
        users={rows}
        currentUserId={userId}
        currentUserRole={profile.role}
      />
    </div>
  );
}
