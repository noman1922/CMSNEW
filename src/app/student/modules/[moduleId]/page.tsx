import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { evaluateModuleUnlock } from "@/lib/services/progress";
import type {
  Assessment,
  Module,
  ModuleProgress,
  ModuleResource,
  ModuleVideo,
  VideoProgress,
} from "@/types/database";
import { ModuleWorkspace } from "@/components/student/module-workspace";

export default async function StudentModulePage({
  params,
}: {
  params: Promise<{ moduleId: string }>;
}) {
  const { moduleId } = await params;
  const { userId, profile } = await requireAuth();
  const admin = createAdminClient();
  const isAdmin =
    profile.role === "admin" || profile.role === "super_admin";

  const { data: mod } = await admin
    .from("modules")
    .select("*, courses(*)")
    .eq("id", moduleId)
    .single();

  if (!mod || (!mod.is_published && !isAdmin)) {
    notFound();
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const course = mod.courses as any;

  if (!isAdmin) {
    const { data: enrollment } = await admin
      .from("course_enrollments")
      .select("id")
      .eq("course_id", mod.course_id)
      .eq("user_id", userId)
      .neq("status", "dropped")
      .maybeSingle();

    if (!enrollment) {
      redirect(`/student/courses/${mod.course_id}`);
    }
  }

  const [
    { data: courseModules },
    { data: allProgress },
    { data: resources },
    { data: videos },
    { data: videoProgress },
    { data: assessments },
    { data: userAttempts },
    { data: userResults },
  ] = await Promise.all([
    admin
      .from("modules")
      .select("*")
      .eq("course_id", mod.course_id)
      .eq("is_published", true)
      .order("sort_order", { ascending: true }),
    admin
      .from("module_progress")
      .select("*")
      .eq("user_id", userId)
      .eq("course_id", mod.course_id),
    admin
      .from("module_resources")
      .select("*")
      .eq("module_id", moduleId)
      .order("sort_order", { ascending: true }),
    admin
      .from("module_videos")
      .select("*")
      .eq("module_id", moduleId)
      .order("sort_order", { ascending: true }),
    admin
      .from("video_progress")
      .select("*")
      .eq("user_id", userId)
      .eq("module_id", moduleId),
    admin
      .from("assessments")
      .select("*")
      .eq("module_id", moduleId)
      .eq("is_published", true)
      .order("created_at", { ascending: true }),
    admin
      .from("assessment_attempts")
      .select("id, assessment_id, status")
      .eq("user_id", userId),
    admin
      .from("assessment_results")
      .select(
        "attempt_id, assessment_id, evaluation_status, pass_status, final_marks_obtained, objective_marks_obtained, total_marks, pending_written_count, is_published, created_at, assessments(module_id)"
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
  ]);

  const orderedModules = (courseModules ?? []) as Module[];
  const progressMap = new Map<string, ModuleProgress>(
    (allProgress ?? []).map((p) => [p.module_id, p as ModuleProgress])
  );
  const passedModuleIds = new Set<string>(
    (userResults ?? [])
      .filter((r) => r.pass_status === "pass")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((r) => (r.assessments as any)?.module_id)
      .filter(Boolean)
  );

  if (!isAdmin) {
    const lockState = evaluateModuleUnlock({
      module: mod as Module,
      orderedModules,
      progressMap,
      passedModuleIds,
      sequentialCourse: Boolean(course?.sequential_modules),
    });
    if (!lockState.isUnlocked) {
      redirect(`/student/courses/${mod.course_id}`);
    }
  }

  const currentIdx = orderedModules.findIndex((m) => m.id === moduleId);
  const nextModuleId =
    currentIdx >= 0 && currentIdx < orderedModules.length - 1
      ? orderedModules[currentIdx + 1].id
      : null;

  const enrichedAssessments = ((assessments ?? []) as Assessment[]).map((a) => {
    const attemptCount = (userAttempts ?? []).filter(
      (att) => att.assessment_id === a.id && att.status !== "in_progress"
    ).length;
    const latestResult =
      (userResults ?? []).find((r) => r.assessment_id === a.id) ?? null;
    return {
      ...a,
      attemptCount,
      latestResult,
    };
  });

  return (
    <div className="space-y-5">
      <div>
        <Link
          href={`/student/courses/${mod.course_id}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8FA2B0] hover:text-white mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {course?.title || "Course"}
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          {mod.title}
        </h1>
      </div>

      <ModuleWorkspace
        module={mod as Module}
        resources={(resources ?? []) as ModuleResource[]}
        videos={(videos ?? []) as ModuleVideo[]}
        videoProgress={(videoProgress ?? []) as VideoProgress[]}
        assessments={enrichedAssessments}
        progress={progressMap.get(moduleId) ?? null}
        nextModuleId={nextModuleId}
      />
    </div>
  );
}
