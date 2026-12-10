"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { Download, Eye, ShieldCheck, UserCheck, UserX } from "lucide-react";
import { toggleUserActiveAction } from "@/lib/actions/users";
import { formatDate } from "@/lib/utils";
import type { Profile, UserRole } from "@/types/database";
import { DataTable } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { toast } from "sonner";

export interface UserRow extends Profile {
  enrollmentCount: number;
  submissionCount: number;
}

export function UsersTable({
  users,
  currentUserId,
  currentUserRole,
}: {
  users: UserRow[];
  currentUserId: string;
  currentUserRole: UserRole;
}) {
  const router = useRouter();
  const [roleFilter, setRoleFilter] = React.useState<string>("all");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");

  const filtered = React.useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (statusFilter === "active" && !u.is_active) return false;
      if (statusFilter === "inactive" && u.is_active) return false;
      return true;
    });
  }, [users, roleFilter, statusFilter]);

  const handleToggleActive = async (user: UserRow) => {
    const res = await toggleUserActiveAction(user.id, !user.is_active);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(
      user.is_active ? "User account deactivated." : "User account activated."
    );
    router.refresh();
  };

  const columns: ColumnDef<UserRow>[] = [
    {
      accessorKey: "full_name",
      header: "User",
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-white">
            {row.original.full_name || "Unnamed User"}
          </p>
          <p className="text-xs text-[#8FA2B0]">{row.original.email}</p>
        </div>
      ),
    },
    {
      accessorKey: "role",
      header: "Role",
      cell: ({ row }) => (
        <Badge
          variant={
            row.original.role === "super_admin"
              ? "info"
              : row.original.role === "admin"
              ? "default"
              : "secondary"
          }
          className="capitalize"
        >
          {row.original.role === "super_admin" && (
            <ShieldCheck className="h-3 w-3 mr-1" />
          )}
          {row.original.role.replace("_", " ")}
        </Badge>
      ),
    },
    {
      accessorKey: "department",
      header: "Department",
      cell: ({ row }) => row.original.department || "—",
    },
    {
      accessorKey: "enrollmentCount",
      header: "Courses",
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.enrollmentCount}</span>
      ),
    },
    {
      accessorKey: "submissionCount",
      header: "Submissions",
      cell: ({ row }) => (
        <span className="tabular-nums">{row.original.submissionCount}</span>
      ),
    },
    {
      accessorKey: "is_active",
      header: "Status",
      cell: ({ row }) => (
        <Badge variant={row.original.is_active ? "success" : "destructive"}>
          {row.original.is_active ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      accessorKey: "created_at",
      header: "Registered",
      cell: ({ row }) => (
        <span className="text-xs text-[#8FA2B0]">
          {formatDate(row.original.created_at)}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => {
        const u = row.original;
        const canToggle =
          u.id !== currentUserId &&
          !(u.role === "super_admin" && currentUserRole !== "super_admin");

        return (
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="outline" asChild>
              <Link href={`/admin/users/${u.id}`}>
                <Eye className="h-3.5 w-3.5" />
                Manage
              </Link>
            </Button>
            {canToggle && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void handleToggleActive(u)}
                title={u.is_active ? "Deactivate user" : "Activate user"}
              >
                {u.is_active ? (
                  <UserX className="h-3.5 w-3.5 text-red-300" />
                ) : (
                  <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                )}
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={filtered}
      searchPlaceholder="Search by name, email, or department..."
      emptyTitle="No users found"
      emptyDescription="No registered users match your search or filter selection."
      toolbarExtra={
        <>
          <Select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-36"
            aria-label="Filter by role"
          >
            <option value="all">All Roles</option>
            <option value="student">Student</option>
            <option value="admin">Admin</option>
            <option value="super_admin">Super Admin</option>
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-36"
            aria-label="Filter by status"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
          <Button variant="outline" size="sm" asChild>
            <a href="/api/reports/export?type=users">
              <Download className="h-4 w-4" />
              Export CSV
            </a>
          </Button>
        </>
      }
    />
  );
}
