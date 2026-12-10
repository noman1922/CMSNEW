import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authLog } from "@/lib/auth-logger";

/**
 * Authoritative server-side post-login verification and redirect resolver.
 * Confirms session cookies persisted, verifies email confirmation & account
 * status, fetches or safely backfills the user's profile, and determines the
 * role-appropriate dashboard destination.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    redirectTo?: string | null;
  };
  const requestedRedirect =
    typeof body.redirectTo === "string" ? body.redirectTo : null;

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    authLog("post_login_no_session", {
      hasError: Boolean(userError),
      reason: userError?.message || "no_user_cookie",
    });
    return NextResponse.json(
      {
        error:
          "Session could not be verified on the server. Please ensure cookies are enabled and try signing in again.",
      },
      { status: 401 }
    );
  }

  if (!user.email_confirmed_at) {
    await supabase.auth.signOut();
    authLog("post_login_unverified_email", { userId: user.id, email: user.email });
    return NextResponse.json(
      {
        code: "email_unverified",
        email: user.email,
        error:
          "Your email address is not verified yet. Please verify your 6-digit code before signing in.",
      },
      { status: 403 }
    );
  }

  const admin = createAdminClient();
  let { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id, role, is_active, full_name")
    .eq("id", user.id)
    .maybeSingle();

  // Detect uninitialized database schema cleanly instead of triggering redirect loops
  if (
    profileError &&
    (profileError.code === "PGRST205" ||
      profileError.message.toLowerCase().includes("schema cache"))
  ) {
    authLog("post_login_schema_missing", {
      userId: user.id,
      errorCode: profileError.code,
    });
    return NextResponse.json(
      {
        code: "schema_not_initialized",
        error:
          "Your Supabase database tables (profiles/roles) are not initialized yet. Run supabase/migrations/0001_initial_schema.sql, 0002_rls_and_security.sql, and 0003_storage_and_seed.sql in your Supabase SQL Editor, then sign in again.",
      },
      { status: 503 }
    );
  }

  // Safely auto-provision a default 'student' profile if user existed prior to trigger
  if (!profile && user.email) {
    const { data: studentRole, error: roleError } = await admin
      .from("roles")
      .select("id")
      .eq("name", "student")
      .maybeSingle();

    if (roleError || !studentRole) {
      authLog("post_login_roles_missing", {
        userId: user.id,
        errorCode: roleError?.code || "no_student_role",
      });
      return NextResponse.json(
        {
          code: "schema_not_initialized",
          error:
            "System roles are not seeded in Supabase. Run supabase/migrations/0001_initial_schema.sql in your Supabase SQL Editor.",
        },
        { status: 503 }
      );
    }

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

    const { data: created, error: createError } = await admin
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
          last_login_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      )
      .select("id, role, is_active, full_name")
      .single();

    if (createError || !created) {
      authLog("post_login_profile_provision_failed", {
        userId: user.id,
        errorCode: createError?.code || "unknown",
      });
      return NextResponse.json(
        { error: "Unable to initialize your user profile. Please try again." },
        { status: 500 }
      );
    }

    profile = created;
    authLog("post_login_profile_auto_provisioned", {
      userId: user.id,
      role: profile.role,
    });
  } else if (profile) {
    await admin
      .from("profiles")
      .update({ last_login_at: new Date().toISOString() })
      .eq("id", user.id);
  }

  if (!profile) {
    return NextResponse.json(
      { error: "User profile could not be loaded." },
      { status: 500 }
    );
  }

  if (!profile.is_active) {
    await supabase.auth.signOut();
    authLog("post_login_deactivated", { userId: user.id, role: profile.role });
    return NextResponse.json(
      {
        code: "account_deactivated",
        error:
          "Your account has been deactivated by an administrator. Contact support for assistance.",
      },
      { status: 403 }
    );
  }

  const role = profile.role;
  const isAdmin = role === "admin" || role === "super_admin";

  let destination = isAdmin ? "/admin/dashboard" : "/student/dashboard";
  if (
    requestedRedirect &&
    requestedRedirect.startsWith("/") &&
    !requestedRedirect.startsWith("//") &&
    !(requestedRedirect.startsWith("/admin") && !isAdmin)
  ) {
    destination = requestedRedirect;
  }

  authLog("post_login_success", {
    userId: user.id,
    role,
    destination,
  });

  return NextResponse.json({
    ok: true,
    role,
    redirectTo: destination,
  });
}
