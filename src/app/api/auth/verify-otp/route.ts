import { NextResponse } from "next/server";
import { createClient as createStatelessClient } from "@supabase/supabase-js";
import { createClient as createServerCookieClient } from "@/lib/supabase/server";
import { otpVerifySchema } from "@/lib/validations";

/**
 * Verifies a 6-digit signup email OTP via Supabase Auth without persisting
 * an authenticated session in the browser. After successful verification,
 * any existing session is explicitly cleared so the user MUST log in manually.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = otpVerifySchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Please provide a valid email address and 6-digit code.",
      },
      { status: 400 }
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return NextResponse.json(
      { error: "Authentication service is not configured." },
      { status: 500 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const token = parsed.data.token;

  // Use a stateless Supabase anon client so verifyOtp never writes auth cookies
  const statelessSupabase = createStatelessClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await statelessSupabase.auth.verifyOtp({
    email,
    token,
    type: "signup",
  });

  if (error) {
    const lower = error.message.toLowerCase();
    let friendly = error.message;
    if (lower.includes("expired")) {
      friendly =
        "This verification code has expired. Please request a new 6-digit code.";
    } else if (lower.includes("invalid") || lower.includes("token")) {
      friendly =
        "Invalid or expired verification code. Please check the 6 digits and try again.";
    }
    return NextResponse.json({ error: friendly }, { status: 400 });
  }

  // Immediately revoke the transient session established during verifyOtp
  if (data.session) {
    await statelessSupabase.auth.signOut().catch(() => {});
  }

  // Also ensure no stale cookie session exists on this browser
  try {
    const cookieSupabase = await createServerCookieClient();
    await cookieSupabase.auth.signOut();
  } catch {
    // Ignore if no cookie session exists
  }

  return NextResponse.json({
    verified: true,
    email,
    message:
      "Email verified successfully. Please sign in with your credentials.",
  });
}
