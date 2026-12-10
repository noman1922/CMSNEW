import { createAdminClient } from "@/lib/supabase/admin";
import type { Module, ModuleProgress } from "@/types/database";

export interface ModuleLockState {
  isUnlocked: boolean;
  reason: string | null;
}

/**
 * Evaluates whether a learner can access a given module based on course
 * sequential settings and module unlock_rule.
 */
export function evaluateModuleUnlock(params: {
  module: Module;
  orderedModules: Module[];
  progressMap: Map<string, ModuleProgress>;
  passedModuleIds: Set<string>;
  sequentialCourse: boolean;
}): ModuleLockState {
  const { module, orderedModules, progressMap, passedModuleIds, sequentialCourse } =
    params;

  const index = orderedModules.findIndex((m) => m.id === module.id);
  const prevModule = index > 0 ? orderedModules[index - 1] : null;

  // Scheduled unlock check
  if (module.unlock_rule === "scheduled" && module.unlock_date) {
    const unlockAt = new Date(module.unlock_date);
    if (unlockAt.getTime() > Date.now()) {
      return {
        isUnlocked: false,
        reason: `Unlocks on ${unlockAt.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })}`,
      };
    }
  }

  if (!prevModule) {
    return { isUnlocked: true, reason: null };
  }

  const effectiveRule =
    module.unlock_rule !== "always"
      ? module.unlock_rule
      : sequentialCourse
      ? "previous_completed"
      : "always";

  if (effectiveRule === "previous_completed") {
    const prevProgress = progressMap.get(prevModule.id);
    if (!prevProgress || prevProgress.status !== "completed") {
      return {
        isUnlocked: false,
        reason: `Complete "${prevModule.title}" to unlock this module.`,
      };
    }
  }

  if (effectiveRule === "assessment_passed") {
    if (!passedModuleIds.has(prevModule.id)) {
      return {
        isUnlocked: false,
        reason: `Pass the assessment in "${prevModule.title}" to unlock this module.`,
      };
    }
  }

  return { isUnlocked: true, reason: null };
}

/**
 * Recalculates a learner's module progress and rolls up course enrollment progress.
 */
export async function recalculateModuleAndCourseProgress(
  userId: string,
  moduleId: string
) {
  const admin = createAdminClient();

  const { data: mod } = await admin
    .from("modules")
    .select("id, course_id")
    .eq("id", moduleId)
    .single();

  if (!mod) return;

  const [
    { data: resources },
    { data: videos },
    { data: assessments },
    { data: existingProgress },
    { data: videoProgressRows },
  ] = await Promise.all([
    admin.from("module_resources").select("id").eq("module_id", moduleId),
    admin
      .from("module_videos")
      .select("id, is_required")
      .eq("module_id", moduleId),
    admin
      .from("assessments")
      .select("id")
      .eq("module_id", moduleId)
      .eq("is_published", true),
    admin
      .from("module_progress")
      .select("*")
      .eq("user_id", userId)
      .eq("module_id", moduleId)
      .maybeSingle(),
    admin
      .from("video_progress")
      .select("video_id, is_completed")
      .eq("user_id", userId)
      .eq("module_id", moduleId),
  ]);

  const materialsViewed: string[] = existingProgress?.materials_viewed ?? [];
  const completedVideoIds = (videoProgressRows ?? [])
    .filter((v) => v.is_completed)
    .map((v) => v.video_id);

  // Check if all published assessments in this module have at least one submitted/evaluated attempt
  const assessmentIds = (assessments ?? []).map((a) => a.id);
  let completedAssessmentsCount = 0;
  if (assessmentIds.length > 0) {
    const { data: submittedAttempts } = await admin
      .from("assessment_attempts")
      .select("assessment_id")
      .eq("user_id", userId)
      .in("assessment_id", assessmentIds)
      .in("status", ["submitted", "timed_out", "evaluated"]);

    const uniqueCompleted = new Set(
      (submittedAttempts ?? []).map((a) => a.assessment_id)
    );
    completedAssessmentsCount = uniqueCompleted.size;
  }

  const totalResources = (resources ?? []).length;
  const requiredVideos = (videos ?? []).filter((v) => v.is_required);
  const totalVideos = requiredVideos.length;
  const totalAssessments = assessmentIds.length;

  const totalUnits = totalResources + totalVideos + totalAssessments;
  const completedResources = (resources ?? []).filter((r) =>
    materialsViewed.includes(r.id)
  ).length;
  const completedVideos = requiredVideos.filter((v) =>
    completedVideoIds.includes(v.id)
  ).length;

  const completedUnits =
    completedResources + completedVideos + completedAssessmentsCount;

  const progressPct =
    totalUnits === 0
      ? existingProgress?.status === "completed"
        ? 100
        : 0
      : Math.min(100, Math.round((completedUnits / totalUnits) * 100));

  const assessmentCompleted =
    totalAssessments === 0 || completedAssessmentsCount >= totalAssessments;

  const status =
    progressPct >= 100
      ? "completed"
      : progressPct > 0 || materialsViewed.length > 0 || completedVideoIds.length > 0
      ? "in_progress"
      : "not_started";

  await admin.from("module_progress").upsert(
    {
      user_id: userId,
      course_id: mod.course_id,
      module_id: moduleId,
      status,
      materials_viewed: materialsViewed,
      videos_completed: completedVideoIds,
      assessment_completed: assessmentCompleted,
      progress_percentage: progressPct,
      started_at: existingProgress?.started_at ?? new Date().toISOString(),
      completed_at:
        status === "completed"
          ? existingProgress?.completed_at ?? new Date().toISOString()
          : null,
    },
    { onConflict: "user_id,module_id" }
  );

  // Roll up course enrollment progress
  const { data: publishedModules } = await admin
    .from("modules")
    .select("id")
    .eq("course_id", mod.course_id)
    .eq("is_published", true);

  if (publishedModules && publishedModules.length > 0) {
    const { data: allModuleProgress } = await admin
      .from("module_progress")
      .select("module_id, progress_percentage, status")
      .eq("user_id", userId)
      .eq("course_id", mod.course_id);

    const progressByMod = new Map(
      (allModuleProgress ?? []).map((p) => [p.module_id, Number(p.progress_percentage)])
    );

    const sumPct = publishedModules.reduce(
      (acc, m) => acc + (progressByMod.get(m.id) ?? 0),
      0
    );
    const coursePct = Math.round((sumPct / publishedModules.length) * 100) / 100;
    const allComplete = coursePct >= 100;

    await admin
      .from("course_enrollments")
      .update({
        progress_percentage: coursePct,
        status: allComplete ? "completed" : "active",
        completed_at: allComplete ? new Date().toISOString() : null,
      })
      .eq("course_id", mod.course_id)
      .eq("user_id", userId);
  }
}
