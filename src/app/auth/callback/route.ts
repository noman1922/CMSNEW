import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authLog } from "@/lib/auth-logger";

function isSafeRelativePath(path: string | null): path is string {
  return Boolean(path && path.startsWith("/") && !path.startsWith("//"));
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next");
  const errorParam = searchParams.get("error");
  const errorDescription = searchParams.get("error_description");

  if (errorParam) {
    const loginUrl = new URL("/login", origin);
    loginUrl.searchParams.set("error", errorDescription || errorParam);
    return NextResponse.redirect(loginUrl);
  }

  const supabase = await createClient();
  let authenticatedUserId: string | null = null;
  let authenticatedEmail: string | null = null;
  let authenticatedMeta: Record<string, unknown> = {};

  // Flow 1: PKCE Authorization Code Exchange (Google OAuth & PKCE Password Recovery)
  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) {
      const loginUrl = new URL("/login", origin);
      loginUrl.searchParams.set(
        "error",
        error?.message || "Authentication failed or link expired. Please try again."
      );
      return NextResponse.redirect(loginUrl);
    }
    authenticatedUserId = data.user.id;
    authenticatedEmail = data.user.email ?? null;
    authenticatedMeta = data.user.user_metadata ?? {};
  }
  // Flow 2: Token Hash verification (e.g. Recovery link emails)
  else if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (error || !data.user) {
      const target = type === "recovery" ? "/forgot-password" : "/login";
      const errUrl = new URL(target, origin);
      errUrl.searchParams.set(
        "error",
        error?.message || "Verification link is invalid or has expired."
      );
      return NextResponse.redirect(errUrl);
    }

    // If signup confirmation link was ever clicked directly, still sign out and require manual login
    if (type === "signup") {
      await supabase.auth.signOut();
      const loginUrl = new URL("/login", origin);
      loginUrl.searchParams.set("verified", "1");
      if (data.user.email) {
        loginUrl.searchParams.set("email", data.user.email);
      }
      return NextResponse.redirect(loginUrl);
    }

    if (type === "recovery") {
      return NextResponse.redirect(new URL("/reset-password", origin));
    }

    authenticatedUserId = data.user.id;
    authenticatedEmail = data.user.email ?? null;
    authenticatedMeta = data.user.user_metadata ?? {};
  }

  if (!authenticatedUserId) {
    const loginUrl = new URL("/login", origin);
    loginUrl.searchParams.set(
      "error",
      "Authentication could not be completed. Please sign in again."
    );
    return NextResponse.redirect(loginUrl);
  }

  // If this callback is specifically for password recovery, allow direct handoff to /reset-password
  if (next === "/reset-password") {
    return NextResponse.redirect(new URL("/reset-password", origin));
  }

  // Validate profile (ensure profile exists for Google OAuth users, always defaulting to 'student')
  let { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", authenticatedUserId)
    .maybeSingle();

  if (!profile && authenticatedEmail) {
    try {
      const admin = createAdminClient();
      const { data: studentRole } = await admin
        .from("roles")
        .select("id")
        .eq("name", "student")
        .single();

      if (studentRole) {
        const fullName =
          (typeof authenticatedMeta.full_name === "string" &&
            authenticatedMeta.full_name.trim()) ||
          (typeof authenticatedMeta.name === "string" &&
            authenticatedMeta.name.trim()) ||
          authenticatedEmail.split("@")[0];

        const avatarUrl =
          typeof authenticatedMeta.avatar_url === "string"
            ? authenticatedMeta.avatar_url
            : typeof authenticatedMeta.picture === "string"
            ? authenticatedMeta.picture
            : null;

        const { data: created } = await admin
          .from("profiles")
          .upsert(
            {
              id: authenticatedUserId,
              role_id: studentRole.id,
              role: "student",
              full_name: fullName,
              email: authenticatedEmail.toLowerCase(),
              avatar_url: avatarUrl,
              is_active: true,
              last_login_at: new Date().toISOString(),
            },
            { onConflict: "id" }
          )
          .select("role, is_active")
          .single();

        profile = created;
      }
    } catch {
      // Fallback safely to student role if service key isn't configured in dev
    }
  } else {
    // Record login timestamp
    await supabase
      .from("profiles")
      .update({ last_login_at: new Date().toISOString() })
      .eq("id", authenticatedUserId);
  }

  if (profile && !profile.is_active) {
    await supabase.auth.signOut();
    const loginUrl = new URL("/login", origin);
    loginUrl.searchParams.set("error", "account_deactivated");
    return NextResponse.redirect(loginUrl);
  }

  const role = profile?.role ?? "student";
  const isAdmin = role === "admin" || role === "super_admin";

  if (isSafeRelativePath(next)) {
    if (next.startsWith("/admin") && !isAdmin) {
      return NextResponse.redirect(new URL("/student/dashboard", origin));
    }
    return NextResponse.redirect(new URL(next, origin));
  }

  const defaultDestination = isAdmin ? "/admin/dashboard" : "/student/dashboard";
  authLog("oauth_callback_redirect", {
    userId: authenticatedUserId,
    role,
    destination: defaultDestination,
  });
  return NextResponse.redirect(new URL(defaultDestination, origin));
}
