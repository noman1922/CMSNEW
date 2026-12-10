import Link from "next/link";

interface BrandMarkProps {
  href?: string;
  subtitle?: string;
  compact?: boolean;
}

export function BrandMark({
  href = "/",
  subtitle = "Learning & Assessment",
  compact = false,
}: BrandMarkProps) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58A6FF] rounded-sm"
    >
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[#0D2635] border border-[#254457]">
        <svg
          className="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="8" height="8" rx="1.5" fill="#58A6FF" />
          <rect x="13" y="3" width="8" height="8" rx="1.5" fill="#B44BD6" />
          <rect
            x="3"
            y="13"
            width="8"
            height="8"
            rx="1.5"
            fill="#B8C4CC"
            fillOpacity="0.45"
          />
          <rect
            x="13"
            y="13"
            width="8"
            height="8"
            rx="1.5"
            fill="#58A6FF"
            fillOpacity="0.7"
          />
        </svg>
      </div>
      <div className={compact ? "leading-tight" : "flex items-baseline gap-2"}>
        <span className="block text-sm font-semibold tracking-tight text-white">
          ACI CareerEDGE
        </span>
        {subtitle && (
          <span
            className={
              compact
                ? "block text-[11px] text-[#B8C4CC]"
                : "hidden sm:inline text-xs text-[#B8C4CC] border-l border-[#3A3A3A] pl-2"
            }
          >
            {subtitle}
          </span>
        )}
      </div>
    </Link>
  );
}
