"use client";

import * as React from "react";
import { ProgressBar as AstryxProgressBar } from "@astryxdesign/core/ProgressBar";
import { cn } from "@/lib/utils";

interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value?: number | null;
  label?: string;
}

const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(
  ({ className, value = 0, label = "Progress", ...props }, ref) => {
    const safeValue = Math.min(100, Math.max(0, Number(value ?? 0)));
    return (
      <div ref={ref} className={cn("w-full", className)} {...props}>
        <AstryxProgressBar
          value={safeValue}
          max={100}
          label={label}
          isLabelHidden
          variant="accent"
        />
      </div>
    );
  }
);
Progress.displayName = "Progress";

export { Progress };
