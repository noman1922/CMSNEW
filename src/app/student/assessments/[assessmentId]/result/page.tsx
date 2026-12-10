import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  HelpCircle,
  Lock,
  XCircle,
} from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDateTime } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default async function StudentAssessmentResultPage({
  params,
  searchParams,
}: {
  params: Promise<{ assessmentId: string }>;
  searchParams: Promise<{ attemptId?: string }>;
}) {
  const { assessmentId } = await params;
  const { attemptId } = await searchParams;
  const { userId, profile } = await requireAuth();
  const admin = createAdminClient();
  const isAdmin =
    profile.role === "admin" || profile.role === "super_admin";

  // Find target result (either specified attemptId or latest attempt for user)
  let resultQuery = admin
    .from("assessment_results")
    .select("*, assessments(*, courses(title), modules(title)), assessment_attempts(*)")
    .eq("assessment_id", assessmentId);

  if (attemptId) {
    resultQuery = resultQuery.eq("attempt_id", attemptId);
  }
  if (!isAdmin) {
    resultQuery = resultQuery.eq("user_id", userId);
  }

  const { data: results } = await resultQuery
    .order("created_at", { ascending: false })
    .limit(1);

  const result = results?.[0];
  if (!result) notFound();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const assessment = result.assessments as any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const attempt = result.assessment_attempts as any;

  // Fetch student profile name for result display
  const { data: studentProfile } = await admin
    .from("profiles")
    .select("full_name, email")
    .eq("id", result.user_id)
    .single();

  const canViewScores = isAdmin || result.is_published;
  const hasPendingWritten = result.pending_written_count > 0;

  // Fetch detailed answers only if results are published (or admin)
  const [{ data: answers }, { data: questions }] = canViewScores
    ? await Promise.all([
        admin
          .from("student_answers")
          .select("*")
          .eq("attempt_id", result.attempt_id),
        admin
          .from("questions")
          .select("*, question_options(*)")
          .eq("assessment_id", assessmentId)
          .order("sort_order", { ascending: true }),
      ])
    : [{ data: [] }, { data: [] }];

  const answerByQ = new Map((answers ?? []).map((a) => [a.question_id, a]));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/student/results"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8FA2B0] hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to All Results
        </Link>
        {assessment?.course_id && (
          <Button variant="outline" size="sm" asChild>
            <Link href={`/student/courses/${assessment.course_id}`}>
              Return to Course
            </Link>
          </Button>
        )}
      </div>

      {/* Result Header Card */}
      <Card>
        <CardHeader className="border-b border-[#254457] pb-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#8FA2B0]">
                {assessment?.courses?.title}
                {assessment?.modules?.title
                  ? ` · ${assessment.modules.title}`
                  : ""}
              </p>
              <CardTitle className="text-xl">{assessment?.title}</CardTitle>
              <CardDescription>
                Learner:{" "}
                <span className="font-medium text-[#D4DEE5]">
                  {studentProfile?.full_name || studentProfile?.email}
                </span>{" "}
                · Submitted: {formatDateTime(attempt?.submitted_at || result.created_at)}{" "}
                · Attempt #{attempt?.attempt_number ?? 1}
              </CardDescription>
            </div>

            {!canViewScores ? (
              <Badge variant="secondary" className="px-3 py-1">
                <Lock className="h-3.5 w-3.5 mr-1.5" />
                Results Not Yet Published
              </Badge>
            ) : hasPendingWritten ? (
              <Badge variant="warning" className="px-3 py-1">
                <Clock className="h-3.5 w-3.5 mr-1.5" />
                Written Evaluation Pending
              </Badge>
            ) : result.pass_status === "pass" ? (
              <Badge variant="success" className="px-3 py-1">
                <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                PASSED
              </Badge>
            ) : (
              <Badge variant="destructive" className="px-3 py-1">
                <XCircle className="h-3.5 w-3.5 mr-1.5" />
                FAILED
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-6">
          {!canViewScores ? (
            <div className="rounded-md border border-[#254457] bg-[#091A24] p-5 text-sm text-[#D4DEE5] space-y-1">
              <p className="font-semibold text-white">
                Submission Recorded Successfully
              </p>
              <p>
                Your submission has been saved. Detailed scores and feedback
                will become visible once published according to the assessment
                policy ({assessment?.result_visibility?.replace("_", " ")}).
              </p>
            </div>
          ) : (
            <>
              {/* Clear Separation: Objective Score vs Written Evaluation vs Final Score */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-lg border border-[#254457] bg-[#091A24] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#8FA2B0]">
                    Objective Score
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
                    {result.objective_marks_obtained}{" "}
                    <span className="text-sm font-normal text-[#8FA2B0]">
                      / {result.objective_total_marks}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-[#8FA2B0] tabular-nums">
                    {result.objective_total_marks > 0
                      ? `${result.objective_percentage}% on auto-graded questions`
                      : "No objective questions"}
                  </p>
                </div>

                <div className="rounded-lg border border-[#254457] bg-[#091A24] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#8FA2B0]">
                    Written Evaluation
                  </p>
                  {result.written_total_marks === 0 ? (
                    <>
                      <p className="mt-2 text-base font-semibold text-[#D4DEE5]">
                        Not Applicable
                      </p>
                      <p className="mt-1 text-xs text-[#8FA2B0]">
                        Objective-only assessment
                      </p>
                    </>
                  ) : hasPendingWritten ? (
                    <>
                      <p className="mt-2 text-base font-semibold text-amber-300">
                        Pending Review
                      </p>
                      <p className="mt-1 text-xs text-amber-300">
                        {result.pending_written_count} written response(s)
                        awaiting instructor grading ({result.written_total_marks}{" "}
                        marks)
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
                        {result.written_marks_obtained}{" "}
                        <span className="text-sm font-normal text-[#8FA2B0]">
                          / {result.written_total_marks}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-emerald-300">
                        Manual evaluation completed
                      </p>
                    </>
                  )}
                </div>

                <div
                  className={
                    hasPendingWritten
                      ? "rounded-lg border border-amber-400/35 bg-amber-500/12 p-4"
                      : result.pass_status === "pass"
                      ? "rounded-lg border border-emerald-400/35 bg-emerald-500/12 p-4"
                      : "rounded-lg border border-red-400/35 bg-red-500/12 p-4"
                  }
                >
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#B8C4CC]">
                    Final Score
                  </p>
                  {hasPendingWritten ? (
                    <>
                      <p className="mt-2 text-base font-semibold text-amber-200">
                        Awaiting Review
                      </p>
                      <p className="mt-1 text-xs text-amber-300">
                        Final score and pass/fail status will be finalized after
                        written answers are evaluated.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
                        {result.final_marks_obtained}{" "}
                        <span className="text-sm font-normal text-[#8FA2B0]">
                          / {result.total_marks} ({result.final_percentage}%)
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-[#B8C4CC] tabular-nums">
                        Pass threshold: {assessment?.pass_marks} marks
                      </p>
                    </>
                  )}
                </div>
              </div>

              {/* Objective Answer Breakdown Stats */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-md border border-[#254457] py-3">
                  <p className="text-lg font-semibold text-emerald-300 tabular-nums">
                    {result.correct_count}
                  </p>
                  <p className="text-xs text-[#8FA2B0]">Correct Objective</p>
                </div>
                <div className="rounded-md border border-[#254457] py-3">
                  <p className="text-lg font-semibold text-red-300 tabular-nums">
                    {result.incorrect_count}
                  </p>
                  <p className="text-xs text-[#8FA2B0]">Incorrect Objective</p>
                </div>
                <div className="rounded-md border border-[#254457] py-3">
                  <p className="text-lg font-semibold text-[#D4DEE5] tabular-nums">
                    {result.unanswered_count}
                  </p>
                  <p className="text-xs text-[#8FA2B0]">Unanswered</p>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Question-by-Question Review */}
      {canViewScores && (questions ?? []).length > 0 && (
        <div className="space-y-4">
          <h2 className="text-base font-semibold text-white">
            Response Breakdown
          </h2>

          {(questions ?? []).map((q, idx) => {
            const ans = answerByQ.get(q.id);
            const selectedIds: string[] = ans?.selected_option_ids ?? [];
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const opts: any[] = q.question_options ?? [];

            return (
              <Card key={q.id}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#7E94A3]">
                        Question {idx + 1} · {q.question_type.replace("_", " ")}
                      </span>
                      <p className="text-sm font-medium text-white whitespace-pre-wrap">
                        {q.question_text}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {ans?.evaluation_status === "pending_review" ? (
                        <Badge variant="warning">Pending Review</Badge>
                      ) : ans?.evaluation_status === "reviewed" ? (
                        <Badge variant="info" className="tabular-nums">
                          {ans.final_marks_awarded} / {q.marks} marks
                        </Badge>
                      ) : ans?.is_correct ? (
                        <Badge variant="success" className="tabular-nums">
                          +{ans.final_marks_awarded} / {q.marks}
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="tabular-nums">
                          {ans?.final_marks_awarded ?? 0} / {q.marks}
                        </Badge>
                      )}
                    </div>
                  </div>

                  {(q.question_type === "mcq" ||
                    q.question_type === "multiple_select") && (
                    <div className="space-y-1.5 pt-1">
                      {opts.map((o) => {
                        const chosen = selectedIds.includes(o.id);
                        return (
                          <div
                            key={o.id}
                            className={`flex items-center justify-between rounded-md border px-3 py-2 text-sm ${
                              o.is_correct
                                ? "border-emerald-400/35 bg-emerald-500/12 text-emerald-200"
                                : chosen
                                ? "border-red-400/35 bg-red-500/12 text-red-200"
                                : "border-[#254457] text-[#B8C4CC]"
                            }`}
                          >
                            <span>{o.option_text}</span>
                            <span className="text-xs font-medium">
                              {chosen && o.is_correct
                                ? "Your Answer (Correct)"
                                : chosen
                                ? "Your Answer"
                                : o.is_correct
                                ? "Correct Answer"
                                : ""}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {(q.question_type === "written" ||
                    q.question_type === "short_answer") && (
                    <div className="space-y-2">
                      <div className="rounded-md border border-[#254457] bg-[#091A24] p-3 text-sm text-[#E5EDF2] whitespace-pre-wrap">
                        {ans?.text_answer || (
                          <span className="italic text-[#7E94A3]">
                            No answer submitted
                          </span>
                        )}
                      </div>
                      {ans?.feedback && (
                        <div className="rounded-md border border-[#58A6FF]/40 bg-[#58A6FF]/12 p-3 text-xs text-[#D4DEE5]">
                          <span className="font-semibold text-primary">
                            Evaluator Feedback:{" "}
                          </span>
                          {ans.feedback}
                        </div>
                      )}
                    </div>
                  )}

                  {q.explanation && (
                    <p className="flex items-start gap-1.5 text-xs text-[#8FA2B0] pt-1">
                      <HelpCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>{q.explanation}</span>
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
