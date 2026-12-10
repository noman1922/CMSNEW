"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import type { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { loginSchema } from "@/lib/validations";
import { AuthShell } from "@/components/auth/auth-shell";
import {
  AuthField,
  AuthInput,
  AuthPasswordInput,
  AuthPrimaryButton,
} from "@/components/auth/auth-fields";
import { AuthAlert } from "@/components/auth/auth-alert";
import {
  AuthDivider,
  GoogleOAuthButton,
} from "@/components/auth/google-oauth-button";
import { toast } from "sonner";

type LoginValues = z.infer<typeof loginSchema>;

function LoginView() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectTo");
  const prefillEmail = searchParams.get("email") ?? "";
  const verifiedFlag = searchParams.get("verified") === "1";
  const resetFlag = searchParams.get("reset") === "1";
  const urlError = searchParams.get("error");

  const [authError, setAuthError] = React.useState<string | null>(
    urlError === "account_deactivated"
      ? "Your account has been deactivated by an administrator. Contact your organization support desk for assistance."
      : urlError
  );
  const [unverifiedEmail, setUnverifiedEmail] = React.useState<string | null>(
    null
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: prefillEmail,
      password: "",
      remember: true,
    },
  });

  const onSubmit = async (values: LoginValues) => {
    setAuthError(null);
    setUnverifiedEmail(null);
    const normalizedEmail = values.email.trim().toLowerCase();

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password: values.password,
      });

      if (error) {
        const lower = error.message.toLowerCase();
        if (
          lower.includes("email not confirmed") ||
          lower.includes("not confirmed")
        ) {
          setUnverifiedEmail(normalizedEmail);
          setAuthError(
            "Your email address is not verified yet. Please enter your 6-digit verification code before signing in."
          );
          return;
        }
        if (lower.includes("invalid login credentials")) {
          setAuthError("Incorrect email address or password. Please try again.");
          return;
        }
        setAuthError(error.message);
        return;
      }

      if (!data.user) {
        setAuthError("Authentication did not return a user session.");
        return;
      }

      // Verify persisted session cookies, profile, account status, and role
      // on the server before navigating to the role-appropriate dashboard.
      const verifyRes = await fetch("/api/auth/post-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ redirectTo }),
      });

      const verifyData = await verifyRes.json().catch(() => ({}));

      if (!verifyRes.ok) {
        if (verifyData.code === "email_unverified") {
          setUnverifiedEmail(verifyData.email || normalizedEmail);
        }
        setAuthError(
          verifyData.error ||
            "Unable to verify your profile and role. Please try again."
        );
        return;
      }

      const destination =
        typeof verifyData.redirectTo === "string"
          ? verifyData.redirectTo
          : "/student/dashboard";

      toast.success("Signed in successfully.");
      // Use full navigation so Server Components and middleware always read
      // the newly established auth cookies without client-router cache races.
      window.location.assign(destination);
    } catch {
      setAuthError("Unable to complete sign-in right now. Please try again.");
    }
  };

  return (
    <AuthShell
      title="Sign in to your account"
      subtitle="Enter your ACI CareerEDGE credentials or continue with Google."
      topAction={{
        prefix: "New to ACI CareerEDGE?",
        label: "Create account",
        href: "/register",
      }}
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link
            href="/register"
            className="font-medium text-[#58A6FF] hover:text-[#79B8FF] transition-colors"
          >
            Create an account
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        {verifiedFlag && !authError && (
          <AuthAlert variant="success" title="Email verified successfully">
            Your email address has been confirmed. Sign in below with your
            credentials to access your dashboard.
          </AuthAlert>
        )}

        {resetFlag && !authError && (
          <AuthAlert variant="success" title="Password updated">
            Your password has been reset. Please sign in with your new password.
          </AuthAlert>
        )}

        {authError && (
          <AuthAlert variant="error">
            <p>{authError}</p>
            {unverifiedEmail && (
              <Link
                href={`/verify-otp?email=${encodeURIComponent(unverifiedEmail)}`}
                className="mt-1.5 inline-block font-semibold text-[#58A6FF] hover:underline"
              >
                Verify email with 6-digit code &rarr;
              </Link>
            )}
          </AuthAlert>
        )}

        <GoogleOAuthButton
          redirectTo={redirectTo}
          disabled={isSubmitting}
          onError={(msg) => setAuthError(msg)}
          label="Continue with Google"
        />

        <AuthDivider label="Or sign in with email" />

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <AuthField
            id="email"
            label="Email address"
            error={errors.email?.message}
          >
            <AuthInput
              id="email"
              type="email"
              autoComplete="email"
              placeholder="name@company.com"
              hasError={Boolean(errors.email)}
              {...register("email")}
            />
          </AuthField>

          <AuthField
            id="password"
            label="Password"
            error={errors.password?.message}
            rightSlot={
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-[#58A6FF] hover:text-[#79B8FF] transition-colors"
              >
                Forgot password?
              </Link>
            }
          >
            <AuthPasswordInput
              id="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              hasError={Boolean(errors.password)}
              {...register("password")}
            />
          </AuthField>

          <div className="flex items-center justify-between pt-0.5">
            <label
              htmlFor="remember"
              className="inline-flex items-center gap-2 text-xs text-[#B8C4CC] cursor-pointer select-none"
            >
              <input
                id="remember"
                type="checkbox"
                className="h-3.5 w-3.5 rounded border-[#315064] bg-[#091A24] accent-[#58A6FF]"
                {...register("remember")}
              />
              Remember me on this device
            </label>
          </div>

          <AuthPrimaryButton
            type="submit"
            loading={isSubmitting}
            loadingLabel="Signing in..."
          >
            Sign In
          </AuthPrimaryButton>
        </form>
      </div>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense
      fallback={
        <AuthShell
          title="Sign in to your account"
          subtitle="Enter your ACI CareerEDGE credentials or continue with Google."
          topAction={{
            prefix: "New to ACI CareerEDGE?",
            label: "Create account",
            href: "/register",
          }}
        >
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-[#58A6FF]" />
          </div>
        </AuthShell>
      }
    >
      <LoginView />
    </React.Suspense>
  );
}
