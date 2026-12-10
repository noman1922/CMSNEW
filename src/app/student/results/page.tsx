import Link from "next/link";
import { ClipboardCheck, ExternalLink } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDateTime } from "@/lib/utils";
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

export default async function StudentResultsPage() {
  const { userId } = await requireAuth();
  const admin = createAdminClient();

  const { data: results } = await admin
    .from("assessment_results")
    .select(
      "*, assessments(id, title, pass_marks, courses(title), modules(title)), assessment_attempts(attempt_number, submitted_at)"
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assessment Results"
        description="Track your objective scores, written evaluation status, and final results."
      />

      {(results ?? []).length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-5 w-5" />}
          title="No assessment submissions yet"
          description="Once you complete an assessment in one of your courses, your scores and evaluation status will appear here."
          action={
            <Button size="sm" asChild>
              <Link href="/student/courses">Go to Courses</Link>
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Assessment</TableHead>
                <TableHead>Course</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead>Objective Score</TableHead>
                <TableHead>Final Score</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(results ?? []).map((r) => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const ass = r.assessments as any;
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const attempt = r.assessment_attempts as any;
                const pendingWritten = r.pending_written_count > 0;

                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium text-white">
                      {ass?.title || "Assessment"}
                      <span className="block text-xs font-normal text-[#8FA2B0]">
                        Attempt #{attempt?.attempt_number ?? 1}
                      </span>
                    </TableCell>
                    <TableCell>{ass?.courses?.title || "—"}</TableCell>
                    <TableCell className="text-xs text-[#8FA2B0]">
                      {formatDateTime(attempt?.submitted_at || r.created_at)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {!r.is_published
                        ? "Withheld"
                        : r.objective_total_marks > 0
                        ? `${r.objective_marks_obtained} / ${r.objective_total_marks}`
                        : "—"}
                    </TableCell>
                    <TableCell className="tabular-nums font-medium">
                      {!r.is_published
                        ? "Withheld"
                        : pendingWritten
                        ? "Pending Review"
                        : `${r.final_marks_obtained} / ${r.total_marks} (${r.final_percentage}%)`}
                    </TableCell>
                    <TableCell>
                      {!r.is_published ? (
                        <Badge variant="secondary">Not Published</Badge>
                      ) : pendingWritten ? (
                        <Badge variant="warning">Pending Written Review</Badge>
                      ) : r.pass_status === "pass" ? (
                        <Badge variant="success">Passed</Badge>
                      ) : (
                        <Badge variant="destructive">Failed</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" asChild>
                        <Link
                          href={`/student/assessments/${r.assessment_id}/result?attemptId=${r.attempt_id}`}
                        >
                          Details
                          <ExternalLink className="h-3.5 w-3.5" />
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
