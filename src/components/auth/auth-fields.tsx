"use client";

import * as React from "react";
import { Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export const AuthInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }
>(({ className, hasError, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded border bg-[#091A24] px-3.5 text-sm text-white placeholder:text-[#6E8391] transition-colors",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58A6FF]/25",
      hasError
        ? "border-red-400/80 focus-visible:border-red-400"
        : "border-[#254457] hover:border-[#345B73] focus-visible:border-[#58A6FF]",
      "disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
));
AuthInput.displayName = "AuthInput";

export const AuthPasswordInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { hasError?: boolean }
>(({ className, hasError, ...props }, ref) => {
  const [visible, setVisible] = React.useState(false);

  return (
    <div className="relative">
      <AuthInput
        ref={ref}
        type={visible ? "text" : "password"}
        hasError={hasError}
        className={cn("pr-10", className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded text-[#8FA2B0] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58A6FF] cursor-pointer"
        aria-label={visible ? "Hide password" : "Show password"}
        tabIndex={-1}
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
});
AuthPasswordInput.displayName = "AuthPasswordInput";

interface AuthFieldProps {
  id: string;
  label: string;
  error?: string;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
}

export function AuthField({
  id,
  label,
  error,
  rightSlot,
  children,
}: AuthFieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-xs font-medium tracking-wide text-[#D4DEE5]"
        >
          {label}
        </label>
        {rightSlot}
      </div>
      {children}
      {error && (
        <p role="alert" className="text-xs text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}

interface AuthPrimaryButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  loadingLabel?: string;
}

export function AuthPrimaryButton({
  loading,
  loadingLabel,
  children,
  className,
  disabled,
  ...props
}: AuthPrimaryButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={cn(
        "inline-flex h-10 w-full items-center justify-center gap-2 rounded bg-[#58A6FF] px-4 text-sm font-semibold text-[#071822] transition-colors cursor-pointer",
        "hover:bg-[#73B5FF] active:bg-[#4796F0]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58A6FF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D2635]",
        "disabled:cursor-not-allowed disabled:opacity-55",
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {loading && loadingLabel ? loadingLabel : children}
    </button>
  );
}

export function PasswordChecklist({ password }: { password: string }) {
  const rules = [
    { label: "8+ characters", ok: password.length >= 8 },
    { label: "Uppercase letter", ok: /[A-Z]/.test(password) },
    { label: "Lowercase letter", ok: /[a-z]/.test(password) },
    { label: "Number", ok: /[0-9]/.test(password) },
  ];

  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-1 pt-1">
      {rules.map((r) => (
        <div
          key={r.label}
          className={cn(
            "flex items-center gap-1.5 text-[11px] transition-colors",
            r.ok ? "text-emerald-300" : "text-[#7E92A0]"
          )}
        >
          <Check
            className={cn(
              "h-3 w-3 shrink-0",
              r.ok ? "text-emerald-400" : "text-[#476070]"
            )}
          />
          <span>{r.label}</span>
        </div>
      ))}
    </div>
  );
}
