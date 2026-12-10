"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireAuth, requireSuperAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { profileUpdateSchema } from "@/lib/validations";
import { logActivity } from "@/lib/services/notifications";
import type { UserRole } from "@/types/database";

export async function updateOwnProfileAction(input: unknown) {
  const { userId } = await requireAuth();
  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || "Invalid profile data.",
    };
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .update(parsed.data)
    .eq("id", userId);

  if (error) return { error: error.message };

  revalidatePath("/student/profile");
  revalidatePath("/student/dashboard");
  return { success: true };
}

export async function adminUpdateUserAction(
  targetUserId: string,
  input: unknown
) {
  const { userId } = await requireAdmin();
  const parsed = profileUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || "Invalid user details.",
    };
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .update(parsed.data)
    .eq("id", targetUserId);

  if (error) return { error: error.message };

  await logActivity({
    userId,
    action: "user_updated",
    entityType: "profile",
    entityId: targetUserId,
  });

  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${targetUserId}`);
  return { success: true };
}

export async function toggleUserActiveAction(
  targetUserId: string,
  isActive: boolean
) {
  const { userId, profile } = await requireAdmin();
  if (targetUserId === userId) {
    return { error: "You cannot deactivate your own account." };
  }

  const admin = createAdminClient();
  const { data: target } = await admin
    .from("profiles")
    .select("role")
    .eq("id", targetUserId)
    .single();

  if (target?.role === "super_admin" && profile.role !== "super_admin") {
    return { error: "Only a Super Admin can modify another Super Admin." };
  }

  const { error } = await admin
    .from("profiles")
    .update({ is_active: isActive })
    .eq("id", targetUserId);

  if (error) return { error: error.message };

  await logActivity({
    userId,
    action: isActive ? "user_activated" : "user_deactivated",
    entityType: "profile",
    entityId: targetUserId,
  });

  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${targetUserId}`);
  return { success: true };
}

export async function updateUserRoleAction(
  targetUserId: string,
  newRole: UserRole
) {
  const { userId } = await requireSuperAdmin();
  if (targetUserId === userId && newRole !== "super_admin") {
    return { error: "You cannot demote your own Super Admin account." };
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({ role: newRole })
    .eq("id", targetUserId);

  if (error) return { error: error.message };

  await logActivity({
    userId,
    action: "user_role_changed",
    entityType: "profile",
    entityId: targetUserId,
    details: { new_role: newRole },
  });

  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${targetUserId}`);
  revalidatePath("/admin/settings");
  return { success: true };
}

export async function markNotificationReadAction(notificationId: string) {
  const { userId } = await requireAuth();
  const admin = createAdminClient();

  await admin
    .from("notifications")
    .update({ is_read: true })
    .eq("id", notificationId)
    .eq("user_id", userId);

  revalidatePath("/student/notifications");
  return { success: true };
}

export async function markAllNotificationsReadAction() {
  const { userId } = await requireAuth();
  const admin = createAdminClient();

  await admin
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", userId)
    .eq("is_read", false);

  revalidatePath("/student/notifications");
  return { success: true };
}

export async function updateSystemSettingAction(
  key: string,
  value: Record<string, unknown>
) {
  const { userId } = await requireSuperAdmin();
  const admin = createAdminClient();

  const { error } = await admin.from("system_settings").upsert(
    {
      key,
      value,
      updated_by: userId,
    },
    { onConflict: "key" }
  );

  if (error) return { error: error.message };

  await logActivity({
    userId,
    action: "system_setting_updated",
    entityType: "system_settings",
    details: { key },
  });

  revalidatePath("/admin/settings");
  return { success: true };
}
