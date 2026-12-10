"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, MailCheck, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { AuthShell } from "@/components/auth/auth-shell";
import {
  AuthField,
  AuthInput,
  AuthPrimaryButton,
} from "@/components/auth/auth-fields";
import { AuthAlert } from "@/components/auth/auth-alert";
import { OtpInput } from "@/components/auth/otp-input";
import { toast } from "sonner";

const RESEND_COOLDOWN_SECONDS = 60;

function VerifyOtpView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryEmail = searchParams.get("email") ?? "";
  const sentFlag = searchParams.get("sent") === "1";
  const reason = searchParams.get("reason");

  const [email, setEmail] = React.useState(queryEmail);
  const [editingEmail, setEditingEmail] = React.useState(!queryEmail);
  const [otp, setOtp] = React.useState("");
  const [verifying, setVerifying] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [cooldown, setCooldown] = React.useState(
    sentFlag ? RESEND_COOLDOWN_SECONDS : 0
  );
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [infoMsg, setInfoMsg] = React.useState<string | null>(
    reason === "unverified"
      ? "Please verify your email address with the 6-digit code before signing in."
      : null
  );
  const [verifiedSuccess, setVerifiedSuccess] = React.useState(false);

  // Fallback to sessionStorage email if query param wasn't present
  React.useEffect(() => {
    if (!email) {
      try {
        const stored = sessionStorage.getItem("aci_pending_otp_email");
        if (stored) {
          setEmail(stored);
          setEditingEmail(false);
        }
      } catch {
        // Ignore storage restrictions
      }
    }
  }, [email]);

  // Resend countdown timer
  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const submitVerification = async (codeToVerify: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanToken = codeToVerify.replace(/\D/g, "");

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg("Please enter the email address you registered with.");
      setEditingEmail(true);
      return;
    }

    if (cleanToken.length !== 6) {
      setErrorMsg("Please enter all 6 digits of your verification code.");
      return;
    }

    setErrorMsg(null);
    setInfoMsg(null);
    setVerifying(true);

    try {
      const response = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cleanEmail,
          token: cleanToken,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setErrorMsg(
          data.error ||
            "Invalid or expired verification code. Please check the code or request a new one."
        );
        setVerifying(false);
        return;
      }

      // Belt-and-suspenders: ensure no browser Supabase session persists
      try {
        const supabase = createClient();
        await supabase.auth.signOut({ scope: "local" });
        sessionStorage.removeItem("aci_pending_otp_email");
      } catch {
        // Non-blocking cleanup
      }

      setVerifiedSuccess(true);
      toast.success("Email verified! Please sign in with your credentials.");

      window.setTimeout(() => {
        router.replace(
          `/login?verified=1&email=${encodeURIComponent(cleanEmail)}`
        );
      }, 1400);
    } catch {
      setErrorMsg(
        "Network error while verifying code. Please check your connection and try again."
      );
      setVerifying(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitVerification(otp);
  };

  const handleResendCode = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg("Enter a valid registered email address to resend the code.");
      setEditingEmail(true);
      return;
    }

    setErrorMsg(null);
    setInfoMsg(null);
    setResending(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: cleanEmail,
      });

      if (error) {
        const lower = error.message.toLowerCase();
        if (lower.includes("rate limit") || lower.includes("security purposes")) {
          setErrorMsg(
            "Please wait a moment before requesting another verification code."
          );
        } else {
          setErrorMsg(error.message);
        }
        setResending(false);
        return;
      }

      setOtp("");
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setInfoMsg(`A new 6-digit verification code has been sent to ${cleanEmail}.`);
      toast.success("New verification code sent.");
    } catch {
      setErrorMsg("Unable to resend verification code right now.");
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthShell
      title="Verify your email address"
      subtitle="A six-digit verification code has been sent to your email. Enter the code below to confirm your account."
      eyebrow="Email Verification"
      topAction={{
        prefix: "Already verified?",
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
      {verifiedSuccess ? (
        <div className="space-y-4 py-2">
          <AuthAlert variant="success" title="Email verified successfully">
            Your ACI CareerEDGE account is now verified. Redirecting you to the
            Sign In page so you can log in with your credentials...
          </AuthAlert>
          <div className="flex items-center justify-center gap-2 text-xs text-[#B8C4CC] pt-1">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#58A6FF]" />
            Taking you to Sign In...
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {errorMsg && <AuthAlert variant="error">{errorMsg}</AuthAlert>}
          {infoMsg && !errorMsg && <AuthAlert variant="info">{infoMsg}</AuthAlert>}

          {/* Target Email Display / Edit */}
          {editingEmail ? (
            <AuthField id="verify-email" label="Registered email address">
              <AuthInput
                id="verify-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                disabled={verifying}
              />
            </AuthField>
          ) : (
            <div className="flex items-center justify-between gap-3 rounded border border-[#1E3B4D] bg-[#091A24] px-3.5 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <MailCheck className="h-4 w-4 shrink-0 text-[#58A6FF]" />
                <div className="min-w-0">
                  <p className="text-[11px] text-[#8FA2B0]">Code sent to</p>
                  <p className="truncate text-sm font-medium text-white">
                    {email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingEmail(true)}
                className="shrink-0 text-xs font-medium text-[#58A6FF] hover:text-[#79B8FF] cursor-pointer"
              >
                Change
              </button>
            </div>
          )}

          {/* 6-Digit OTP Input Boxes */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium tracking-wide text-[#D4DEE5]">
                Six-digit verification code
              </span>
              <span className="text-[11px] text-[#8FA2B0]">
                Paste or type 6 digits
              </span>
            </div>
            <OtpInput
              value={otp}
              onChange={(val) => {
                setOtp(val);
                if (errorMsg) setErrorMsg(null);
              }}
              disabled={verifying}
              hasError={Boolean(errorMsg)}
              onComplete={(code) => {
                void submitVerification(code);
              }}
            />
          </div>

          <AuthPrimaryButton
            type="submit"
            loading={verifying}
            loadingLabel="Verifying code..."
            disabled={otp.replace(/\D/g, "").length !== 6}
          >
            Verify Email
          </AuthPrimaryButton>

          {/* Resend Code with Countdown */}
          <div className="flex items-center justify-between rounded border border-[#1A3444] bg-[#0A202D] px-3.5 py-2.5 text-xs">
            <span className="text-[#B8C4CC]">Didn&apos;t receive the code?</span>
            {cooldown > 0 ? (
              <span className="font-medium text-[#8FA2B0] tabular-nums">
                Resend in {cooldown}s
              </span>
            ) : (
              <button
                type="button"
                onClick={handleResendCode}
                disabled={resending || verifying}
                className="inline-flex items-center gap-1.5 font-medium text-[#58A6FF] hover:text-[#79B8FF] disabled:opacity-50 cursor-pointer"
              >
                {resending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Resend Code
              </button>
            )}
          </div>
        </form>
      )}
    </AuthShell>
  );
}

export default function VerifyOtpPage() {
  return (
    <React.Suspense
      fallback={
        <AuthShell
          title="Verify your email address"
          subtitle="A six-digit verification code has been sent to your email. Enter the code below to confirm your account."
          eyebrow="Email Verification"
        >
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-[#58A6FF]" />
          </div>
        </AuthShell>
      }
    >
      <VerifyOtpView />
    </React.Suspense>
  );
}
