import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { isObjectiveQuestion } from "@/lib/services/grading";
import { formatDateTime } from "@/lib/utils";
import type { Question } from "@/types/database";
import { PageHeader } from "@/components/ui/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  WrittenEvaluationForm,
  type WrittenAnswerItem,
} from "@/components/admin/written-evaluation-form";

export default async function AdminSubmissionDetailPage({
  params,
}: {
  params: Promise<{ submissionId: string }>;
}) {
  const { submissionId: attemptId } = await params;
  await requireAdmin();
  const admin = createAdminClient();

  const { data: attempt } = await admin
    .from("assessment_attempts")
    .select(
      "*, profiles(full_name, email), assessments(*, courses(title), modules(title))"
    )
    .eq("id", attemptId)
    .single();

  if (!attempt) notFound();

  const [{ data: result }, { data: answers }, { data: questions }] =
    await Promise.all([
      admin
        .from("assessment_results")
        .select("*")
        .eq("attempt_id", attemptId)
        .single(),
      admin
        .from("student_answers")
        .select("*")
        .eq("attempt_id", attemptId),
      admin
        .from("questions")
        .select("*, question_options(*)")
        .eq("assessment_id", attempt.assessment_id)
        .order("sort_order", { ascending: true }),
    ]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const learner = attempt.profiles as any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const assessment = attempt.assessments as any;
  const answerMap = new Map((answers ?? []).map((a) => [a.question_id, a]));

  const writtenItems: WrittenAnswerItem[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const objectiveItems: { idx: number; q: any; ans: any }[] = [];

  (questions ?? []).forEach((q, idx) => {
    const ans = answerMap.get(q.id);
    if (isObjectiveQuestion(q as Question)) {
      objectiveItems.push({ idx: idx + 1, q, ans });
    } else if (ans) {
      writtenItems.push({
        answer_id: ans.id,
        question_id: q.id,
        question_number: idx + 1,
        question_text: q.question_text,
        question_type: q.question_type,
        max_marks: Number(q.marks),
        student_answer: ans.text_answer,
        word_count: ans.word_count ?? 0,
        evaluation_status: ans.evaluation_status,
        current_marks: Number(ans.final_marks_awarded || 0),
        current_feedback: ans.feedback ?? "",
      });
    }
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <Link
          href="/admin/submissions"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8FA2B0] hover:text-white mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Submissions
        </Link>
        <PageHeader
          title={`${assessment?.title || "Submission"} — ${
            learner?.full_name || learner?.email
          }`}
          description={`${assessment?.courses?.title || ""} · Submitted ${formatDateTime(
            attempt.submitted_at || attempt.created_at
          )} · Attempt #${attempt.attempt_number}`}
        />
      </div>

      {/* Score Summary Cards */}
      {result && (
        <div className="grid gap-4 sm:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-[#8FA2B0]">Objective Score</p>
              <p className="mt-1 text-xl font-semibold text-white tabular-nums">
                {result.objective_marks_obtained} / {result.objective_total_marks}
              </p>
              <p className="text-xs text-[#8FA2B0] tabular-nums">
                {result.objective_percentage}%
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-[#8FA2B0]">Written Score</p>
              <p className="mt-1 text-xl font-semibold text-white tabular-nums">
                {result.written_marks_obtained} / {result.written_total_marks}
              </p>
              <p className="text-xs text-[#8FA2B0]">
                {result.pending_written_count > 0
                  ? `${result.pending_written_count} awaiting review`
                  : "All reviewed"}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-[#8FA2B0]">Final Score</p>
              <p className="mt-1 text-xl font-semibold text-white tabular-nums">
                {result.pending_written_count > 0
                  ? "Pending"
                  : `${result.final_marks_obtained} / ${result.total_marks}`}
              </p>
              <p className="text-xs text-[#8FA2B0] tabular-nums">
                {result.final_percentage !== null
                  ? `${result.final_percentage}% (Pass: ${assessment?.pass_marks})`
                  : "Recalculates after grading"}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-[#8FA2B0]">Evaluation Status</p>
              <div className="mt-2">
                {result.pending_written_count > 0 ? (
                  <Badge variant="warning">Pending Written Review</Badge>
                ) : result.pass_status === "pass" ? (
                  <Badge variant="success">Evaluated · Passed</Badge>
                ) : (
                  <Badge variant="destructive">Evaluated · Failed</Badge>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Written Answer Evaluation Form */}
      <WrittenEvaluationForm attemptId={attemptId} items={writtenItems} />

      {/* Objective Answers Review */}
      {objectiveItems.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-base font-semibold text-white">
            Auto-Graded Objective Answers ({objectiveItems.length})
          </h2>
          {objectiveItems.map(({ idx, q, ans }) => {
            const selectedIds: string[] = ans?.selected_option_ids ?? [];
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const opts: any[] = q.question_options ?? [];
            return (
              <Card key={q.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-sm">
                      Question {idx} · {q.question_type.replace("_", " ")}
                    </CardTitle>
                    {ans?.is_correct ? (
                      <Badge variant="success" className="gap-1 tabular-nums">
                        <CheckCircle2 className="h-3 w-3" />+
                        {ans.final_marks_awarded} / {q.marks}
                      </Badge>
                    ) : (
                      <Badge variant="destructive" className="gap-1 tabular-nums">
                        <XCircle className="h-3 w-3" />
                        {ans?.final_marks_awarded ?? 0} / {q.marks}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-[#D4DEE5]">{q.question_text}</p>
                </CardHeader>
                <CardContent className="pt-2 space-y-1.5">
                  {opts.length > 0 ? (
                    opts.map((o) => {
                      const chosen = selectedIds.includes(o.id);
                      return (
                        <div
                          key={o.id}
                          className={`flex items-center justify-between rounded border px-3 py-1.5 text-xs ${
                            o.is_correct
                              ? "border-emerald-400/35 bg-emerald-500/12 text-emerald-200"
                              : chosen
                              ? "border-red-400/35 bg-red-500/12 text-red-200"
                              : "border-[#254457] text-[#B8C4CC]"
                          }`}
                        >
                          <span>{o.option_text}</span>
                          <span className="font-medium">
                            {chosen && o.is_correct
                              ? "Selected · Correct"
                              : chosen
                              ? "Selected"
                              : o.is_correct
                              ? "Correct Key"
                              : ""}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-xs text-[#D4DEE5]">
                      Submitted:{" "}
                      <strong>{ans?.text_answer || "(Unanswered)"}</strong> ·
                      Expected: <strong>{q.exact_match_answer}</strong>
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
