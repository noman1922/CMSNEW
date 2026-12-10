"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { assessmentSchema, questionSchema } from "@/lib/validations";
import { createNotification, logActivity } from "@/lib/services/notifications";

async function syncAssessmentTotalMarks(assessmentId: string) {
  const admin = createAdminClient();
  const { data: questions } = await admin
    .from("questions")
    .select("marks, question_type")
    .eq("assessment_id", assessmentId);

  const totalMarks = (questions ?? []).reduce(
    (sum, q) => sum + Number(q.marks || 0),
    0
  );

  const hasObjective = (questions ?? []).some(
    (q) => q.question_type === "mcq" || q.question_type === "multiple_select"
  );
  const hasWritten = (questions ?? []).some(
    (q) => q.question_type === "written" || q.question_type === "short_answer"
  );

  const derivedType =
    hasObjective && hasWritten
      ? "mixed"
      : hasWritten
      ? "written"
      : "mcq";

  await admin
    .from("assessments")
    .update({
      total_marks: Math.round(totalMarks * 100) / 100,
      ...(questions && questions.length > 0 ? { assessment_type: derivedType } : {}),
    })
    .eq("id", assessmentId);
}

export async function createAssessmentAction(input: unknown) {
  const { userId } = await requireAdmin();
  const parsed = assessmentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || "Invalid assessment data.",
    };
  }

  const admin = createAdminClient();
  const payload = {
    ...parsed.data,
    module_id: parsed.data.module_id || null,
    start_date: parsed.data.start_date || null,
    end_date: parsed.data.end_date || null,
    created_by: userId,
  };

  const { data, error } = await admin
    .from("assessments")
    .insert(payload)
    .select("*")
    .single();

  if (error) return { error: error.message };

  if (data.is_published) {
    const { data: enrollments } = await admin
      .from("course_enrollments")
      .select("user_id")
      .eq("course_id", data.course_id)
      .eq("status", "active");

    for (const enr of enrollments ?? []) {
      await createNotification({
        userId: enr.user_id,
        title: `New Assessment Published: ${data.title}`,
        message: `A new assessment "${data.title}" is available in your course.`,
        type: "assessment",
        link: `/student/assessments/${data.id}`,
      });
    }
  }

  await logActivity({
    userId,
    action: "assessment_created",
    entityType: "assessment",
    entityId: data.id,
    details: { title: data.title },
  });

  revalidatePath("/admin/assessments");
  return { data };
}

export async function updateAssessmentAction(
  assessmentId: string,
  input: unknown
) {
  const { userId } = await requireAdmin();
  const parsed = assessmentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || "Invalid assessment data.",
    };
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("assessments")
    .update({
      ...parsed.data,
      module_id: parsed.data.module_id || null,
      start_date: parsed.data.start_date || null,
      end_date: parsed.data.end_date || null,
    })
    .eq("id", assessmentId)
    .select("*")
    .single();

  if (error) return { error: error.message };

  await logActivity({
    userId,
    action: "assessment_updated",
    entityType: "assessment",
    entityId: assessmentId,
    details: { title: data.title, is_published: data.is_published },
  });

  revalidatePath("/admin/assessments");
  revalidatePath(`/admin/assessments/${assessmentId}`);
  return { data };
}

export async function deleteAssessmentAction(assessmentId: string) {
  await requireAdmin();
  const admin = createAdminClient();
  const { error } = await admin
    .from("assessments")
    .delete()
    .eq("id", assessmentId);

  if (error) return { error: error.message };

  revalidatePath("/admin/assessments");
  return { success: true };
}

