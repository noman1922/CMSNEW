import { NextResponse } from "next/server";
import { getApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { saveAnswerSchema } from "@/lib/validations";
import { countWords } from "@/lib/utils";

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
  const parsed = saveAnswerSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid answer payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { attempt_id, question_id, selected_option_ids, text_answer } =
    parsed.data;

  const admin = createAdminClient();

  // Validate attempt ownership and active status
  const { data: attempt } = await admin
    .from("assessment_attempts")
    .select("*")
    .eq("id", attempt_id)
    .eq("assessment_id", assessmentId)
    .eq("user_id", auth.userId)
    .single();

  if (!attempt) {
    return NextResponse.json(
      { error: "Assessment attempt not found." },
      { status: 404 }
    );
  }

  if (attempt.status !== "in_progress") {
    return NextResponse.json(
      { error: "This attempt has already been submitted." },
      { status: 409 }
    );
  }

  // Allow small 15-second network grace window on expiry
  if (new Date(attempt.expires_at).getTime() + 15_000 < Date.now()) {
    return NextResponse.json(
      { error: "Assessment time has expired. Please submit your attempt." },
      { status: 409 }
    );
  }

  // Validate question belongs to assessment
  const { data: question } = await admin
    .from("questions")
    .select("id")
    .eq("id", question_id)
    .eq("assessment_id", assessmentId)
    .single();

  if (!question) {
    return NextResponse.json(
      { error: "Question does not belong to this assessment." },
      { status: 400 }
    );
  }

  const { error: upsertError } = await admin.from("student_answers").upsert(
    {
      attempt_id,
      question_id,
      selected_option_ids,
      text_answer: text_answer ?? null,
      word_count: countWords(text_answer),
      evaluation_status: "pending_review",
    },
    { onConflict: "attempt_id,question_id" }
  );

  if (upsertError) {
    return NextResponse.json(
      { error: "Failed to save answer." },
      { status: 500 }
    );
  }

  return NextResponse.json({ saved: true, savedAt: new Date().toISOString() });
}
