import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  FileSpreadsheet,
  FolderKanban,
  PenSquare,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/ui/empty-state";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AdminAnalyticsCharts,
  type CourseCompletionPoint,
  type PassFailPoint,
  type TrendPoint,
} from "@/components/admin/analytics-charts";

function buildLast6MonthsBuckets(): { key: string; label: string }[] {
  const buckets: { key: string; label: string }[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-US", {
      month: "short",
      year: "2-digit",
    });
    buckets.push({ key, label });
  }
  return buckets;
}

export default async function AdminDashboardPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const [
    { data: profiles },
    { data: courses },
    { count: modulesCount },
    { count: assessmentsCount },
    { data: results },
    { data: enrollments },
    { data: recentSubmissions },
  ] = await Promise.all([
    admin.from("profiles").select("id, is_active, created_at"),
    admin.from("courses").select("id, title"),
    admin.from("modules").select("*", { count: "exact", head: true }),
    admin.from("assessments").select("*", { count: "exact", head: true }),
    admin
      .from("assessment_results")
      .select(
        "id, evaluation_status, pass_status, final_percentage, created_at"
      ),
    admin.from("course_enrollments").select("course_id, progress_percentage"),
    admin
      .from("assessment_results")
      .select(
        "id, attempt_id, evaluation_status, pass_status, objective_marks_obtained, objective_total_marks, final_marks_obtained, total_marks, pending_written_count, created_at, profiles(full_name, email), assessments(title)"
      )
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const allProfiles = profiles ?? [];
  const totalUsers = allProfiles.length;
  const activeUsers = allProfiles.filter((p) => p.is_active).length;

  const allResults = results ?? [];
  const totalSubmissions = allResults.length;
  const pendingEvaluations = allResults.filter(
    (r) => r.evaluation_status === "pending_review"
  ).length;

  const evaluatedResults = allResults.filter(
    (r) => r.final_percentage !== null && r.final_percentage !== undefined
  );
  const avgPerformance =
    evaluatedResults.length > 0
      ? Math.round(
          (evaluatedResults.reduce(
            (sum, r) => sum + Number(r.final_percentage || 0),
            0
          ) /
            evaluatedResults.length) *
            10
        ) / 10
      : null;

  const buckets = buildLast6MonthsBuckets();
  const regMap = new Map(buckets.map((b) => [b.key, 0]));
  for (const p of allProfiles) {
    const key = p.created_at.slice(0, 7);
    if (regMap.has(key)) regMap.set(key, (regMap.get(key) ?? 0) + 1);
  }
  const registrationTrends: TrendPoint[] = buckets.map((b) => ({
    label: b.label,
    count: regMap.get(b.key) ?? 0,
  }));

  const subMap = new Map(buckets.map((b) => [b.key, 0]));
  for (const r of allResults) {
    const key = r.created_at.slice(0, 7);
    if (subMap.has(key)) subMap.set(key, (subMap.get(key) ?? 0) + 1);
  }
  const submissionTrends: TrendPoint[] = buckets.map((b) => ({
    label: b.label,
    count: subMap.get(b.key) ?? 0,
  }));

  const passFailDistribution: PassFailPoint[] = [
    {
      name: "Passed",
      value: allResults.filter((r) => r.pass_status === "pass").length,
      color: "#34d399",
    },
    {
      name: "Failed",
      value: allResults.filter((r) => r.pass_status === "fail").length,
      color: "#f87171",
    },
    {
      name: "Pending Review",
      value: allResults.filter((r) => r.pass_status === "pending").length,
      color: "#fbbf24",
    },
  ];

  const courseMap = new Map((courses ?? []).map((c) => [c.id, c.title]));
  const enrByCourse = new Map<string, number[]>();
  for (const e of enrollments ?? []) {
    const arr = enrByCourse.get(e.course_id) ?? [];
    arr.push(Number(e.progress_percentage || 0));
    enrByCourse.set(e.course_id, arr);
  }
  const courseCompletionRates: CourseCompletionPoint[] = Array.from(
    enrByCourse.entries()
  )
    .slice(0, 6)
    .map(([courseId, pcts]) => ({
      course: (courseMap.get(courseId) || "Course").slice(0, 22),
      completionRate: Math.round(
        pcts.reduce((s, v) => s + v, 0) / pcts.length
      ),
      enrolled: pcts.length,
    }));

  const kpis = [
    {
      label: "Registered Users",
      value: totalUsers,
      icon: Users,
      href: "/admin/users",
    },
    {
      label: "Active Users",
      value: activeUsers,
      icon: UserCheck,
      href: "/admin/users",
    },
    {
      label: "Total Courses",
      value: (courses ?? []).length,
      icon: BookOpen,
      href: "/admin/courses",
    },
    {
      label: "Total Modules",
      value: modulesCount ?? 0,
      icon: FolderKanban,
      href: "/admin/modules",
    },
    {
      label: "Total Assessments",
      value: assessmentsCount ?? 0,
      icon: ClipboardList,
      href: "/admin/assessments",
    },
    {
      label: "Total Submissions",
      value: totalSubmissions,
      icon: FileSpreadsheet,
      href: "/admin/submissions",
    },
    {
      label: "Pending Evaluations",
      value: pendingEvaluations,
      icon: PenSquare,
      href: "/admin/evaluations",
      highlight: pendingEvaluations > 0,
    },
    {
      label: "Avg Assessment Score",
      value: avgPerformance !== null ? `${avgPerformance}%` : "—",
      icon: TrendingUp,
      href: "/admin/reports",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administration Overview"
        description="Real-time metrics across learners, courses, assessments, and evaluation queues."
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href="/admin/courses/create">Create Course</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/admin/assessments/create">Create Assessment</Link>
            </Button>
          </>
        }
      />

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <Link key={kpi.label} href={kpi.href} className="block group">
              <Card
                className={`overflow-hidden transition-colors group-hover:border-[#3A6580] ${
                  kpi.highlight ? "border-amber-400/50" : ""
                }`}
              >
                {idx === 0 && <div className="h-[2px] w-full aci-hairline-top" />}
                <CardContent className="p-5">
                  <div className="flex items-center justify-between text-[#B8C4CC]">
                    <span className="text-[11px] font-semibold uppercase tracking-wider">
                      {kpi.label}
                    </span>
                    <Icon
                      className={`h-4 w-4 ${
                        kpi.highlight ? "text-amber-300" : "text-[#58A6FF]"
                      }`}
                    />
                  </div>
                  <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
                    {kpi.value}
                  </p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Analytics Charts */}
      <AdminAnalyticsCharts
        registrationTrends={registrationTrends}
        submissionTrends={submissionTrends}
        passFailDistribution={passFailDistribution}
        courseCompletionRates={courseCompletionRates}
      />

      {/* Recent Submissions Queue */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Recent Submissions</CardTitle>
            <CardDescription>
              Latest learner assessment submissions and review status
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/submissions">
              View All Submissions
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {(recentSubmissions ?? []).length === 0 ? (
            <p className="text-sm text-[#8FA2B0] py-4">
              No assessment submissions have been recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-[#1C3849]">
              {(recentSubmissions ?? []).map((sub) => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const learner = sub.profiles as any;
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const ass = sub.assessments as any;
                return (
                  <div
                    key={sub.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-medium text-white">
                        {learner?.full_name || learner?.email}{" "}
                        <span className="font-normal text-[#B8C4CC]">
                          — {ass?.title}
                        </span>
                      </p>
                      <p className="text-xs text-[#8FA2B0]">
                        {formatDateTime(sub.created_at)} &middot; Objective:{" "}
                        {sub.objective_marks_obtained}/{sub.objective_total_marks}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      {sub.pending_written_count > 0 ? (
                        <Badge variant="warning">Pending Written Review</Badge>
                      ) : (
                        <Badge
                          variant={
                            sub.pass_status === "pass"
                              ? "success"
                              : "destructive"
                          }
                        >
                          {sub.final_marks_obtained}/{sub.total_marks} (
                          {sub.pass_status.toUpperCase()})
                        </Badge>
                      )}
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/admin/submissions/${sub.attempt_id}`}>
                          {sub.pending_written_count > 0 ? "Evaluate" : "Review"}
                        </Link>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
