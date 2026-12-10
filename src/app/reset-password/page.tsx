"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Loader2 } from "lucide-react";
import type { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { resetPasswordSchema } from "@/lib/validations";
import { AuthShell } from "@/components/auth/auth-shell";
import {
  AuthField,
  AuthPasswordInput,
  AuthPrimaryButton,
  PasswordChecklist,
} from "@/components/auth/auth-fields";
import { AuthAlert } from "@/components/auth/auth-alert";
import { toast } from "sonner";

type ResetValues = z.infer<typeof resetPasswordSchema>;

export default function ResetPasswordPage() {
  const router = useRouter();
  const [sessionState, setSessionState] = React.useState<
    "checking" | "valid" | "invalid"
  >("checking");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [completed, setCompleted] = React.useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const passwordValue = watch("password") ?? "";

  // Validate active recovery session before allowing password update
  React.useEffect(() => {
    let mounted = true;
    const supabase = createClient();

    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!mounted) return;
      if (session?.user) {
        setSessionState("valid");
      } else {
        setSessionState("invalid");
      }
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (
        (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") &&
        session?.user
      ) {
        setSessionState("valid");
      }
    });

    void checkSession();

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const onSubmit = async (values: ResetValues) => {
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: values.password,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      // Sign out the temporary recovery session so user manually logs in with new password
      await supabase.auth.signOut();
      setCompleted(true);
      toast.success("Password updated successfully.");

      window.setTimeout(() => {
        router.replace("/login?reset=1");
      }, 1200);
    } catch {
      setErrorMsg("Unable to update password right now. Please try again.");
    }
  };

  return (
    <AuthShell
      title="Set a new password"
      subtitle="Choose a strong password to secure your ACI CareerEDGE account."
      eyebrow="Password Reset"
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
      {sessionState === "checking" ? (
        <div className="flex flex-col items-center justify-center py-8 gap-3 text-xs text-[#B8C4CC]">
          <Loader2 className="h-5 w-5 animate-spin text-[#58A6FF]" />
          <span>Validating recovery session...</span>
        </div>
      ) : sessionState === "invalid" ? (
        <div className="space-y-4">
          <AuthAlert variant="error" title="Invalid or expired reset link">
            Your password recovery session is missing or has expired. Request a
            new password reset email to continue.
          </AuthAlert>
          <Link
            href="/forgot-password"
            className="inline-flex h-10 w-full items-center justify-center rounded bg-[#58A6FF] px-4 text-sm font-semibold text-[#071822] hover:bg-[#73B5FF] transition-colors"
          >
            Request New Reset Link
          </Link>
        </div>
      ) : completed ? (
        <div className="space-y-4 py-2">
          <AuthAlert variant="success" title="Password updated">
            Your password has been changed successfully. Redirecting you to Sign
            In...
          </AuthAlert>
          <div className="flex items-center justify-center gap-2 text-xs text-[#B8C4CC]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#58A6FF]" />
            Taking you to Sign In...
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {errorMsg && <AuthAlert variant="error">{errorMsg}</AuthAlert>}

          <AuthField
            id="password"
            label="New password"
            error={errors.password?.message}
          >
            <AuthPasswordInput
              id="password"
              autoComplete="new-password"
              placeholder="Enter a new strong password"
              hasError={Boolean(errors.password)}
              {...register("password")}
            />
            <PasswordChecklist password={passwordValue} />
          </AuthField>

          <AuthField
            id="confirmPassword"
            label="Confirm new password"
            error={errors.confirmPassword?.message}
          >
            <AuthPasswordInput
              id="confirmPassword"
              autoComplete="new-password"
              placeholder="Re-enter your new password"
              hasError={Boolean(errors.confirmPassword)}
              {...register("confirmPassword")}
            />
          </AuthField>

          <AuthPrimaryButton
            type="submit"
            loading={isSubmitting}
            loadingLabel="Updating password..."
          >
            Update Password
          </AuthPrimaryButton>
        </form>
      )}
    </AuthShell>
  );
}
