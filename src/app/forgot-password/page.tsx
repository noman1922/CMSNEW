"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2, RefreshCw } from "lucide-react";
import type { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { forgotPasswordSchema } from "@/lib/validations";
import { AuthShell } from "@/components/auth/auth-shell";
import {
  AuthField,
  AuthInput,
  AuthPrimaryButton,
} from "@/components/auth/auth-fields";
import { AuthAlert } from "@/components/auth/auth-alert";
import { toast } from "sonner";

type ForgotValues = z.infer<typeof forgotPasswordSchema>;

function ForgotPasswordView() {
  const searchParams = useSearchParams();
  const urlError = searchParams.get("error");
  const [sentEmail, setSentEmail] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(urlError);
  const [cooldown, setCooldown] = React.useState(0);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const sendResetEmail = async (emailAddress: string) => {
    setErrorMsg(null);
    const normalized = emailAddress.trim().toLowerCase();
    const supabase = createClient();
    const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;

    const { error } = await supabase.auth.resetPasswordForEmail(normalized, {
      redirectTo,
    });

    if (error) {
      const lower = error.message.toLowerCase();
      if (lower.includes("rate limit") || lower.includes("security purposes")) {
        setErrorMsg(
          "Too many password reset requests. Please wait a minute before trying again."
        );
      } else {
        setErrorMsg(error.message);
      }
      return false;
    }

    setSentEmail(normalized);
    setCooldown(60);
    toast.success("Password reset instructions sent.");
    return true;
  };

  const onSubmit = async (values: ForgotValues) => {
    await sendResetEmail(values.email);
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your registered email address and we will send a secure password recovery link."
      eyebrow="Account Recovery"
      topAction={{
        prefix: "Remembered your password?",
        label: "Sign in",
        href: "/login",
      }}
      footer={
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 font-medium text-[#58A6FF] hover:text-[#79B8FF] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Sign In
        </Link>
      }
    >
      {sentEmail ? (
        <div className="space-y-5">
          {errorMsg && <AuthAlert variant="error">{errorMsg}</AuthAlert>}

          <AuthAlert variant="success" title="Reset link sent">
            If an account exists for{" "}
            <span className="font-semibold text-white">{sentEmail}</span>, a
            password recovery email has been dispatched. Open the link in that
            email to set a new password.
          </AuthAlert>

          <div className="flex items-center justify-between rounded border border-[#1A3444] bg-[#0A202D] px-3.5 py-2.5 text-xs">
            <span className="text-[#B8C4CC]">Didn&apos;t receive the email?</span>
            {cooldown > 0 ? (
              <span className="font-medium text-[#8FA2B0] tabular-nums">
                Resend in {cooldown}s
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void sendResetEmail(sentEmail)}
                className="inline-flex items-center gap-1.5 font-medium text-[#58A6FF] hover:text-[#79B8FF] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Send again
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setSentEmail(null);
              setErrorMsg(null);
            }}
            className="w-full text-center text-xs font-medium text-[#B8C4CC] hover:text-white transition-colors cursor-pointer"
          >
            Use a different email address
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {errorMsg && <AuthAlert variant="error">{errorMsg}</AuthAlert>}

          <AuthField
            id="email"
            label="Registered email address"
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

          <AuthPrimaryButton
            type="submit"
            loading={isSubmitting}
            loadingLabel="Sending recovery email..."
          >
            Send Reset Link
          </AuthPrimaryButton>
        </form>
      )}
    </AuthShell>
  );
}

export default function ForgotPasswordPage() {
  return (
    <React.Suspense
      fallback={
        <AuthShell
          title="Reset your password"
          subtitle="Enter your registered email address and we will send a secure password recovery link."
          eyebrow="Account Recovery"
        >
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-[#58A6FF]" />
          </div>
        </AuthShell>
      }
    >
      <ForgotPasswordView />
    </React.Suspense>
  );
}
