import { NextResponse } from "next/server";
import { getApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { shuffleArray } from "@/lib/utils";
import type { SanitizedQuestion } from "@/types/database";

export async function POST(
  _request: Request,
  context: { params: Promise<{ assessmentId: string }> }
) {
  const auth = await getApiAuth();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { assessmentId } = await context.params;
  const admin = createAdminClient();

  const { data: assessment, error: assessmentError } = await admin
    .from("assessments")
    .select("*")
    .eq("id", assessmentId)
    .single();

  if (assessmentError || !assessment) {
    return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
  }

  const isAdmin =
    auth.profile.role === "admin" || auth.profile.role === "super_admin";

  if (!isAdmin) {
    if (!assessment.is_published) {
      return NextResponse.json(
        { error: "This assessment is not currently published." },
        { status: 403 }
      );
    }

    // Verify course enrollment
    const { data: enrollment } = await admin
      .from("course_enrollments")
      .select("id")
      .eq("course_id", assessment.course_id)
      .eq("user_id", auth.userId)
      .neq("status", "dropped")
      .maybeSingle();

    if (!enrollment) {
      return NextResponse.json(
        { error: "You must be enrolled in this course to take this assessment." },
        { status: 403 }
      );
    }

    // Check schedule window
    const now = Date.now();
    if (assessment.start_date && new Date(assessment.start_date).getTime() > now) {
      return NextResponse.json(
        { error: "This assessment has not opened yet." },
        { status: 403 }
      );
    }
    if (assessment.end_date && new Date(assessment.end_date).getTime() < now) {
      return NextResponse.json(
        { error: "The submission window for this assessment has closed." },
        { status: 403 }
      );
    }
  }

  // Fetch all questions & options (server-side only; NEVER send is_correct to student!)
  const { data: questions, error: qError } = await admin
    .from("questions")
    .select("*, question_options(*)")
    .eq("assessment_id", assessmentId)
    .order("sort_order", { ascending: true });

  if (qError || !questions || questions.length === 0) {
    return NextResponse.json(
      { error: "This assessment has no questions configured yet." },
      { status: 400 }
    );
  }

  // Fetch existing attempts for this user
  const { data: existingAttempts } = await admin
    .from("assessment_attempts")
    .select("*")
    .eq("assessment_id", assessmentId)
    .eq("user_id", auth.userId)
    .order("attempt_number", { ascending: false });

  const attempts = existingAttempts ?? [];
  let activeAttempt = attempts.find((a) => a.status === "in_progress");

  // If an in-progress attempt exists and hasn't expired, resume it
  if (activeAttempt) {
    if (new Date(activeAttempt.expires_at).getTime() <= Date.now()) {
      // Allow client to auto-submit the expired attempt rather than creating a new one
      const { data: savedAnswers } = await admin
        .from("student_answers")
        .select("question_id, selected_option_ids, text_answer")
        .eq("attempt_id", activeAttempt.id);

      return NextResponse.json({
        attempt: activeAttempt,
        expired: true,
        questions: buildSanitizedQuestions(questions, activeAttempt),
        savedAnswers: savedAnswers ?? [],
      });
    }
  } else {
    // Check max attempts
    if (!isAdmin && attempts.length >= assessment.max_attempts) {
      return NextResponse.json(
        {
          error: `Maximum attempts (${assessment.max_attempts}) reached for this assessment.`,
        },
        { status: 403 }
      );
    }

    const nextAttemptNumber = attempts.length + 1;
    const questionOrder = assessment.randomize_questions
      ? shuffleArray(questions.map((q) => q.id))
      : questions.map((q) => q.id);

    const optionOrders: Record<string, string[]> = {};
    for (const q of questions) {
      const sortedOpts = [...(q.question_options ?? [])].sort(
        (a, b) => a.sort_order - b.sort_order
      );
      optionOrders[q.id] = assessment.randomize_options
        ? shuffleArray(sortedOpts.map((o) => o.id))
        : sortedOpts.map((o) => o.id);
    }

    const startedAt = new Date();
    const expiresAt = new Date(
      startedAt.getTime() + assessment.duration_minutes * 60 * 1000
    );

    const { data: created, error: createError } = await admin
      .from("assessment_attempts")
      .insert({
        assessment_id: assessmentId,
        user_id: auth.userId,
        attempt_number: nextAttemptNumber,
        status: "in_progress",
        started_at: startedAt.toISOString(),
        expires_at: expiresAt.toISOString(),
        question_order: questionOrder,
        option_orders: optionOrders,
      })
      .select("*")
      .single();

    if (createError || !created) {
      return NextResponse.json(
        { error: createError?.message || "Failed to initialize attempt." },
        { status: 500 }
      );
    }
    activeAttempt = created;
  }

  const { data: savedAnswers } = await admin
    .from("student_answers")
    .select("question_id, selected_option_ids, text_answer")
    .eq("attempt_id", activeAttempt.id);

  return NextResponse.json({
    attempt: activeAttempt,
    expired: false,
    questions: buildSanitizedQuestions(questions, activeAttempt),
    savedAnswers: savedAnswers ?? [],
  });
}

function buildSanitizedQuestions(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rawQuestions: any[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  attempt: any
): SanitizedQuestion[] {
  const questionMap = new Map(rawQuestions.map((q) => [q.id, q]));
  const orderedIds: string[] =
    attempt.question_order?.length > 0
      ? attempt.question_order
      : rawQuestions.map((q) => q.id);

  const optionOrders: Record<string, string[]> = attempt.option_orders ?? {};

  return orderedIds
    .map((id) => questionMap.get(id))
    .filter(Boolean)
    .map((q) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawOpts: any[] = q.question_options ?? [];
      const optMap = new Map(rawOpts.map((o) => [o.id, o]));
      const optOrder = optionOrders[q.id] ?? rawOpts.map((o) => o.id);

      const sanitizedOptions = optOrder
        .map((oid) => optMap.get(oid))
        .filter(Boolean)
        .map((o) => ({
          id: o.id,
          question_id: o.question_id,
          option_text: o.option_text,
          sort_order: o.sort_order,
        }));

      return {
        id: q.id,
        assessment_id: q.assessment_id,
        question_type: q.question_type,
        question_text: q.question_text,
        marks: Number(q.marks),
        negative_marks: Number(q.negative_marks || 0),
        min_words: q.min_words,
        max_words: q.max_words,
        sort_order: q.sort_order,
        options: sanitizedOptions,
      };
    });
}
