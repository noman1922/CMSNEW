import Link from "next/link";
import { CheckCircle2, PenSquare } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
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

export default async function AdminEvaluationsPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const { data: pending } = await admin
    .from("assessment_results")
    .select(
      "*, profiles(full_name, email), assessments(title, courses(title)), assessment_attempts(submitted_at)"
    )
    .eq("evaluation_status", "pending_review")
    .order("created_at", { ascending: true });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Written Evaluations Queue"
        description="Submissions containing written or subjective answers awaiting manual grading."
      />

      {(pending ?? []).length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
          title="Evaluation queue is clear"
          description="There are currently no pending written answers waiting for review."
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Assessment</TableHead>
                <TableHead>Course</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead>Objective Score</TableHead>
                <TableHead>Pending Questions</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(pending ?? []).map((item) => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const learner = item.profiles as any;
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const ass = item.assessments as any;
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const att = item.assessment_attempts as any;
                return (
                  <TableRow key={item.id}>
                    <TableCell>
                      <p className="font-medium text-white">
                        {learner?.full_name || "Learner"}
                      </p>
                      <p className="text-xs text-[#8FA2B0]">{learner?.email}</p>
                    </TableCell>
                    <TableCell className="font-medium text-white">
                      {ass?.title}
                    </TableCell>
                    <TableCell>{ass?.courses?.title || "—"}</TableCell>
                    <TableCell className="text-xs text-[#8FA2B0]">
                      {formatDateTime(att?.submitted_at || item.created_at)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {item.objective_marks_obtained} /{" "}
                      {item.objective_total_marks}
                    </TableCell>
                    <TableCell>
                      <Badge variant="warning">
                        {item.pending_written_count} pending
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" asChild>
                        <Link href={`/admin/submissions/${item.attempt_id}`}>
                          <PenSquare className="h-3.5 w-3.5" />
                          Evaluate Now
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
