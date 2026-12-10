import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDateTime } from "@/lib/utils";
import type { Course, Profile } from "@/types/database";
import { PageHeader } from "@/components/ui/empty-state";
import { UserDetailManager } from "@/components/admin/user-detail-manager";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId: targetUserId } = await params;
  const { userId: viewerId, profile: viewerProfile } = await requireAdmin();
  const admin = createAdminClient();

  const [
    { data: targetUser },
    { data: allCourses },
    { data: enrollments },
    { data: results },
  ] = await Promise.all([
    admin.from("profiles").select("*").eq("id", targetUserId).single(),
    admin
      .from("courses")
      .select("id, title, status")
      .order("title", { ascending: true }),
    admin
      .from("course_enrollments")
      .select("*, courses(title)")
      .eq("user_id", targetUserId)
      .order("enrolled_at", { ascending: false }),
    admin
      .from("assessment_results")
      .select("*, assessments(title, courses(title))")
      .eq("user_id", targetUserId)
      .order("created_at", { ascending: false }),
  ]);

  if (!targetUser) notFound();

  const mappedEnrollments = (enrollments ?? []).map((e) => ({
    id: e.id,
    course_id: e.course_id,
    status: e.status,
    progress_percentage: Number(e.progress_percentage || 0),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    course_title: (e.courses as any)?.title || "Course",
  }));

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/users"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8FA2B0] hover:text-white mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Users
        </Link>
        <PageHeader
          title={targetUser.full_name || targetUser.email}
          description={`Registered ${formatDateTime(targetUser.created_at)} · Last login ${formatDateTime(targetUser.last_login_at)}`}
          actions={
            <Button variant="outline" size="sm" asChild>
              <a href={`/api/reports/export?type=assessments&studentId=${targetUserId}`}>
                Export Student Report (CSV)
              </a>
            </Button>
          }
        />
      </div>

      <UserDetailManager
        targetUser={targetUser as Profile}
        viewerRole={viewerProfile.role}
        viewerId={viewerId}
        allCourses={(allCourses ?? []) as Pick<Course, "id" | "title" | "status">[]}
        enrollments={mappedEnrollments}
      />

      {/* Assessment History */}
      <Card>
        <CardHeader>
          <CardTitle>Assessment History &amp; Results</CardTitle>
          <CardDescription>
            All assessment attempts submitted by this user.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {(results ?? []).length === 0 ? (
            <p className="text-sm text-[#8FA2B0]">
              This user has not submitted any assessments yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Assessment</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Objective Score</TableHead>
                  <TableHead>Final Score</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(results ?? []).map((r) => {
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  const ass = r.assessments as any;
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium text-white">
                        {ass?.title || "Assessment"}
                      </TableCell>
                      <TableCell>{ass?.courses?.title || "—"}</TableCell>
                      <TableCell className="tabular-nums">
                        {r.objective_marks_obtained} / {r.objective_total_marks}
                      </TableCell>
                      <TableCell className="tabular-nums font-medium">
                        {r.pending_written_count > 0
                          ? "Pending Review"
                          : `${r.final_marks_obtained} / ${r.total_marks} (${r.final_percentage}%)`}
                      </TableCell>
                      <TableCell>
                        {r.pending_written_count > 0 ? (
                          <Badge variant="warning">Pending Written</Badge>
                        ) : r.pass_status === "pass" ? (
                          <Badge variant="success">Passed</Badge>
                        ) : (
                          <Badge variant="destructive">Failed</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-[#8FA2B0]">
                        {formatDateTime(r.created_at)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant="outline" asChild>
                          <Link href={`/admin/submissions/${r.attempt_id}`}>
                            Open
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
