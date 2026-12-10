"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  ChevronRight,
  ClipboardList,
  FileCheck2,
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  PenSquare,
  Settings,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn, getInitials } from "@/lib/utils";
import type { Profile } from "@/types/database";
import { BrandMark } from "@/components/navigation/brand-mark";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

interface AdminShellProps {
  profile: Profile;
  pendingEvaluationsCount: number;
  children: React.ReactNode;
}

const navSections = [
  {
    title: "Overview",
    items: [
      { href: "/admin/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/admin/reports", label: "Reports", icon: BarChart3 },
    ],
  },
  {
    title: "Learning Management",
    items: [
      { href: "/admin/courses", label: "Courses", icon: BookOpen },
      { href: "/admin/modules", label: "Modules", icon: FolderKanban },
      { href: "/admin/assessments", label: "Assessments", icon: ClipboardList },
    ],
  },
  {
    title: "Evaluation & Records",
    items: [
      { href: "/admin/submissions", label: "Submissions", icon: FileSpreadsheet },
      {
        href: "/admin/evaluations",
        label: "Evaluations",
        icon: PenSquare,
        showPendingBadge: true,
      },
    ],
  },
  {
    title: "Administration",
    items: [
      { href: "/admin/users", label: "Users", icon: Users },
      { href: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

function buildBreadcrumbs(pathname: string): string[] {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length <= 1) return ["Admin", "Overview"];
  return parts.map((p, idx) => {
    if (idx === 0) return "Admin";
    if (p === "dashboard") return "Overview";
    if (p.length > 24 && p.includes("-")) return "Details";
    return p.charAt(0).toUpperCase() + p.slice(1).replace(/-/g, " ");
  });
}

export function AdminShell({
  profile,
  pendingEvaluationsCount,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    toast.success("Signed out successfully.");
    router.push("/login");
    router.refresh();
  };

  const crumbs = buildBreadcrumbs(pathname);

  const SidebarContent = (
    <div className="flex h-full flex-col border-r border-[#1D394A] bg-[#091A24] text-white">
      <div className="flex h-14 items-center justify-between border-b border-[#2E2E2E] bg-[#202020] px-4">
        <BrandMark href="/admin/dashboard" subtitle="Admin Console" compact />
        <button
          type="button"
          className="lg:hidden text-[#B8C4CC] hover:text-white cursor-pointer"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navSections.map((section) => (
          <div key={section.title}>
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#7E94A3]">
              {section.title}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  (item.href !== "/admin/dashboard" &&
                    pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={cn(
                      "flex items-center justify-between rounded px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-[#123144] text-white border border-[#254457]"
                        : "text-[#B8C4CC] hover:bg-[#0D2635] hover:text-white border border-transparent"
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={cn(
                          "h-4 w-4",
                          active ? "text-[#58A6FF]" : "text-[#7E94A3]"
                        )}
                      />
                      {item.label}
                    </span>
                    {item.showPendingBadge && pendingEvaluationsCount > 0 && (
                      <span className="rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-amber-200 tabular-nums">
                        {pendingEvaluationsCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#1D394A] bg-[#081720] p-4 space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#254457] bg-[#0D2635] text-xs font-semibold text-[#58A6FF]">
            {getInitials(profile.full_name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-white">
              {profile.full_name || profile.email}
            </p>
            <p className="truncate text-[11px] text-[#8FA2B0]">
              {profile.role === "super_admin" ? "Super Admin" : "Administrator"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/student/dashboard"
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded border border-[#254457] bg-[#0D2635] px-2.5 py-1.5 text-xs font-medium text-[#B8C4CC] hover:bg-[#133246] hover:text-white transition-colors"
          >
            <FileCheck2 className="h-3.5 w-3.5 text-[#58A6FF]" />
            Learner View
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center justify-center gap-1.5 rounded border border-[#254457] bg-[#0D2635] px-2.5 py-1.5 text-xs font-medium text-[#B8C4CC] hover:bg-[#133246] hover:text-white transition-colors cursor-pointer"
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0B1F2A] text-white flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 w-64">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#2E2E2E] bg-[#202020] px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>

            {/* Breadcrumbs */}
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs text-[#9AA8B2] truncate"
            >
              {crumbs.map((c, idx) => (
                <React.Fragment key={`${c}-${idx}`}>
                  {idx > 0 && (
                    <ChevronRight className="h-3.5 w-3.5 text-[#5E6D77] shrink-0" />
                  )}
                  <span
                    className={
                      idx === crumbs.length - 1
                        ? "font-semibold text-white truncate"
                        : "truncate"
                    }
                  >
                    {c}
                  </span>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Badge
              variant={profile.role === "super_admin" ? "purple" : "info"}
            >
              {profile.role === "super_admin" ? "Super Admin" : "Admin"}
            </Badge>
            <Button variant="outline" size="sm" asChild className="hidden sm:inline-flex">
              <Link href="/admin/assessments/create">New Assessment</Link>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        <footer className="border-t border-[#2E2E2E] bg-[#202020] py-3.5 px-4 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between text-xs text-[#9AA8B2]">
            <span>ACI CareerEDGE &middot; Learning &amp; Assessment Platform</span>
            <span>&copy; {new Date().getFullYear()} ACI CareerEDGE</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
