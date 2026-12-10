import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authLog } from "@/lib/auth-logger";

const PUBLIC_AUTH_ROUTES = [
  "/login",
  "/register",
  "/verify-otp",
  "/forgot-password",
  "/reset-password",
];

// Auth routes that should NOT auto-redirect away when a temporary session exists
// (e.g., password recovery session or post-OTP signout transition)
const PASS_THROUGH_AUTH_ROUTES = ["/reset-password", "/verify-otp"];

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: {
          name: string;
          value: string;
          options?: CookieOptions;
        }[]
      ) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isAdminRoute = pathname.startsWith("/admin");
  const isStudentRoute = pathname.startsWith("/student");
  const isPublicAuthRoute = PUBLIC_AUTH_ROUTES.some((route) =>
    pathname.startsWith(route)
  );
  const isPassThroughAuthRoute = PASS_THROUGH_AUTH_ROUTES.some((route) =>
    pathname.startsWith(route)
  );

  // Unauthenticated access to protected routes
  if (!user && (isAdminRoute || isStudentRoute)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("redirectTo", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && (isAdminRoute || isStudentRoute || isPublicAuthRoute)) {
    // Enforce email verification for email/password accounts before accessing dashboards
    const isEmailVerified = Boolean(user.email_confirmed_at);
    if (!isEmailVerified && (isAdminRoute || isStudentRoute)) {
      await supabase.auth.signOut();
      const verifyUrl = request.nextUrl.clone();
      verifyUrl.pathname = "/verify-otp";
      if (user.email) verifyUrl.searchParams.set("email", user.email);
      verifyUrl.searchParams.set("reason", "unverified");
      return NextResponse.redirect(verifyUrl);
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError && (isAdminRoute || isStudentRoute)) {
      authLog("middleware_profile_error", {
        userId: user.id,
        pathname,
        errorCode: profileError.code,
      });
    }

    // Block deactivated users
    if (profile && !profile.is_active && (isAdminRoute || isStudentRoute)) {
      await supabase.auth.signOut();
      authLog("middleware_deactivated_redirect", { userId: user.id, pathname });
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("error", "account_deactivated");
      return NextResponse.redirect(loginUrl);
    }

    const role = profile?.role ?? "student";
    const isAdmin = role === "admin" || role === "super_admin";

    // Prevent students from accessing admin routes
    if (isAdminRoute && !isAdmin) {
      authLog("middleware_student_blocked_admin", { userId: user.id, pathname });
      const studentUrl = request.nextUrl.clone();
      studentUrl.pathname = "/student/dashboard";
      return NextResponse.redirect(studentUrl);
    }

    // Redirect verified signed-in users away from login/register/forgot-password pages
    // Only redirect when a valid profile record exists to prevent redirect loops
    // if database migrations have not yet been applied.
    if (
      isPublicAuthRoute &&
      !isPassThroughAuthRoute &&
      isEmailVerified &&
      profile &&
      profile.is_active
    ) {
      const destination = isAdmin ? "/admin/dashboard" : "/student/dashboard";
      authLog("middleware_auth_page_redirect", {
        userId: user.id,
        role,
        destination,
      });
      const targetUrl = request.nextUrl.clone();
      targetUrl.pathname = destination;
      return NextResponse.redirect(targetUrl);
    }
  }

  return supabaseResponse;
}
