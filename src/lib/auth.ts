import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authLog } from "@/lib/auth-logger";
import type { Profile, UserRole } from "@/types/database";

export async function getSessionProfile(): Promise<{
  userId: string;
  profile: Profile;
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email_confirmed_at) return null;

  let { data: profile, error: profileErr } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  // Auto-provision default 'student' profile if an auth.users record existed
  // prior to database migrations running (prevents login <-> dashboard loop).
  if (!profile && user.email) {
    try {
      const admin = createAdminClient();
      const { data: studentRole } = await admin
        .from("roles")
        .select("id")
        .eq("name", "student")
        .maybeSingle();

      if (studentRole) {
        const meta = user.user_metadata ?? {};
        const fullName =
          (typeof meta.full_name === "string" && meta.full_name.trim()) ||
          (typeof meta.name === "string" && meta.name.trim()) ||
          user.email.split("@")[0];
        const avatarUrl =
          typeof meta.avatar_url === "string"
            ? meta.avatar_url
            : typeof meta.picture === "string"
            ? meta.picture
            : null;

        const { data: created } = await admin
          .from("profiles")
          .upsert(
            {
              id: user.id,
              role_id: studentRole.id,
              role: "student",
              full_name: fullName,
              email: user.email.toLowerCase(),
              avatar_url: avatarUrl,
              is_active: true,
            },
            { onConflict: "id" }
          )
          .select("*")
          .single();

        profile = created;
        authLog("session_profile_provisioned", { userId: user.id, role: "student" });
      } else {
        authLog("session_profile_missing_schema", {
          userId: user.id,
          errorCode: profileErr?.code || "no_roles",
        });
      }
    } catch {
      authLog("session_profile_lookup_error", { userId: user.id });
    }
  }

  if (!profile) return null;

  return { userId: user.id, profile: profile as Profile };
}

export async function requireAuth(): Promise<{
  userId: string;
  profile: Profile;
}> {
  const session = await getSessionProfile();
  if (!session) {
    redirect("/login");
  }
  if (!session.profile.is_active) {
    redirect("/login?error=account_deactivated");
  }
  return session;
}

export async function requireRole(
  allowedRoles: UserRole[]
): Promise<{ userId: string; profile: Profile }> {
  const session = await requireAuth();
  if (!allowedRoles.includes(session.profile.role)) {
    if (
      session.profile.role === "admin" ||
      session.profile.role === "super_admin"
    ) {
      redirect("/admin/dashboard");
    }
    redirect("/student/dashboard");
  }
  return session;
}

export async function requireAdmin(): Promise<{
  userId: string;
  profile: Profile;
}> {
  return requireRole(["admin", "super_admin"]);
}

export async function requireSuperAdmin(): Promise<{
  userId: string;
  profile: Profile;
}> {
  return requireRole(["super_admin"]);
}

/**
 * Helper for API Route Handlers (throws/returns null instead of redirecting).
 */
export async function getApiAuth(allowedRoles?: UserRole[]): Promise<{
  userId: string;
  profile: Profile;
} | null> {
  const session = await getSessionProfile();
  if (!session || !session.profile.is_active) return null;
  if (allowedRoles && !allowedRoles.includes(session.profile.role)) {
    return null;
  }
  return session;
}
