import * as React from "react";
import Link from "next/link";
import { BrandMark } from "@/components/navigation/brand-mark";

interface AuthShellProps {
  title: string;
  subtitle: string;
  eyebrow?: string;
  topAction?: {
    label: string;
    href: string;
    prefix?: string;
  };
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthShell({
  title,
  subtitle,
  eyebrow = "ACI CareerEDGE",
  topAction,
  children,
  footer,
}: AuthShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-[#0B1F2A] text-white selection:bg-[#58A6FF]/30 selection:text-white">
      {/* Enterprise Charcoal Top Bar */}
      <header className="h-14 border-b border-[#2E2E2E] bg-[#202020] shrink-0">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandMark href="/" subtitle="Learning & Assessment" />

          {topAction && (
            <div className="flex items-center gap-2 text-xs sm:text-sm">
              {topAction.prefix && (
                <span className="hidden sm:inline text-[#B8C4CC]">
                  {topAction.prefix}
                </span>
              )}
              <Link
                href={topAction.href}
                className="font-medium text-[#58A6FF] hover:text-[#79B8FF] transition-colors"
              >
                {topAction.label}
              </Link>
            </div>
          )}
        </div>
      </header>

      {/* Main Deep-Navy Two-Column Workspace */}
      <main className="relative flex-1 flex items-center justify-center overflow-hidden px-4 py-10 sm:px-6 lg:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 aci-atmosphere"
        />

        <div className="relative z-10 mx-auto grid w-full max-w-5xl items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Identity Column (Clean, minimal — no feature list) */}
          <div className="hidden lg:flex lg:col-span-5 flex-col space-y-5 pr-2">
            <div className="inline-flex w-fit items-center gap-2 rounded border border-[#254457] bg-[#0D2635]/90 px-2.5 py-1 text-xs font-medium text-[#B8C4CC]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#B44BD6]" />
              {eyebrow}
            </div>

            <div className="space-y-3">
              <h2 className="text-2xl font-semibold tracking-tight text-white leading-snug">
                Structured learning and verified assessments in one workspace.
              </h2>
              <p className="text-sm leading-relaxed text-[#B8C4CC]">
                Access assigned training modules, recorded lessons, and timed
                objective or written assessments with role-based governance.
              </p>
            </div>
          </div>

          {/* Right Focused Auth Card */}
          <div className="lg:col-span-7 flex justify-center lg:justify-end">
            <div className="w-full max-w-[440px] rounded-md border border-[#254457] bg-[#0D2635] shadow-[0_12px_32px_rgba(0,0,0,0.35)] overflow-hidden">
              <div className="h-[2px] w-full aci-hairline-top" />

              <div className="p-6 sm:p-8 space-y-6">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#58A6FF] lg:hidden">
                    {eyebrow}
                  </p>
                  <h1 className="text-xl font-semibold tracking-tight text-white">
                    {title}
                  </h1>
                  <p className="text-sm text-[#B8C4CC] leading-relaxed">
                    {subtitle}
                  </p>
                </div>

                {children}

                {footer && (
                  <div className="border-t border-[#1A3545] pt-5 text-center text-sm text-[#B8C4CC]">
                    {footer}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Enterprise Charcoal Footer (no external provider branding) */}
      <footer className="border-t border-[#2E2E2E] bg-[#202020] py-3.5 shrink-0">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 text-xs text-[#9AA8B2]">
          <span>
            &copy; {new Date().getFullYear()} ACI CareerEDGE &middot; Learning
            &amp; Assessment Platform
          </span>
        </div>
      </footer>
    </div>
  );
}
