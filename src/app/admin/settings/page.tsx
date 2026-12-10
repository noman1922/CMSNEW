import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Profile } from "@/types/database";
import { PageHeader } from "@/components/ui/empty-state";
import { SettingsForm } from "@/components/admin/settings-form";

export default async function AdminSettingsPage() {
  const { profile } = await requireAdmin();
  const admin = createAdminClient();

  const [{ data: settingRows }, { data: adminUsers }] = await Promise.all([
    admin.from("system_settings").select("*"),
    admin
      .from("profiles")
      .select("id, full_name, email, role, is_active")
      .in("role", ["admin", "super_admin"])
      .order("role", { ascending: false }),
  ]);

  const settingsMap: Record<string, Record<string, unknown>> = {};
  for (const row of settingRows ?? []) {
    settingsMap[row.key] = (row.value as Record<string, unknown>) ?? {};
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="System Settings"
        description="Configure platform identity, authentication options, video hosting, and administrator accounts."
      />
      <SettingsForm
        viewerRole={profile.role}
        settings={settingsMap}
        admins={
          (adminUsers ?? []) as Pick<
            Profile,
            "id" | "full_name" | "email" | "role" | "is_active"
          >[]
        }
      />
    </div>
  );
}
