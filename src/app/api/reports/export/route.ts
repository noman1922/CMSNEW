import { NextResponse } from "next/server";
import { getApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { toCsv } from "@/lib/utils";

export async function GET(request: Request) {
  const auth = await getApiAuth(["admin", "super_admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "assessments";
  const fromDate = searchParams.get("from");
  const toDate = searchParams.get("to");
  const courseId = searchParams.get("courseId");
  const moduleId = searchParams.get("moduleId");
  const assessmentId = searchParams.get("assessmentId");
  const studentId = searchParams.get("studentId");

  const admin = createAdminClient();
  let csv = "";
  let filename = `aci-report-${type}-${new Date().toISOString().slice(0, 10)}.csv`;

  if (type === "users") {
    let query = admin
      .from("profiles")
      .select("id, full_name, email, phone, role, department, job_title, is_active, created_at, last_login_at")
      .order("created_at", { ascending: false });

    if (fromDate) query = query.gte("created_at", fromDate);
    if (toDate) query = query.lte("created_at", `${toDate}T23:59:59Z`);
    if (studentId) query = query.eq("id", studentId);

    const { data } = await query;
    csv = toCsv(
      [
        "User ID",
        "Full Name",
        "Email",
        "Phone",
        "Role",
        "Department",
        "Job Title",
        "Status",
        "Registered At",
        "Last Login",
      ],
      (data ?? []).map((u) => [
        u.id,
        u.full_name,
        u.email,
        u.phone ?? "",
        u.role,
        u.department ?? "",
        u.job_title ?? "",
        u.is_active ? "Active" : "Inactive",
        u.created_at,
        u.last_login_at ?? "",
      ])
    );
  } else if (type === "enrollments") {
    let query = admin
      .from("course_enrollments")
      .select("*, profiles!course_enrollments_user_id_fkey(full_name, email), courses(title)")
      .order("enrolled_at", { ascending: false });

    if (fromDate) query = query.gte("enrolled_at", fromDate);
    if (toDate) query = query.lte("enrolled_at", `${toDate}T23:59:59Z`);
    if (courseId) query = query.eq("course_id", courseId);
    if (studentId) query = query.eq("user_id", studentId);

    const { data } = await query;
    csv = toCsv(
      [
        "Student Name",
        "Student Email",
        "Course",
        "Status",
        "Progress (%)",
        "Enrolled At",
        "Completed At",
      ],
      (data ?? []).map((e) => [
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (e.profiles as any)?.full_name ?? "",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (e.profiles as any)?.email ?? "",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (e.courses as any)?.title ?? "",
        e.status,
        e.progress_percentage,
        e.enrolled_at,
        e.completed_at ?? "",
      ])
    );
  } else if (type === "modules") {
    let query = admin
      .from("module_progress")
      .select("*, profiles(full_name, email), courses(title), modules(title)")
      .order("updated_at", { ascending: false });

    if (fromDate) query = query.gte("updated_at", fromDate);
    if (toDate) query = query.lte("updated_at", `${toDate}T23:59:59Z`);
    if (courseId) query = query.eq("course_id", courseId);
    if (moduleId) query = query.eq("module_id", moduleId);
    if (studentId) query = query.eq("user_id", studentId);

    const { data } = await query;
    csv = toCsv(
      [
        "Student Name",
        "Student Email",
        "Course",
        "Module",
        "Status",
        "Progress (%)",
        "Assessment Done",
        "Completed At",
      ],
      (data ?? []).map((m) => [
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (m.profiles as any)?.full_name ?? "",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (m.profiles as any)?.email ?? "",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (m.courses as any)?.title ?? "",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (m.modules as any)?.title ?? "",
        m.status,
        m.progress_percentage,
        m.assessment_completed ? "Yes" : "No",
        m.completed_at ?? "",
      ])
    );
  } else if (type === "evaluations") {
    let query = admin
      .from("manual_evaluations")
      .select(
        "*, questions(question_text), evaluator:profiles!manual_evaluations_evaluator_id_fkey(full_name), assessment_attempts(user_id, assessments(title, course_id, module_id), profiles(full_name, email))"
      )
      .order("evaluated_at", { ascending: false });

    if (fromDate) query = query.gte("evaluated_at", fromDate);
    if (toDate) query = query.lte("evaluated_at", `${toDate}T23:59:59Z`);

    const { data } = await query;
    const filtered = (data ?? []).filter((row) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const attempt = row.assessment_attempts as any;
      if (studentId && attempt?.user_id !== studentId) return false;
      if (courseId && attempt?.assessments?.course_id !== courseId) return false;
      if (moduleId && attempt?.assessments?.module_id !== moduleId) return false;
      return true;
    });

    csv = toCsv(
      [
        "Student Name",
        "Student Email",
        "Assessment",
        "Question",
        "Marks Awarded",
        "Max Marks",
        "Evaluator",
        "Feedback",
        "Evaluated At",
      ],
      filtered.map((ev) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const attempt = ev.assessment_attempts as any;
        return [
          attempt?.profiles?.full_name ?? "",
          attempt?.profiles?.email ?? "",
          attempt?.assessments?.title ?? "",
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (ev.questions as any)?.question_text ?? "",
          ev.marks_awarded,
          ev.max_marks,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (ev.evaluator as any)?.full_name ?? "",
          ev.feedback ?? "",
          ev.evaluated_at,
        ];
      })
    );
  } else {
    // assessments / pass_fail / student performance
    let query = admin
      .from("assessment_results")
      .select(
        "*, profiles(full_name, email), assessments(title, course_id, module_id, courses(title), modules(title))"
      )
      .order("created_at", { ascending: false });

    if (fromDate) query = query.gte("created_at", fromDate);
    if (toDate) query = query.lte("created_at", `${toDate}T23:59:59Z`);
    if (assessmentId) query = query.eq("assessment_id", assessmentId);
    if (studentId) query = query.eq("user_id", studentId);

    const { data } = await query;
    const filtered = (data ?? []).filter((row) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ass = row.assessments as any;
      if (courseId && ass?.course_id !== courseId) return false;
      if (moduleId && ass?.module_id !== moduleId) return false;
      return true;
    });

    csv = toCsv(
      [
        "Student Name",
        "Student Email",
        "Course",
        "Module",
        "Assessment",
        "Total Marks",
        "Objective Marks",
        "Written Marks",
        "Final Marks",
        "Objective (%)",
        "Final (%)",
        "Pass Status",
        "Evaluation Status",
        "Pending Written",
        "Submitted At",
      ],
      filtered.map((r) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const ass = r.assessments as any;
        return [
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (r.profiles as any)?.full_name ?? "",
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (r.profiles as any)?.email ?? "",
          ass?.courses?.title ?? "",
          ass?.modules?.title ?? "",
          ass?.title ?? "",
          r.total_marks,
          r.objective_marks_obtained,
          r.written_marks_obtained,
          r.pending_written_count > 0 ? "Pending" : r.final_marks_obtained,
          r.objective_percentage,
          r.final_percentage ?? "Pending",
          r.pass_status,
          r.evaluation_status,
          r.pending_written_count,
          r.created_at,
        ];
      })
    );
  }

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
