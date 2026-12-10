import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StudentShell } from "@/components/layout/student-shell";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { userId, profile } = await requireAuth();
  const supabase = await createClient();

  const { count } = await supabase
    .from("notifications")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("is_read", false);

  return (
    <StudentShell profile={profile} unreadNotifications={count ?? 0}>
      {children}
    </StudentShell>
  );
}
