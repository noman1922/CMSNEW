import Link from "next/link";
import { ArrowRight, ClipboardCheck } from "lucide-react";
import { requireAuth } from "@/lib/auth";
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

export default async function StudentAssessmentsIndexPage() {
  const { userId } = await requireAuth();
  const admin = createAdminClient();

  const { data: enrollments } = await admin
    .from("course_enrollments")
    .select("course_id")
    .eq("user_id", userId)
    .neq("status", "dropped");

  const courseIds = (enrollments ?? []).map((e) => e.course_id);

  const [{ data: assessments }, { data: attempts }] =
    courseIds.length > 0
      ? await Promise.all([
          admin
            .from("assessments")
            .select("*, courses(title), modules(title)")
            .in("course_id", courseIds)
            .eq("is_published", true)
            .order("created_at", { ascending: false }),
          admin
            .from("assessment_attempts")
            .select("id, assessment_id, status")
            .eq("user_id", userId),
        ])
      : [{ data: [] }, { data: [] }];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assessments"
        description="Available objective and written assessments across your enrolled courses."
      />

      {(assessments ?? []).length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-5 w-5" />}
          title="No assessments assigned yet"
          description="Published assessments for your enrolled courses will appear here."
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
                <TableHead>Assessment</TableHead>
                <TableHead>Course / Module</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Marks / Time</TableHead>
                <TableHead>Attempts</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(assessments ?? []).map((a) => {
                const used = (attempts ?? []).filter(
                  (att) =>
                    att.assessment_id === a.id && att.status !== "in_progress"
                ).length;
                const canTake = used < a.max_attempts;
                return (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium text-white">
                      {a.title}
                    </TableCell>
                    <TableCell className="text-xs">
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      <p className="text-white">{(a.courses as any)?.title || "—"}</p>
                      <p className="text-[#8FA2B0]">
                        {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                        {(a.modules as any)?.title || "Course-level"}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant="info" className="uppercase">
                        {a.assessment_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs tabular-nums">
                      {a.total_marks} marks &middot; {a.duration_minutes} min
                    </TableCell>
                    <TableCell className="tabular-nums text-xs">
                      {used} / {a.max_attempts}
                    </TableCell>
                    <TableCell className="text-xs text-[#8FA2B0]">
                      {a.end_date ? formatDate(a.end_date) : "Open"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant={canTake ? "default" : "outline"}
                        asChild
                      >
                        <Link href={`/student/assessments/${a.id}`}>
                          {canTake ? "Open" : "View"}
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
