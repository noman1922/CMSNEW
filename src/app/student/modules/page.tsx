import Link from "next/link";
import { ArrowRight, FolderKanban } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageHeader, EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function StudentModulesIndexPage() {
  const { userId } = await requireAuth();
  const admin = createAdminClient();

  const { data: enrollments } = await admin
    .from("course_enrollments")
    .select("course_id")
    .eq("user_id", userId)
    .neq("status", "dropped");

  const courseIds = (enrollments ?? []).map((e) => e.course_id);

  const [{ data: modules }, { data: progressRows }] =
    courseIds.length > 0
      ? await Promise.all([
          admin
            .from("modules")
            .select("*, courses(title)")
            .in("course_id", courseIds)
            .eq("is_published", true)
            .order("course_id", { ascending: true })
            .order("sort_order", { ascending: true }),
          admin
            .from("module_progress")
            .select("module_id, status, progress_percentage")
            .eq("user_id", userId),
        ])
      : [{ data: [] }, { data: [] }];

  const progressMap = new Map(
    (progressRows ?? []).map((p) => [p.module_id, p])
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learning Modules"
        description="Published learning modules across your enrolled courses."
      />

      {(modules ?? []).length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" />}
          title="No learning modules available"
          description="Once you are enrolled in a course with published modules, they will appear here."
          action={
            <Button size="sm" asChild>
              <Link href="/student/courses">View My Courses</Link>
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
                <TableHead>Progress</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(modules ?? []).map((m) => {
                const prog = progressMap.get(m.id);
                const pct = Math.round(Number(prog?.progress_percentage ?? 0));
                return (
                  <TableRow key={m.id}>
                    <TableCell className="font-medium text-white">
                      {m.title}
                    </TableCell>
                    <TableCell>
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      {(m.courses as any)?.title || "—"}
                    </TableCell>
                    <TableCell className="w-44">
                      <div className="flex items-center gap-2.5">
                        <Progress value={pct} label={`${m.title} progress`} />
                        <span className="text-xs tabular-nums text-[#B8C4CC] w-9">
                          {pct}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          prog?.status === "completed"
                            ? "success"
                            : prog?.status === "in_progress"
                            ? "info"
                            : "secondary"
                        }
                      >
                        {prog?.status === "completed"
                          ? "Completed"
                          : prog?.status === "in_progress"
                          ? "In Progress"
                          : "Available"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/student/modules/${m.id}`}>
                          Open
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
