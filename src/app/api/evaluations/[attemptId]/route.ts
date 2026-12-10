import { NextResponse } from "next/server";
import { getApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { manualEvaluationSchema } from "@/lib/validations";
import { recalculateResultAfterManualReview } from "@/lib/services/grading";
import { createNotification, logActivity } from "@/lib/services/notifications";
import { recalculateModuleAndCourseProgress } from "@/lib/services/progress";
import type { Assessment, Question } from "@/types/database";

export async function POST(
  request: Request,
  context: { params: Promise<{ attemptId: string }> }
) {
  const auth = await getApiAuth(["admin", "super_admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { attemptId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = manualEvaluationSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid evaluation data.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const admin = createAdminClient();

  const { data: attempt } = await admin
    .from("assessment_attempts")
    .select("*")
    .eq("id", attemptId)
    .single();

  if (!attempt) {
    return NextResponse.json(
      { error: "Submission attempt not found." },
      { status: 404 }
    );
  }

  const [{ data: assessment }, { data: questions }, { data: currentResult }] =
    await Promise.all([
      admin
        .from("assessments")
        .select("*")
        .eq("id", attempt.assessment_id)
        .single(),
      admin
        .from("questions")
        .select("*")
        .eq("assessment_id", attempt.assessment_id),
      admin
        .from("assessment_results")
        .select("*")
        .eq("attempt_id", attemptId)
        .single(),
    ]);

  if (!assessment || !questions || !currentResult) {
    return NextResponse.json(
      { error: "Associated assessment or result record not found." },
      { status: 404 }
    );
  }

  const questionMap = new Map(questions.map((q) => [q.id, q]));

  // Validate marks against question max marks
  for (const item of parsed.data.evaluations) {
    const q = questionMap.get(item.question_id);
    if (!q) {
      return NextResponse.json(
        { error: `Invalid question ID: ${item.question_id}` },
        { status: 400 }
      );
    }
    if (item.marks_awarded > Number(q.marks)) {
      return NextResponse.json(
        {
          error: `Awarded marks (${item.marks_awarded}) cannot exceed maximum marks (${q.marks}).`,
        },
        { status: 400 }
      );
    }
  }

  const nowIso = new Date().toISOString();

  // Save manual_evaluations & update student_answers
  for (const item of parsed.data.evaluations) {
    const q = questionMap.get(item.question_id)!;
    const maxMarks = Number(q.marks);

    await admin.from("manual_evaluations").upsert(
      {
        attempt_id: attemptId,
        answer_id: item.answer_id,
        question_id: item.question_id,
        evaluator_id: auth.userId,
        marks_awarded: item.marks_awarded,
        max_marks: maxMarks,
        feedback: item.feedback ?? null,
        evaluated_at: nowIso,
      },
      { onConflict: "answer_id" }
    );

    await admin
      .from("student_answers")
      .update({
        final_marks_awarded: item.marks_awarded,
        evaluation_status: "reviewed",
        feedback: item.feedback ?? null,
        is_correct: item.marks_awarded > 0,
      })
      .eq("id", item.answer_id)
      .eq("attempt_id", attemptId);
  }

  // Reload all answers for this attempt to recalculate accurately
  const { data: updatedAnswers } = await admin
    .from("student_answers")
    .select("question_id, auto_marks_awarded, final_marks_awarded, evaluation_status")
    .eq("attempt_id", attemptId);

  const recalculated = recalculateResultAfterManualReview({
    assessment: assessment as Assessment,
    questions: questions as Question[],
    answers: (updatedAnswers ?? []).map((a) => ({
      question_id: a.question_id,
      auto_marks_awarded: Number(a.auto_marks_awarded),
      final_marks_awarded: Number(a.final_marks_awarded),
      evaluation_status: a.evaluation_status,
    })),
    currentlyPublished: currentResult.is_published,
  });

  const { data: savedResult, error: updateError } = await admin
    .from("assessment_results")
    .update(recalculated)
    .eq("attempt_id", attemptId)
    .select("*")
    .single();

  if (updateError) {
    return NextResponse.json(
      { error: "Failed to recalculate assessment result." },
      { status: 500 }
    );
  }

  if (recalculated.pending_written_count === 0) {
    await admin
      .from("assessment_attempts")
      .update({ status: "evaluated" })
      .eq("id", attemptId);
  }

  if (assessment.module_id) {
    await recalculateModuleAndCourseProgress(attempt.user_id, assessment.module_id);
  }

  // Notify student & record activity log
  await Promise.all([
    createNotification({
      userId: attempt.user_id,
      title: `Written Evaluation Completed: ${assessment.title}`,
      message:
        recalculated.pending_written_count === 0
          ? `Your written answers have been evaluated. Final Score: ${recalculated.final_marks_obtained}/${currentResult.total_marks} (${recalculated.final_percentage}%).`
          : `An instructor updated your written evaluation. ${recalculated.pending_written_count} response(s) still awaiting review.`,
      type: "evaluation",
      link: `/student/assessments/${assessment.id}/result?attemptId=${attemptId}`,
      metadata: {
        attemptId,
        assessmentId: assessment.id,
        finalMarks: recalculated.final_marks_obtained,
      },
    }),
    logActivity({
      userId: auth.userId,
      action: "written_evaluation_saved",
      entityType: "assessment_attempt",
      entityId: attemptId,
      details: {
        student_id: attempt.user_id,
        assessment_id: assessment.id,
        final_marks: recalculated.final_marks_obtained,
        pass_status: recalculated.pass_status,
      },
    }),
  ]);

  return NextResponse.json({ result: savedResult });
}
