import { createAdminClient } from "@/lib/supabase/admin";
import type { NotificationType } from "@/types/database";

export async function createNotification(params: {
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  link?: string | null;
  metadata?: Record<string, unknown>;
}) {
  const admin = createAdminClient();
  await admin.from("notifications").insert({
    user_id: params.userId,
    title: params.title,
    message: params.message,
    type: params.type,
    link: params.link ?? null,
    metadata: params.metadata ?? {},
  });
}

export async function notifyAllAdmins(params: {
  title: string;
  message: string;
  type: NotificationType;
  link?: string | null;
  metadata?: Record<string, unknown>;
}) {
  const admin = createAdminClient();
  const { data: admins } = await admin
    .from("profiles")
    .select("id")
    .in("role", ["admin", "super_admin"])
    .eq("is_active", true);

  if (!admins || admins.length === 0) return;

  await admin.from("notifications").insert(
    admins.map((a) => ({
      user_id: a.id,
      title: params.title,
      message: params.message,
      type: params.type,
      link: params.link ?? null,
      metadata: params.metadata ?? {},
    }))
  );
}

export async function logActivity(params: {
  userId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
}) {
  const admin = createAdminClient();
  await admin.from("activity_logs").insert({
    user_id: params.userId,
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId ?? null,
    details: params.details ?? {},
  });
}
