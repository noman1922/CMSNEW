"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  ClipboardCheck,
  FileCheck2,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  User,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn, getInitials } from "@/lib/utils";
import type { Profile } from "@/types/database";
import { BrandMark } from "@/components/navigation/brand-mark";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface StudentShellProps {
  profile: Profile;
  unreadNotifications: number;
  children: React.ReactNode;
}

const studentNav = [
  { href: "/student/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/student/courses", label: "My Courses", icon: BookOpen },
  { href: "/student/modules", label: "Learning Modules", icon: FolderKanban },
  { href: "/student/assessments", label: "Assessments", icon: ClipboardCheck },
  { href: "/student/results", label: "My Results", icon: FileCheck2 },
  {
    href: "/student/notifications",
    label: "Notifications",
    icon: Bell,
    showUnread: true,
  },
  { href: "/student/profile", label: "My Profile", icon: User },
];

function getPageTitle(pathname: string): string {
  if (pathname.startsWith("/student/courses")) return "My Courses";
  if (pathname.startsWith("/student/modules")) return "Learning Modules";
  if (pathname.startsWith("/student/assessments")) return "Assessments";
  if (pathname.startsWith("/student/results")) return "My Results";
  if (pathname.startsWith("/student/notifications")) return "Notifications";
  if (pathname.startsWith("/student/profile")) return "My Profile";
  return "Overview";
}

export function StudentShell({
  profile,
  unreadNotifications,
  children,
}: StudentShellProps) {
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

  const pageTitle = getPageTitle(pathname);

  const SidebarInner = (
    <div className="flex h-full flex-col border-r border-[#1D394A] bg-[#091A24] text-white">
      <div className="flex h-14 items-center justify-between border-b border-[#2E2E2E] bg-[#202020] px-4">
        <BrandMark href="/student/dashboard" subtitle="Learner Portal" compact />
        <button
          type="button"
          className="lg:hidden text-[#B8C4CC] hover:text-white cursor-pointer"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-[#7E94A3]">
          Workspace
        </p>
        {studentNav.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href ||
            (item.href !== "/student/dashboard" &&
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
              {item.showUnread && unreadNotifications > 0 && (
                <span className="rounded bg-[#58A6FF]/20 border border-[#58A6FF]/40 px-1.5 py-0.5 text-[11px] font-semibold text-[#79B8FF] tabular-nums">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[#1D394A] p-4 space-y-3 bg-[#081720]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#254457] bg-[#0D2635] text-xs font-semibold text-[#58A6FF]">
            {getInitials(profile.full_name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-white">
              {profile.full_name || profile.email}
            </p>
            <p className="truncate text-[11px] text-[#8FA2B0] capitalize">
              {profile.role.replace("_", " ")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(profile.role === "admin" || profile.role === "super_admin") && (
            <Link
              href="/admin/dashboard"
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded border border-[#254457] bg-[#0D2635] px-2.5 py-1.5 text-xs font-medium text-[#B8C4CC] hover:bg-[#133246] hover:text-white transition-colors"
            >
              <Shield className="h-3.5 w-3.5 text-[#B44BD6]" />
              Admin
            </Link>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded border border-[#254457] bg-[#0D2635] px-2.5 py-1.5 text-xs font-medium text-[#B8C4CC] hover:bg-[#133246] hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0B1F2A] text-white flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col">
        {SidebarInner}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 w-64">{SidebarInner}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-[#2E2E2E] bg-[#202020] px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <span className="text-sm font-semibold text-white">{pageTitle}</span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/student/notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded text-[#B8C4CC] hover:bg-[#2C2C2C] hover:text-white transition-colors"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#58A6FF] px-1 text-[10px] font-bold text-[#071822] tabular-nums">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </Link>

            <Link
              href="/student/profile"
              className="hidden sm:flex items-center gap-2 rounded border border-[#363636] bg-[#282828] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#323232] transition-colors"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded bg-[#0D2635] text-[10px] font-semibold text-[#58A6FF]">
                {getInitials(profile.full_name)}
              </span>
              <span className="max-w-[120px] truncate">
                {profile.full_name || profile.email}
              </span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

        <footer className="border-t border-[#2E2E2E] bg-[#202020] py-3.5 px-4 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-7xl items-center justify-between text-xs text-[#9AA8B2]">
            <span>ACI CareerEDGE &middot; Learning &amp; Assessment Platform</span>
            <span>&copy; {new Date().getFullYear()} ACI CareerEDGE</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
