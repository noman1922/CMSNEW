import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageHeader } from "@/components/ui/empty-state";
import {
  ReportsCenter,
  type ReportFilterOptions,
  type ReportsDataset,
} from "@/components/admin/reports-center";

export default async function AdminReportsPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const [
    { data: courses },
    { data: modules },
    { data: assessments },
    { data: profiles },
    { data: enrollments },
    { data: moduleProgress },
    { data: results },
    { data: evaluations },
  ] = await Promise.all([
    admin.from("courses").select("id, title").order("title", { ascending: true }),
    admin
      .from("modules")
      .select("id, course_id, title")
      .order("sort_order", { ascending: true }),
    admin
      .from("assessments")
      .select("id, course_id, title")
      .order("title", { ascending: true }),
    admin
      .from("profiles")
      .select("id, full_name, email, role, is_active, created_at")
      .order("created_at", { ascending: false }),
    admin
      .from("course_enrollments")
      .select(
        "id, user_id, course_id, status, progress_percentage, enrolled_at, profiles!course_enrollments_user_id_fkey(full_name, email), courses(title)"
      )
      .order("enrolled_at", { ascending: false }),
    admin
      .from("module_progress")
      .select(
        "id, user_id, course_id, module_id, status, progress_percentage, updated_at, profiles(full_name, email), courses(title), modules(title)"
      )
      .order("updated_at", { ascending: false }),
    admin
      .from("assessment_results")
      .select(
        "id, user_id, assessment_id, objective_marks_obtained, final_marks_obtained, total_marks, final_percentage, pass_status, pending_written_count, created_at, profiles(full_name, email), assessments(title, course_id, module_id, courses(title))"
      )
      .order("created_at", { ascending: false }),
    admin
      .from("manual_evaluations")
      .select(
        "id, marks_awarded, max_marks, evaluated_at, evaluator:profiles!manual_evaluations_evaluator_id_fkey(full_name), assessment_attempts(user_id, assessments(title, course_id, module_id), profiles(full_name, email))"
      )
      .order("evaluated_at", { ascending: false }),
  ]);

  const options: ReportFilterOptions = {
    courses: courses ?? [],
    modules: modules ?? [],
    assessments: assessments ?? [],
    students: (profiles ?? []).map((p) => ({
      id: p.id,
      full_name: p.full_name,
      email: p.email,
    })),
  };

  const dataset: ReportsDataset = {
    users: profiles ?? [],
    enrollments: (enrollments ?? []).map((e) => ({
      id: e.id,
      user_id: e.user_id,
      course_id: e.course_id,
      student_name:
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (e.profiles as any)?.full_name || (e.profiles as any)?.email || "—",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      course_title: (e.courses as any)?.title || "—",
      status: e.status,
      progress_percentage: Number(e.progress_percentage || 0),
      enrolled_at: e.enrolled_at,
    })),
    moduleCompletions: (moduleProgress ?? []).map((m) => ({
      id: m.id,
      user_id: m.user_id,
      course_id: m.course_id,
      module_id: m.module_id,
      student_name:
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (m.profiles as any)?.full_name || (m.profiles as any)?.email || "—",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      course_title: (m.courses as any)?.title || "—",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      module_title: (m.modules as any)?.title || "—",
      status: m.status,
      progress_percentage: Number(m.progress_percentage || 0),
      updated_at: m.updated_at,
    })),
    results: (results ?? []).map((r) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ass = r.assessments as any;
      return {
        id: r.id,
        user_id: r.user_id,
        assessment_id: r.assessment_id,
        course_id: ass?.course_id || "",
        module_id: ass?.module_id || null,
        student_name:
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (r.profiles as any)?.full_name || (r.profiles as any)?.email || "—",
        course_title: ass?.courses?.title || "—",
        assessment_title: ass?.title || "—",
        objective_marks_obtained: Number(r.objective_marks_obtained || 0),
        final_marks_obtained: Number(r.final_marks_obtained || 0),
        total_marks: Number(r.total_marks || 0),
        final_percentage:
          r.final_percentage !== null ? Number(r.final_percentage) : null,
        pass_status: r.pass_status,
        pending_written_count: r.pending_written_count,
        created_at: r.created_at,
      };
    }),
    evaluations: (evaluations ?? []).map((ev) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const att = ev.assessment_attempts as any;
      return {
        id: ev.id,
        student_id: att?.user_id || "",
        course_id: att?.assessments?.course_id || "",
        module_id: att?.assessments?.module_id || null,
        student_name:
          att?.profiles?.full_name || att?.profiles?.email || "—",
        assessment_title: att?.assessments?.title || "—",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        evaluator_name: (ev.evaluator as any)?.full_name || "Admin",
        marks_awarded: Number(ev.marks_awarded || 0),
        max_marks: Number(ev.max_marks || 0),
        evaluated_at: ev.evaluated_at,
      };
    }),
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Generate filterable administrative reports and download CSV datasets."
      />
      <ReportsCenter options={options} dataset={dataset} />
    </div>
  );
}
