import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Lock,
  PlayCircle,
} from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { evaluateModuleUnlock } from "@/lib/services/progress";
import type { Module, ModuleProgress } from "@/types/database";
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
import { SelfEnrollButton } from "@/components/student/enroll-button";

export default async function StudentCourseDetailPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const { userId, profile } = await requireAuth();
  const admin = createAdminClient();
  const isAdmin =
    profile.role === "admin" || profile.role === "super_admin";

  const { data: course } = await admin
    .from("courses")
    .select("*")
    .eq("id", courseId)
    .single();

  if (!course) notFound();

  const { data: enrollment } = await admin
    .from("course_enrollments")
    .select("*")
    .eq("course_id", courseId)
    .eq("user_id", userId)
    .neq("status", "dropped")
    .maybeSingle();

  if (!enrollment && !isAdmin && course.visibility !== "public") {
    notFound();
  }

  const [
    { data: modules },
    { data: progressRows },
    { data: resources },
    { data: videos },
    { data: assessments },
    { data: passedResults },
  ] = await Promise.all([
    admin
      .from("modules")
      .select("*")
      .eq("course_id", courseId)
      .eq("is_published", true)
      .order("sort_order", { ascending: true }),
    admin
      .from("module_progress")
      .select("*")
      .eq("user_id", userId)
      .eq("course_id", courseId),
    admin.from("module_resources").select("id, module_id"),
    admin.from("module_videos").select("id, module_id"),
    admin
      .from("assessments")
      .select("id, module_id, title, assessment_type, total_marks, duration_minutes")
      .eq("course_id", courseId)
      .eq("is_published", true),
    admin
      .from("assessment_results")
      .select("assessment_id, pass_status, assessments(module_id)")
      .eq("user_id", userId)
      .eq("pass_status", "pass"),
  ]);

  const orderedModules = (modules ?? []) as Module[];
  const progressMap = new Map<string, ModuleProgress>(
    (progressRows ?? []).map((p) => [p.module_id, p as ModuleProgress])
  );
  const passedModuleIds = new Set<string>(
    (passedResults ?? [])
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((r) => (r.assessments as any)?.module_id)
      .filter(Boolean)
  );

  const coursePct = Math.round(Number(enrollment?.progress_percentage ?? 0));

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/student/courses"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8FA2B0] hover:text-white mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Courses
        </Link>

        <Card>
          <CardContent className="p-6">
            <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
              <div className="space-y-2 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">
                    {course.category || "Training Course"}
                  </Badge>
                  {course.sequential_modules && (
                    <Badge variant="info">Sequential Progression</Badge>
                  )}
                  {enrollment && (
                    <Badge
                      variant={
                        enrollment.status === "completed" ? "success" : "info"
                      }
                    >
                      {enrollment.status === "completed"
                        ? "Completed"
                        : "Enrolled"}
                    </Badge>
                  )}
                </div>
                <h1 className="text-2xl font-semibold tracking-tight text-white">
                  {course.title}
                </h1>
                <p className="text-sm leading-relaxed text-[#B8C4CC]">
                  {course.description}
                </p>
                <p className="text-xs text-[#8FA2B0] pt-1">
                  Instructor:{" "}
                  <span className="font-medium text-[#E5EDF2]">
                    {course.instructor_name}
                  </span>{" "}
                  · {orderedModules.length} published module(s)
                  {course.estimated_hours > 0
                    ? ` · Approx. ${course.estimated_hours} hrs`
                    : ""}
                </p>
              </div>

              <div className="w-full md:w-64 shrink-0 space-y-3">
                {enrollment ? (
                  <div className="rounded-md border border-[#254457] bg-[#091A24] p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#B8C4CC]">
                        Overall Progress
                      </span>
                      <span className="font-semibold text-white tabular-nums">
                        {coursePct}%
                      </span>
                    </div>
                    <Progress value={coursePct} />
                  </div>
                ) : (
                  <SelfEnrollButton courseId={course.id} />
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Course Modules */}
      <div className="space-y-4">
        <h2 className="text-base font-semibold text-white">
          Course Curriculum
        </h2>

        {orderedModules.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-5 w-5" />}
            title="No published modules yet"
            description="Course modules will appear here once published by your instructor."
          />
        ) : (
          <div className="space-y-3">
            {orderedModules.map((mod, idx) => {
              const progress = progressMap.get(mod.id);
              const lockState = isAdmin
                ? { isUnlocked: true, reason: null }
                : enrollment
                ? evaluateModuleUnlock({
                    module: mod,
                    orderedModules,
                    progressMap,
                    passedModuleIds,
                    sequentialCourse: course.sequential_modules,
                  })
                : { isUnlocked: false, reason: "Enroll in the course to access modules." };

              const resCount = (resources ?? []).filter(
                (r) => r.module_id === mod.id
              ).length;
              const vidCount = (videos ?? []).filter(
                (v) => v.module_id === mod.id
              ).length;
              const modAssessments = (assessments ?? []).filter(
                (a) => a.module_id === mod.id
              );
              const modPct = Math.round(Number(progress?.progress_percentage ?? 0));

              return (
                <Card
                  key={mod.id}
                  className={!lockState.isUnlocked ? "bg-[#091A24]/80" : ""}
                >
                  <CardHeader className="pb-3">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#7E94A3]">
                            Module {idx + 1}
                          </span>
                          {progress?.status === "completed" ? (
                            <Badge variant="success">Completed</Badge>
                          ) : progress?.status === "in_progress" ? (
                            <Badge variant="info">In Progress ({modPct}%)</Badge>
                          ) : !lockState.isUnlocked ? (
                            <Badge variant="secondary">Locked</Badge>
                          ) : (
                            <Badge variant="outline">Available</Badge>
                          )}
                        </div>
                        <CardTitle className="text-base">{mod.title}</CardTitle>
                        {mod.description && (
                          <CardDescription>{mod.description}</CardDescription>
                        )}
                      </div>

                      <div className="shrink-0">
                        {lockState.isUnlocked ? (
                          <Button size="sm" asChild>
                            <Link href={`/student/modules/${mod.id}`}>
                              {progress?.status === "completed"
                                ? "Review Module"
                                : progress?.status === "in_progress"
                                ? "Continue Module"
                                : "Open Module"}
                              <ArrowRight className="h-4 w-4" />
                            </Link>
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" disabled>
                            <Lock className="h-3.5 w-3.5" />
                            Locked
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#8FA2B0]">
                      <span className="inline-flex items-center gap-1.5">
                        <FileText className="h-3.5 w-3.5" />
                        {resCount} learning material(s)
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <PlayCircle className="h-3.5 w-3.5" />
                        {vidCount} recorded lesson(s)
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <ClipboardCheck className="h-3.5 w-3.5" />
                        {modAssessments.length} assessment(s)
                      </span>
                      {progress?.status === "completed" && (
                        <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Completed
                        </span>
                      )}
                    </div>
                    {!lockState.isUnlocked && lockState.reason && (
                      <p className="mt-2 text-xs text-amber-300">
                        {lockState.reason}
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Course-level Assessments (not attached to a specific module) */}
      {(assessments ?? []).filter((a) => !a.module_id).length > 0 && enrollment && (
        <div className="space-y-3 pt-4 border-t border-[#254457]">
          <h2 className="text-base font-semibold text-white">
            Course Assessments
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {(assessments ?? [])
              .filter((a) => !a.module_id)
              .map((ass) => (
                <Card key={ass.id}>
                  <CardContent className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {ass.title}
                      </p>
                      <p className="text-xs text-[#8FA2B0] mt-0.5">
                        {ass.duration_minutes} mins · {ass.total_marks} marks
                      </p>
                    </div>
                    <Button size="sm" asChild>
                      <Link href={`/student/assessments/${ass.id}`}>Open</Link>
                    </Button>
                  </CardContent>
                </Card>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
