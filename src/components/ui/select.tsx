import * as React from "react";
import { cn } from "@/lib/utils";

const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "flex h-9 w-full rounded border border-[#254457] bg-[#091A24] px-3 py-1.5 text-sm text-white transition-colors hover:border-[#345B73] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58A6FF]/25 focus-visible:border-[#58A6FF] disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";

export { Select };
