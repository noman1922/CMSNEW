import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageHeader } from "@/components/ui/empty-state";
import {
  SubmissionsTable,
  type SubmissionRow,
} from "@/components/admin/submissions-table";

export default async function AdminSubmissionsPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const [{ data: results }, { data: courses }] = await Promise.all([
    admin
      .from("assessment_results")
      .select(
        "*, profiles(full_name, email), assessments(id, title, course_id, courses(title), modules(title)), assessment_attempts(submitted_at)"
      )
      .order("created_at", { ascending: false }),
    admin.from("courses").select("id, title").order("title", { ascending: true }),
  ]);

  const rows: SubmissionRow[] = (results ?? []).map((r) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const learner = r.profiles as any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ass = r.assessments as any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const attempt = r.assessment_attempts as any;
    return {
      attempt_id: r.attempt_id,
      assessment_id: r.assessment_id,
      student_name: learner?.full_name || "",
      student_email: learner?.email || "",
      course_id: ass?.course_id || "",
      course_title: ass?.courses?.title || "—",
      module_title: ass?.modules?.title || "Course-level",
      assessment_title: ass?.title || "Assessment",
      submitted_at: attempt?.submitted_at || r.created_at,
      objective_marks_obtained: Number(r.objective_marks_obtained || 0),
      objective_total_marks: Number(r.objective_total_marks || 0),
      final_marks_obtained: Number(r.final_marks_obtained || 0),
      total_marks: Number(r.total_marks || 0),
      final_percentage:
        r.final_percentage !== null ? Number(r.final_percentage) : null,
      pending_written_count: r.pending_written_count,
      evaluation_status: r.evaluation_status,
      pass_status: r.pass_status,
    };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Submission Management"
        description="Search, filter, sort, and audit all assessment submissions across courses."
      />
      <SubmissionsTable submissions={rows} courses={courses ?? []} />
    </div>
  );
}
