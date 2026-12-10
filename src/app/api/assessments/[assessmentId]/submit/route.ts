import { NextResponse } from "next/server";
import { getApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { submitAssessmentSchema } from "@/lib/validations";
import {
  gradeAssessmentSubmission,
  type QuestionWithOptions,
} from "@/lib/services/grading";
import {
  createNotification,
  logActivity,
  notifyAllAdmins,
} from "@/lib/services/notifications";
import { recalculateModuleAndCourseProgress } from "@/lib/services/progress";
import type { Assessment } from "@/types/database";

export async function POST(
  request: Request,
  context: { params: Promise<{ assessmentId: string }> }
) {
  const auth = await getApiAuth();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { assessmentId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = submitAssessmentSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid submission payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { attempt_id, answers: incomingAnswers, timed_out } = parsed.data;
  const admin = createAdminClient();

  // Atomically lock the attempt from 'in_progress' to prevent duplicate submissions
  const nowIso = new Date().toISOString();
  const { data: lockedAttempt, error: lockError } = await admin
    .from("assessment_attempts")
    .update({
      status: timed_out ? "timed_out" : "submitted",
      submitted_at: nowIso,
    })
    .eq("id", attempt_id)
    .eq("assessment_id", assessmentId)
    .eq("user_id", auth.userId)
    .eq("status", "in_progress")
    .select("*")
    .maybeSingle();

  if (lockError) {
    return NextResponse.json(
      { error: "Unable to process submission." },
      { status: 500 }
    );
  }

  if (!lockedAttempt) {
    // Check if already submitted so client gets clean idempotent response
    const { data: existingResult } = await admin
      .from("assessment_results")
      .select("id, attempt_id")
      .eq("attempt_id", attempt_id)
      .eq("user_id", auth.userId)
      .maybeSingle();

    if (existingResult) {
      return NextResponse.json(
        {
          alreadySubmitted: true,
          attemptId: attempt_id,
          resultId: existingResult.id,
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { error: "Attempt not found or already closed." },
      { status: 409 }
    );
  }

  // Load assessment & full question keys (server-side only)
  const [{ data: assessment }, { data: rawQuestions }, { data: existingSaved }] =
    await Promise.all([
      admin.from("assessments").select("*").eq("id", assessmentId).single(),
      admin
        .from("questions")
        .select("*, question_options(*)")
        .eq("assessment_id", assessmentId)
        .order("sort_order", { ascending: true }),
      admin
        .from("student_answers")
        .select("question_id, selected_option_ids, text_answer")
        .eq("attempt_id", attempt_id),
    ]);

  if (!assessment || !rawQuestions) {
    return NextResponse.json(
      { error: "Assessment configuration missing." },
      { status: 500 }
    );
  }

  // Merge previously saved drafts with final submission payload
  const mergedMap = new Map<
    string,
    { question_id: string; selected_option_ids: string[]; text_answer?: string | null }
  >();
  for (const row of existingSaved ?? []) {
    mergedMap.set(row.question_id, {
      question_id: row.question_id,
      selected_option_ids: row.selected_option_ids ?? [],
      text_answer: row.text_answer ?? null,
    });
  }
  for (const ans of incomingAnswers ?? []) {
    mergedMap.set(ans.question_id, ans);
  }

  const questionsWithOptions: QuestionWithOptions[] = rawQuestions.map((q) => ({
    ...q,
    options: q.question_options ?? [],
  }));

  // Run authoritative server-side grading engine
  const { gradedAnswers, result } = gradeAssessmentSubmission({
    assessment: assessment as Assessment,
    questions: questionsWithOptions,
    submittedAnswers: Array.from(mergedMap.values()),
  });

  // Persist graded student_answers
  const { error: answersError } = await admin.from("student_answers").upsert(
    gradedAnswers.map((ga) => ({
      attempt_id,
      question_id: ga.question_id,
      selected_option_ids: ga.selected_option_ids,
      text_answer: ga.text_answer,
      word_count: ga.word_count,
      is_correct: ga.is_correct,
      auto_marks_awarded: ga.auto_marks_awarded,
      final_marks_awarded: ga.final_marks_awarded,
      evaluation_status: ga.evaluation_status,
    })),
    { onConflict: "attempt_id,question_id" }
  );

  if (answersError) {
    return NextResponse.json(
      { error: "Failed to save graded answers." },
      { status: 500 }
    );
  }

  // Persist assessment_results
  const { data: savedResult, error: resultError } = await admin
    .from("assessment_results")
    .upsert(
      {
        attempt_id,
        assessment_id: assessmentId,
        user_id: auth.userId,
        ...result,
      },
      { onConflict: "attempt_id" }
    )
    .select("*")
    .single();

  if (resultError || !savedResult) {
    return NextResponse.json(
      { error: "Failed to save assessment result." },
      { status: 500 }
    );
  }

  // If no pending written questions, mark attempt fully evaluated
  if (result.pending_written_count === 0) {
    await admin
      .from("assessment_attempts")
      .update({ status: "evaluated" })
      .eq("id", attempt_id);
  }

  // Update module & course completion progress
  if (assessment.module_id) {
    await recalculateModuleAndCourseProgress(auth.userId, assessment.module_id);
  }

  // Notifications & Activity Log
  await Promise.all([
    createNotification({
      userId: auth.userId,
      title: `Assessment Submitted: ${assessment.title}`,
      message:
        result.pending_written_count > 0
          ? `Your answers were submitted. Objective score: ${result.objective_marks_obtained}/${result.objective_total_marks}. Written responses (${result.pending_written_count}) are pending review.`
          : result.is_published
          ? `Your assessment has been graded. Score: ${result.final_marks_obtained}/${result.total_marks} (${result.final_percentage}%).`
          : "Your assessment has been submitted and recorded.",
      type: "result",
      link: `/student/assessments/${assessmentId}/result?attemptId=${attempt_id}`,
      metadata: { assessmentId, attemptId: attempt_id },
    }),
    notifyAllAdmins({
      title:
        result.pending_written_count > 0
          ? `Written Evaluation Needed: ${assessment.title}`
          : `New Assessment Submission: ${assessment.title}`,
      message: `${auth.profile.full_name || auth.profile.email} submitted "${assessment.title}"${
        result.pending_written_count > 0
          ? ` with ${result.pending_written_count} written question(s) awaiting manual review.`
          : "."
      }`,
      type: "submission",
      link: `/admin/submissions/${attempt_id}`,
      metadata: {
        attemptId: attempt_id,
        assessmentId,
        pendingWritten: result.pending_written_count,
      },
    }),
    logActivity({
      userId: auth.userId,
      action: "assessment_submitted",
      entityType: "assessment_attempt",
      entityId: attempt_id,
      details: {
        assessment_id: assessmentId,
        assessment_title: assessment.title,
        objective_marks: result.objective_marks_obtained,
        pending_written_count: result.pending_written_count,
      },
    }),
  ]);

  return NextResponse.json({
    attemptId: attempt_id,
    resultId: savedResult.id,
    evaluationStatus: result.evaluation_status,
    isPublished: result.is_published,
  });
}
