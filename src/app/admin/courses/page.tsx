import Link from "next/link";
import { BookOpen, Edit, Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate } from "@/lib/utils";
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

export default async function AdminCoursesPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const [{ data: courses }, { data: modules }, { data: enrollments }] =
    await Promise.all([
      admin
        .from("courses")
        .select("*")
        .order("created_at", { ascending: false }),
      admin.from("modules").select("course_id"),
      admin.from("course_enrollments").select("course_id"),
    ]);

  const modCounts = new Map<string, number>();
  for (const m of modules ?? []) {
    modCounts.set(m.course_id, (modCounts.get(m.course_id) ?? 0) + 1);
  }
  const enrCounts = new Map<string, number>();
  for (const e of enrollments ?? []) {
    enrCounts.set(e.course_id, (enrCounts.get(e.course_id) ?? 0) + 1);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Course Management"
        description="Create, organize, publish, and manage enrollment across all learning courses."
        actions={
          <Button size="sm" asChild>
            <Link href="/admin/courses/create">
              <Plus className="h-4 w-4" />
              Create Course
            </Link>
          </Button>
        }
      />

      {(courses ?? []).length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No courses created yet"
          description="Create your first course to start adding learning modules, recorded sessions, and assessments."
          action={
            <Button size="sm" asChild>
              <Link href="/admin/courses/create">
                <Plus className="h-4 w-4" />
                Create Course
              </Link>
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Course</TableHead>
                <TableHead>Instructor</TableHead>
                <TableHead>Modules</TableHead>
                <TableHead>Learners</TableHead>
                <TableHead>Visibility</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(courses ?? []).map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium text-white">
                    {c.title}
                    <span className="block text-xs font-normal text-[#8FA2B0]">
                      {c.category || "General"}
                    </span>
                  </TableCell>
                  <TableCell>{c.instructor_name}</TableCell>
                  <TableCell className="tabular-nums">
                    {modCounts.get(c.id) ?? 0}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {enrCounts.get(c.id) ?? 0}
                  </TableCell>
                  <TableCell className="text-xs capitalize">
                    {c.visibility.replace("_", " ")}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        c.status === "published"
                          ? "success"
                          : c.status === "archived"
                          ? "secondary"
                          : "warning"
                      }
                      className="capitalize"
                    >
                      {c.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-[#8FA2B0]">
                    {formatDate(c.created_at)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" asChild>
                      <Link href={`/admin/courses/${c.id}`}>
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
