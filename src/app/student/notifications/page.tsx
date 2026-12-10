import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Notification } from "@/types/database";
import { PageHeader } from "@/components/ui/empty-state";
import { NotificationsList } from "@/components/student/notifications-list";

export default async function StudentNotificationsPage() {
  const { userId } = await requireAuth();
  const supabase = await createClient();

  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Course enrollments, assessment schedules, and evaluation updates."
      />
      <NotificationsList notifications={(data ?? []) as Notification[]} />
    </div>
  );
}
