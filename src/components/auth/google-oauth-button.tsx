"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface GoogleOAuthButtonProps {
  redirectTo?: string | null;
  disabled?: boolean;
  onError?: (message: string) => void;
  label?: string;
}

export function GoogleOAuthButton({
  redirectTo,
  disabled,
  onError,
  label = "Continue with Google",
}: GoogleOAuthButtonProps) {
  const [loading, setLoading] = React.useState(false);

  const handleGoogleOAuth = async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      if (redirectTo && redirectTo.startsWith("/") && !redirectTo.startsWith("//")) {
        callbackUrl.searchParams.set("next", redirectTo);
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl.toString(),
          queryParams: {
            access_type: "offline",
            prompt: "select_account",
          },
        },
      });

      if (error) {
        onError?.(error.message);
        setLoading(false);
      }
    } catch {
      onError?.("Unable to initiate Google sign-in. Please try again.");
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleGoogleOAuth}
      disabled={disabled || loading}
      className="inline-flex h-10 w-full items-center justify-center gap-2.5 rounded border border-[#383838] bg-[#202020] px-4 text-sm font-medium text-white transition-colors hover:bg-[#2A2A2A] hover:border-[#4A4A4A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58A6FF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D2635] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin text-[#58A6FF]" />
      ) : (
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            fill="#4285F4"
          />
          <path
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            fill="#34A853"
          />
          <path
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            fill="#FBBC05"
          />
          <path
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            fill="#EA4335"
          />
        </svg>
      )}
      {loading ? "Redirecting to Google..." : label}
    </button>
  );
}

export function AuthDivider({ label = "Or continue with email" }: { label?: string }) {
  return (
    <div className="relative flex items-center">
      <div className="flex-1 border-t border-[#1D394A]" />
      <span className="px-3 text-[11px] font-medium uppercase tracking-wider text-[#8599A6]">
        {label}
      </span>
      <div className="flex-1 border-t border-[#1D394A]" />
    </div>
  );
}