export async function saveQuestionAction(
  input: unknown,
  questionId?: string
) {
  await requireAdmin();
  const parsed = questionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || "Invalid question data.",
    };
  }

  const q = parsed.data;
  if (q.question_type === "mcq" || q.question_type === "multiple_select") {
    if (q.options.length < 2) {
      return { error: "Provide at least 2 answer options." };
    }
    const correctCount = q.options.filter((o) => o.is_correct).length;
    if (q.question_type === "mcq" && correctCount !== 1) {
      return { error: "Single-choice MCQ must have exactly 1 correct option." };
    }
    if (q.question_type === "multiple_select" && correctCount < 1) {
      return {
        error: "Multiple-select questions must have at least 1 correct option.",
      };
    }
  }

  const admin = createAdminClient();
  const questionPayload = {
    assessment_id: q.assessment_id,
    question_type: q.question_type,
    question_text: q.question_text,
    explanation: q.explanation ?? null,
    marks: q.marks,
    negative_marks: q.negative_marks ?? 0,
    min_words: q.min_words ?? null,
    max_words: q.max_words ?? null,
    exact_match_answer: q.exact_match_answer ?? null,
    case_sensitive: q.case_sensitive ?? false,
    auto_grade_short_answer: q.auto_grade_short_answer ?? false,
    sort_order: q.sort_order,
  };

  let targetQuestionId = questionId;

  if (questionId) {
    const { error } = await admin
      .from("questions")
      .update(questionPayload)
      .eq("id", questionId);
    if (error) return { error: error.message };

    // Replace options cleanly
    await admin
      .from("question_options")
      .delete()
      .eq("question_id", questionId);
  } else {
    const { data: inserted, error } = await admin
      .from("questions")
      .insert(questionPayload)
      .select("id")
      .single();
    if (error || !inserted) {
      return { error: error?.message || "Failed to add question." };
    }
    targetQuestionId = inserted.id;
  }

  if (
    targetQuestionId &&
    (q.question_type === "mcq" || q.question_type === "multiple_select") &&
    q.options.length > 0
  ) {
    const { error: optError } = await admin.from("question_options").insert(
      q.options.map((opt, idx) => ({
        question_id: targetQuestionId!,
        option_text: opt.option_text,
        is_correct: opt.is_correct,
        sort_order: idx + 1,
      }))
    );
    if (optError) return { error: optError.message };
  }

  await syncAssessmentTotalMarks(q.assessment_id);
  revalidatePath(`/admin/assessments/${q.assessment_id}`);
  return { success: true, questionId: targetQuestionId };
}

export async function deleteQuestionAction(
  questionId: string,
  assessmentId: string
) {
  await requireAdmin();
  const admin = createAdminClient();

  const { error } = await admin.from("questions").delete().eq("id", questionId);
  if (error) return { error: error.message };

  await syncAssessmentTotalMarks(assessmentId);
  revalidatePath(`/admin/assessments/${assessmentId}`);
  return { success: true };
}

export async function publishAssessmentResultsAction(
  assessmentId: string,
  publish: boolean
): Promise<{ success?: boolean; error?: string }> {
  const { userId } = await requireAdmin();
  const admin = createAdminClient();

  const { data: assessment, error: fetchError } = await admin
    .from("assessments")
    .select("title")
    .eq("id", assessmentId)
    .single();

  if (fetchError) return { error: fetchError.message };

  await admin
    .from("assessments")
    .update({
      results_published_at: publish ? new Date().toISOString() : null,
    })
    .eq("id", assessmentId);

  const { data: results } = await admin
    .from("assessment_results")
    .update({ is_published: publish })
    .eq("assessment_id", assessmentId)
    .select("user_id, attempt_id");

  if (publish && assessment) {
    for (const r of results ?? []) {
      await createNotification({
        userId: r.user_id,
        title: `Results Published: ${assessment.title}`,
        message: `Results for "${assessment.title}" are now available to view.`,
        type: "result",
        link: `/student/assessments/${assessmentId}/result?attemptId=${r.attempt_id}`,
      });
    }
  }

  await logActivity({
    userId,
    action: publish ? "results_published" : "results_unpublished",
    entityType: "assessment",
    entityId: assessmentId,
  });

  revalidatePath(`/admin/assessments/${assessmentId}`);
  revalidatePath("/admin/submissions");
  return { success: true };
}
