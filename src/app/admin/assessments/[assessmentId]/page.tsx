import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  Assessment,
  Course,
  Module,
  Question,
  QuestionOption,
} from "@/types/database";
import { PageHeader } from "@/components/ui/empty-state";
import { AssessmentDetailManager } from "@/components/admin/assessment-detail-manager";

export default async function AdminAssessmentDetailPage({
  params,
}: {
  params: Promise<{ assessmentId: string }>;
}) {
  const { assessmentId } = await params;
  await requireAdmin();
  const admin = createAdminClient();

  const [
    { data: assessment },
    { data: courses },
    { data: modules },
    { data: rawQuestions },
    { data: results },
  ] = await Promise.all([
    admin.from("assessments").select("*").eq("id", assessmentId).single(),
    admin.from("courses").select("id, title").order("title", { ascending: true }),
    admin
      .from("modules")
      .select("id, course_id, title")
      .order("sort_order", { ascending: true }),
    admin
      .from("questions")
      .select("*, question_options(*)")
      .eq("assessment_id", assessmentId)
      .order("sort_order", { ascending: true }),
    admin
      .from("assessment_results")
      .select("*, profiles(full_name, email)")
      .eq("assessment_id", assessmentId)
      .order("created_at", { ascending: false }),
  ]);

  if (!assessment) notFound();

  const questions = (rawQuestions ?? []).map((q) => ({
    ...(q as Question),
    options: ([...(q.question_options ?? [])] as QuestionOption[]).sort(
      (a, b) => a.sort_order - b.sort_order
    ),
  }));

  const submissions = (results ?? []).map((r) => ({
    attempt_id: r.attempt_id,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    student_name: (r.profiles as any)?.full_name || "",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    student_email: (r.profiles as any)?.email || "",
    objective_marks_obtained: Number(r.objective_marks_obtained || 0),
    objective_total_marks: Number(r.objective_total_marks || 0),
    final_marks_obtained: Number(r.final_marks_obtained || 0),
    total_marks: Number(r.total_marks || 0),
    pending_written_count: r.pending_written_count,
    pass_status: r.pass_status,
    is_published: r.is_published,
    created_at: r.created_at,
  }));

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/assessments"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8FA2B0] hover:text-white mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Assessments
        </Link>
        <PageHeader
          title={assessment.title}
          description={`Total Marks: ${assessment.total_marks} · Pass Marks: ${assessment.pass_marks} · Duration: ${assessment.duration_minutes} mins`}
        />
      </div>

      <AssessmentDetailManager
        assessment={assessment as Assessment}
        courses={(courses ?? []) as Pick<Course, "id" | "title">[]}
        modules={(modules ?? []) as Pick<Module, "id" | "course_id" | "title">[]}
        questions={questions}
        submissions={submissions}
      />
    </div>
  );
}
