import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        "flex h-9 w-full rounded border border-[#254457] bg-[#091A24] px-3 py-1.5 text-sm text-white placeholder:text-[#6E8391] transition-colors hover:border-[#345B73] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58A6FF]/25 focus-visible:border-[#58A6FF] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = "Input";

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[88px] w-full rounded border border-[#254457] bg-[#091A24] px-3 py-2 text-sm text-white placeholder:text-[#6E8391] transition-colors hover:border-[#345B73] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58A6FF]/25 focus-visible:border-[#58A6FF] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export { Input, Textarea };
