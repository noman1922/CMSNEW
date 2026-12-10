import Link from "next/link";
import { Edit, FolderKanban, Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageHeader, EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function AdminModulesPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const [{ data: modules }, { data: resources }, { data: videos }] =
    await Promise.all([
      admin
        .from("modules")
        .select("*, courses(title)")
        .order("course_id", { ascending: true })
        .order("sort_order", { ascending: true }),
      admin.from("module_resources").select("module_id"),
      admin.from("module_videos").select("module_id"),
    ]);

  const resCount = new Map<string, number>();
  for (const r of resources ?? []) {
    resCount.set(r.module_id, (resCount.get(r.module_id) ?? 0) + 1);
  }
  const vidCount = new Map<string, number>();
  for (const v of videos ?? []) {
    vidCount.set(v.module_id, (vidCount.get(v.module_id) ?? 0) + 1);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Module Management"
        description="Manage learning modules, study documents, recorded lessons, and unlock rules."
        actions={
          <Button size="sm" asChild>
            <Link href="/admin/modules/create">
              <Plus className="h-4 w-4" />
              Create Module
            </Link>
          </Button>
        }
      />

      {(modules ?? []).length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" />}
          title="No modules created yet"
          description="Create learning modules inside your courses to attach PDFs, presentations, recorded videos, and assessments."
          action={
            <Button size="sm" asChild>
              <Link href="/admin/modules/create">
                <Plus className="h-4 w-4" />
                Create Module
              </Link>
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Module</TableHead>
                <TableHead>Course</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Materials</TableHead>
                <TableHead>Videos</TableHead>
                <TableHead>Unlock Rule</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(modules ?? []).map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium text-white">
                    {m.title}
                  </TableCell>
                  <TableCell>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {(m.courses as any)?.title || "—"}
                  </TableCell>
                  <TableCell className="tabular-nums">#{m.sort_order}</TableCell>
                  <TableCell className="tabular-nums">
                    {resCount.get(m.id) ?? 0}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {vidCount.get(m.id) ?? 0}
                  </TableCell>
                  <TableCell className="text-xs capitalize">
                    {m.unlock_rule.replace("_", " ")}
                  </TableCell>
                  <TableCell>
                    <Badge variant={m.is_published ? "success" : "warning"}>
                      {m.is_published ? "Published" : "Draft"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" asChild>
                      <Link href={`/admin/modules/${m.id}`}>
                        <Edit className="h-3.5 w-3.5" />
                        Manage
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
