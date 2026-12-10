import * as React from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface AuthAlertProps {
  variant: "error" | "success" | "info";
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function AuthAlert({
  variant,
  title,
  children,
  className,
}: AuthAlertProps) {
  const styles = {
    error: "border-red-400/35 bg-red-950/45 text-red-200",
    success: "border-emerald-400/35 bg-emerald-950/40 text-emerald-200",
    info: "border-[#58A6FF]/35 bg-[#58A6FF]/10 text-[#CFE5FF]",
  }[variant];

  const Icon =
    variant === "error"
      ? AlertCircle
      : variant === "success"
      ? CheckCircle2
      : Info;

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded border px-3.5 py-3 text-xs leading-relaxed",
        styles,
        className
      )}
    >
      <Icon className="h-4 w-4 shrink-0 mt-0.5" />
      <div className="space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
