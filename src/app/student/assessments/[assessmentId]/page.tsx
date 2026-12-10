import { notFound } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Assessment } from "@/types/database";
import { AssessmentRunner } from "@/components/student/assessment-runner";

export default async function StudentAssessmentPage({
  params,
}: {
  params: Promise<{ assessmentId: string }>;
}) {
  const { assessmentId } = await params;
  const { userId, profile } = await requireAuth();
  const admin = createAdminClient();
  const isAdmin =
    profile.role === "admin" || profile.role === "super_admin";

  const { data: assessment } = await admin
    .from("assessments")
    .select("*, courses(title), modules(title)")
    .eq("id", assessmentId)
    .single();

  if (!assessment || (!assessment.is_published && !isAdmin)) {
    notFound();
  }

  if (!isAdmin) {
    const { data: enrollment } = await admin
      .from("course_enrollments")
      .select("id")
      .eq("course_id", assessment.course_id)
      .eq("user_id", userId)
      .neq("status", "dropped")
      .maybeSingle();

    if (!enrollment) notFound();
  }

  const [{ count: questionCount }, { data: attempts }] = await Promise.all([
    admin
      .from("questions")
      .select("*", { count: "exact", head: true })
      .eq("assessment_id", assessmentId),
    admin
      .from("assessment_attempts")
      .select("id, status, submitted_at")
      .eq("assessment_id", assessmentId)
      .eq("user_id", userId)
      .order("attempt_number", { ascending: false }),
  ]);

  const completedAttempts = (attempts ?? []).filter(
    (a) => a.status !== "in_progress"
  );
  const hasInProgress = (attempts ?? []).some(
    (a) => a.status === "in_progress"
  );

  return (
    <AssessmentRunner
      assessment={assessment as Assessment}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      courseTitle={(assessment.courses as any)?.title || "Course"}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      moduleTitle={(assessment.modules as any)?.title || null}
      completedAttemptsCount={completedAttempts.length}
      hasInProgressAttempt={hasInProgress}
      questionCount={questionCount ?? 0}
      latestCompletedAttemptId={completedAttempts[0]?.id ?? null}
    />
  );
}
