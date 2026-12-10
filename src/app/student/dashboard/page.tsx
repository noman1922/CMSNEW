import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  User,
} from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDate, formatDateTime } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";

export default async function StudentDashboardPage() {
  const { userId, profile } = await requireAuth();
  const admin = createAdminClient();

  const [
    { data: enrollments },
    { data: moduleProgressRows },
    { data: results },
    { data: attempts },
    { data: activities },
  ] = await Promise.all([
    admin
      .from("course_enrollments")
      .select("*, courses(*)")
      .eq("user_id", userId)
      .neq("status", "dropped")
      .order("enrolled_at", { ascending: false }),
    admin
      .from("module_progress")
      .select("*, modules(title, course_id)")
      .eq("user_id", userId),
    admin
      .from("assessment_results")
      .select("*, assessments(id, title, course_id, courses(title))")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(5),
    admin
      .from("assessment_attempts")
      .select("assessment_id, status")
      .eq("user_id", userId),
    admin
      .from("activity_logs")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  const enrolledList = enrollments ?? [];
  const enrolledCourseIds = enrolledList.map((e) => e.course_id);

  const [{ data: availableModules }, { data: courseAssessments }] =
    enrolledCourseIds.length > 0
      ? await Promise.all([
          admin
            .from("modules")
            .select("id, course_id, title, sort_order")
            .in("course_id", enrolledCourseIds)
            .eq("is_published", true)
            .order("sort_order", { ascending: true }),
          admin
            .from("assessments")
            .select(
              "id, title, course_id, module_id, duration_minutes, total_marks, end_date, courses(title)"
            )
            .in("course_id", enrolledCourseIds)
            .eq("is_published", true),
        ])
      : [{ data: [] }, { data: [] }];

  const totalModules = (availableModules ?? []).length;
  const completedModules = (moduleProgressRows ?? []).filter(
    (m) => m.status === "completed"
  ).length;

  const submittedAssessmentIds = new Set(
    (attempts ?? [])
      .filter((a) => a.status !== "in_progress")
      .map((a) => a.assessment_id)
  );

  const pendingAssessments = (courseAssessments ?? []).filter(
    (a) => !submittedAssessmentIds.has(a.id)
  );

  const overallProgress =
    enrolledList.length > 0
      ? Math.round(
          enrolledList.reduce(
            (sum, e) => sum + Number(e.progress_percentage || 0),
            0
          ) / enrolledList.length
        )
      : 0;

  const moduleCountByCourse = new Map<string, number>();
  for (const m of availableModules ?? []) {
    moduleCountByCourse.set(
      m.course_id,
      (moduleCountByCourse.get(m.course_id) ?? 0) + 1
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[#1E3B4D] pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Welcome back, {profile.full_name || "Learner"}
          </h1>
          <p className="mt-1 text-sm text-[#B8C4CC]">
            {profile.job_title || profile.department
              ? [profile.job_title, profile.department]
                  .filter(Boolean)
                  .join(" · ")
              : profile.email}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/student/profile">
              <User className="h-4 w-4" />
              My Profile
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/student/courses">
              My Courses
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="overflow-hidden">
          <div className="h-[2px] w-full aci-hairline-top" />
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-[#B8C4CC]">
              <span className="text-[11px] font-semibold uppercase tracking-wider">
                Enrolled Courses
              </span>
              <BookOpen className="h-4 w-4 text-[#58A6FF]" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
              {enrolledList.length}
            </p>
            <p className="mt-1.5 text-xs text-[#8FA2B0]">
              Active assigned learning paths
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-[#B8C4CC]">
              <span className="text-[11px] font-semibold uppercase tracking-wider">
                Completed Modules
              </span>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
              {completedModules}{" "}
              <span className="text-sm font-normal text-[#8FA2B0]">
                / {totalModules}
              </span>
            </p>
            <p className="mt-1.5 text-xs text-[#8FA2B0]">
              {Math.max(0, totalModules - completedModules)} remaining module(s)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-[#B8C4CC]">
              <span className="text-[11px] font-semibold uppercase tracking-wider">
                Pending Assessments
              </span>
              <Clock className="h-4 w-4 text-amber-300" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
              {pendingAssessments.length}
            </p>
            <p className="mt-1.5 text-xs text-[#8FA2B0]">
              Awaiting completion
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-[#B8C4CC]">
              <span className="text-[11px] font-semibold uppercase tracking-wider">
                Overall Progress
              </span>
              <ClipboardCheck className="h-4 w-4 text-[#B44BD6]" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
              {overallProgress}%
            </p>
            <div className="mt-2.5">
              <Progress value={overallProgress} label="Overall progress" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Assigned Courses */}
        <div className="lg:col-span-2 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              Assigned Courses
            </h2>
            <Link
              href="/student/courses"
              className="text-xs font-medium text-[#58A6FF] hover:text-[#79B8FF]"
            >
              View all courses
            </Link>
          </div>

          {enrolledList.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title="No courses assigned yet"
              description="Courses assigned to you by an administrator or public courses you enroll in will appear here."
              action={
                <Button size="sm" asChild>
                  <Link href="/student/courses">Browse Available Courses</Link>
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {enrolledList.map((enrollment) => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const course = enrollment.courses as any;
                if (!course) return null;
                const modCount = moduleCountByCourse.get(course.id) ?? 0;
                const pct = Math.round(
                  Number(enrollment.progress_percentage || 0)
                );

                return (
                  <Card
                    key={enrollment.id}
                    className="flex flex-col overflow-hidden"
                  >
                    {course.thumbnail_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={course.thumbnail_url}
                        alt={course.title}
                        className="h-32 w-full object-cover border-b border-[#254457]"
                      />
                    ) : (
                      <div className="h-24 w-full bg-[#091A24] border-b border-[#1E3B4D] flex items-center justify-center text-[#58A6FF]/70">
                        <BookOpen className="h-7 w-7" />
                      </div>
                    )}
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant={
                            enrollment.status === "completed"
                              ? "success"
                              : "info"
                          }
                        >
                          {enrollment.status === "completed"
                            ? "Completed"
                            : "In Progress"}
                        </Badge>
                        <span className="text-xs text-[#8FA2B0]">
                          {modCount} {modCount === 1 ? "module" : "modules"}
                        </span>
                      </div>
                      <CardTitle className="mt-1.5 line-clamp-1">
                        {course.title}
                      </CardTitle>
                      <CardDescription className="line-clamp-2 text-xs">
                        {course.description ||
                          `Instructor: ${course.instructor_name}`}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="mt-auto space-y-3">
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-[#8FA2B0]">Course progress</span>
                          <span className="font-medium text-white tabular-nums">
                            {pct}%
                          </span>
                        </div>
                        <Progress value={pct} label={`${course.title} progress`} />
                      </div>
                      <Button size="sm" className="w-full" asChild>
                        <Link href={`/student/courses/${course.id}`}>
                          Continue Learning
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Pending Assessments */}
          <Card>
            <CardHeader>
              <CardTitle>Pending Assessments</CardTitle>
              <CardDescription>
                Published assessments in your courses awaiting submission.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {pendingAssessments.length === 0 ? (
                <p className="text-sm text-[#8FA2B0] py-1">
                  You have no pending assessments right now.
                </p>
              ) : (
                <div className="divide-y divide-[#1C3849]">
                  {pendingAssessments.map((ass) => (
                    <div
                      key={ass.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="space-y-0.5">
                        <p className="text-sm font-medium text-white">
                          {ass.title}
                        </p>
                        <p className="text-xs text-[#B8C4CC]">
                          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                          {(ass.courses as any)?.title} &middot;{" "}
                          {ass.duration_minutes} min &middot; {ass.total_marks}{" "}
                          marks
                          {ass.end_date
                            ? ` · Due ${formatDate(ass.end_date)}`
                            : ""}
                        </p>
                      </div>
                      <Button size="sm" asChild>
                        <Link href={`/student/assessments/${ass.id}`}>
                          Start Assessment
                        </Link>
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Recent Results & Activity */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Recent Results</CardTitle>
                <CardDescription>Latest assessment outcomes</CardDescription>
              </div>
              <Link
                href="/student/results"
                className="text-xs font-medium text-[#58A6FF] hover:text-[#79B8FF]"
              >
                All results
              </Link>
            </CardHeader>
            <CardContent>
              {(results ?? []).length === 0 ? (
                <p className="text-sm text-[#8FA2B0]">
                  No assessment results recorded yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {(results ?? []).map((r) => {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const ass = r.assessments as any;
                    return (
                      <Link
                        key={r.id}
                        href={`/student/assessments/${r.assessment_id}/result?attemptId=${r.attempt_id}`}
                        className="block rounded border border-[#1E3B4D] bg-[#091A24] p-3 hover:border-[#345B73] transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium text-white line-clamp-1">
                            {ass?.title || "Assessment"}
                          </p>
                          {r.pending_written_count > 0 ? (
                            <Badge variant="warning">Pending Review</Badge>
                          ) : !r.is_published ? (
                            <Badge variant="secondary">Withheld</Badge>
                          ) : (
                            <Badge
                              variant={
                                r.pass_status === "pass"
                                  ? "success"
                                  : "destructive"
                              }
                            >
                              {r.pass_status === "pass" ? "Passed" : "Failed"}
                            </Badge>
                          )}
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-xs text-[#8FA2B0] tabular-nums">
                          <span>
                            {!r.is_published
                              ? "Awaiting publication"
                              : r.pending_written_count > 0
                              ? `Objective: ${r.objective_marks_obtained}/${r.objective_total_marks}`
                              : `Final: ${r.final_marks_obtained}/${r.total_marks} (${r.final_percentage}%)`}
                          </span>
                          <span>{formatDate(r.created_at)}</span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Your latest learning records</CardDescription>
            </CardHeader>
            <CardContent>
              {(activities ?? []).length === 0 ? (
                <p className="text-sm text-[#8FA2B0]">
                  No recent activity recorded yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {(activities ?? []).map((act) => (
                    <div
                      key={act.id}
                      className="flex items-start gap-2.5 text-xs"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#58A6FF] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium text-white capitalize">
                          {act.action.replace(/_/g, " ")}
                        </p>
                        <p className="text-[#8FA2B0]">
                          {formatDateTime(act.created_at)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
