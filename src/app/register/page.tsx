"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { registerSchema } from "@/lib/validations";
import { AuthShell } from "@/components/auth/auth-shell";
import {
  AuthField,
  AuthInput,
  AuthPasswordInput,
  AuthPrimaryButton,
  PasswordChecklist,
} from "@/components/auth/auth-fields";
import { AuthAlert } from "@/components/auth/auth-alert";
import {
  AuthDivider,
  GoogleOAuthButton,
} from "@/components/auth/google-oauth-button";
import { toast } from "sonner";

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const [authError, setAuthError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
      acceptTerms: false,
    },
  });

  const passwordValue = watch("password") ?? "";

  const onSubmit = async (values: RegisterValues) => {
    setAuthError(null);
    const normalizedEmail = values.email.trim().toLowerCase();

    try {
      const supabase = createClient();

      // Role is never accepted from the client; PostgreSQL trigger handle_new_user()
      // strictly assigns the 'student' role by default.
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password: values.password,
        options: {
          data: {
            full_name: values.fullName.trim(),
          },
        },
      });

      if (error) {
        const lower = error.message.toLowerCase();
        if (
          lower.includes("already registered") ||
          lower.includes("already exists")
        ) {
          setAuthError(
            "An account with this email address already exists. Please sign in instead."
          );
          return;
        }
        if (lower.includes("rate limit")) {
          setAuthError(
            "Too many verification emails requested. Please wait a minute before trying again."
          );
          return;
        }
        setAuthError(error.message);
        return;
      }

      // Supabase returns an empty identities array when attempting to sign up
      // with an email that already has a confirmed account.
      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        setAuthError(
          "An account with this email address already exists. Please sign in instead."
        );
        return;
      }

      // Ensure registration never leaves an automatic authenticated session
      if (data.session) {
        await supabase.auth.signOut();
      }

      try {
        sessionStorage.setItem("aci_pending_otp_email", normalizedEmail);
      } catch {
        // Ignore storage restrictions
      }

      toast.success("Verification code sent to your email address.");
      router.push(
        `/verify-otp?email=${encodeURIComponent(normalizedEmail)}&sent=1`
      );
    } catch {
      setAuthError("Unable to create your account right now. Please try again.");
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Register with your email to receive a 6-digit verification code."
      topAction={{
        prefix: "Already have an account?",
        label: "Sign in",
        href: "/login",
      }}
      footer={
        <>
          Already registered?{" "}
          <Link
            href="/login"
            className="font-medium text-[#58A6FF] hover:text-[#79B8FF] transition-colors"
          >
            Sign in to your account
          </Link>
        </>
      }
    >
      <div className="space-y-5">
        {authError && <AuthAlert variant="error">{authError}</AuthAlert>}

        <GoogleOAuthButton
          disabled={isSubmitting}
          onError={(msg) => setAuthError(msg)}
          label="Continue with Google"
        />

        <AuthDivider label="Or register with email" />

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <AuthField
            id="fullName"
            label="Full name"
            error={errors.fullName?.message}
          >
            <AuthInput
              id="fullName"
              type="text"
              autoComplete="name"
              placeholder="Enter your full name"
              hasError={Boolean(errors.fullName)}
              {...register("fullName")}
            />
          </AuthField>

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
          >
            <AuthPasswordInput
              id="password"
              autoComplete="new-password"
              placeholder="Create a strong password"
              hasError={Boolean(errors.password)}
              {...register("password")}
            />
            <PasswordChecklist password={passwordValue} />
          </AuthField>

          <AuthField
            id="confirmPassword"
            label="Confirm password"
            error={errors.confirmPassword?.message}
          >
            <AuthPasswordInput
              id="confirmPassword"
              autoComplete="new-password"
              placeholder="Re-enter your password"
              hasError={Boolean(errors.confirmPassword)}
              {...register("confirmPassword")}
            />
          </AuthField>

          <div className="space-y-1 pt-0.5">
            <label
              htmlFor="acceptTerms"
              className="flex items-start gap-2.5 text-xs leading-relaxed text-[#B8C4CC] cursor-pointer select-none"
            >
              <input
                id="acceptTerms"
                type="checkbox"
                className="mt-0.5 h-3.5 w-3.5 rounded border-[#315064] bg-[#091A24] accent-[#58A6FF]"
                {...register("acceptTerms")}
              />
              <span>
                I agree to the ACI CareerEDGE Terms of Use and Assessment
                Integrity Policy.
              </span>
            </label>
            {errors.acceptTerms && (
              <p role="alert" className="text-xs text-red-300">
                {errors.acceptTerms.message}
              </p>
            )}
          </div>

          <AuthPrimaryButton
            type="submit"
            loading={isSubmitting}
            loadingLabel="Creating account..."
          >
            Create Account
          </AuthPrimaryButton>
        </form>
      </div>
    </AuthShell>
  );
}
