"use client";

import * as React from "react";
import { Badge as AstryxBadge, type BadgeVariant } from "@astryxdesign/core/Badge";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#58A6FF]/40 bg-[#58A6FF]/15 text-[#79B8FF]",
        secondary: "border-[#254457] bg-[#133143] text-[#C8D4DC]",
        success: "border-emerald-400/35 bg-emerald-500/15 text-emerald-300",
        warning: "border-amber-400/35 bg-amber-500/15 text-amber-200",
        destructive: "border-red-400/35 bg-red-500/15 text-red-300",
        info: "border-[#58A6FF]/40 bg-[#58A6FF]/15 text-[#79B8FF]",
        purple: "border-[#B44BD6]/45 bg-[#B44BD6]/15 text-[#E0A9F4]",
        outline: "border-[#2A4B60] bg-transparent text-[#B8C4CC]",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  }
);

const ASTRYX_MAP: Record<string, BadgeVariant> = {
  default: "blue",
  secondary: "neutral",
  success: "success",
  warning: "warning",
  destructive: "error",
  info: "info",
  purple: "purple",
  outline: "neutral",
};

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  useAstryx?: boolean;
}

function Badge({
  className,
  variant = "secondary",
  useAstryx = false,
  children,
  ...props
}: BadgeProps) {
  if (useAstryx) {
    return (
      <AstryxBadge
        variant={ASTRYX_MAP[variant ?? "secondary"] ?? "neutral"}
        label={children}
        className={className}
      />
    );
  }
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {children}
    </span>
  );
}

export { Badge, badgeVariants };
