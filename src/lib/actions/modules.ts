"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { moduleSchema, resourceSchema, videoSchema } from "@/lib/validations";
import { createNotification, logActivity } from "@/lib/services/notifications";
import { recalculateModuleAndCourseProgress } from "@/lib/services/progress";

export async function createModuleAction(input: unknown) {
  const { userId } = await requireAdmin();
  const parsed = moduleSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid module data." };
  }

  const admin = createAdminClient();
  const payload = {
    ...parsed.data,
    unlock_date: parsed.data.unlock_date || null,
  };

  const { data, error } = await admin
    .from("modules")
    .insert(payload)
    .select("*")
    .single();

  if (error) return { error: error.message };

  // Notify enrolled students if module is immediately published
  if (data.is_published) {
    const { data: enrollments } = await admin
      .from("course_enrollments")
      .select("user_id")
      .eq("course_id", data.course_id)
      .eq("status", "active");

    for (const enr of enrollments ?? []) {
      await createNotification({
        userId: enr.user_id,
        title: `New Module Available: ${data.title}`,
        message: `A new learning module "${data.title}" has been published in your course.`,
        type: "module",
        link: `/student/modules/${data.id}`,
      });
    }
  }

  await logActivity({
    userId,
    action: "module_created",
    entityType: "module",
    entityId: data.id,
    details: { title: data.title, course_id: data.course_id },
  });

  revalidatePath("/admin/modules");
  revalidatePath(`/admin/courses/${data.course_id}`);
  return { data };
}

export async function updateModuleAction(moduleId: string, input: unknown) {
  const { userId } = await requireAdmin();
  const parsed = moduleSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid module data." };
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("modules")
    .update({
      ...parsed.data,
      unlock_date: parsed.data.unlock_date || null,
    })
    .eq("id", moduleId)
    .select("*")
    .single();

  if (error) return { error: error.message };

  await logActivity({
    userId,
    action: "module_updated",
    entityType: "module",
    entityId: moduleId,
    details: { title: data.title },
  });

  revalidatePath("/admin/modules");
  revalidatePath(`/admin/modules/${moduleId}`);
  revalidatePath(`/admin/courses/${data.course_id}`);
  revalidatePath(`/student/modules/${moduleId}`);
  return { data };
}

export async function deleteModuleAction(moduleId: string, courseId?: string) {
  await requireAdmin();
  const admin = createAdminClient();

  const { error } = await admin.from("modules").delete().eq("id", moduleId);
  if (error) return { error: error.message };

  revalidatePath("/admin/modules");
  if (courseId) revalidatePath(`/admin/courses/${courseId}`);
  return { success: true };
}

export async function reorderModulesAction(
  courseId: string,
  orderedModuleIds: string[]
): Promise<{ success?: boolean; error?: string }> {
  await requireAdmin();
  const admin = createAdminClient();

  for (let i = 0; i < orderedModuleIds.length; i++) {
    const { error } = await admin
      .from("modules")
      .update({ sort_order: i + 1 })
      .eq("id", orderedModuleIds[i])
      .eq("course_id", courseId);
    if (error) return { error: error.message };
  }

  revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath("/admin/modules");
  revalidatePath(`/student/courses/${courseId}`);
  return { success: true };
}

export async function addModuleResourceAction(input: unknown) {
  await requireAdmin();
  const parsed = resourceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || "Invalid resource data.",
    };
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("module_resources")
    .insert(parsed.data)
    .select("*")
    .single();

  if (error) return { error: error.message };

  revalidatePath(`/admin/modules/${parsed.data.module_id}`);
  revalidatePath(`/student/modules/${parsed.data.module_id}`);
  return { data };
}

export async function deleteModuleResourceAction(
  resourceId: string,
  moduleId: string
) {
  await requireAdmin();
  const admin = createAdminClient();
  const { error } = await admin
    .from("module_resources")
    .delete()
    .eq("id", resourceId);

  if (error) return { error: error.message };

  revalidatePath(`/admin/modules/${moduleId}`);
  revalidatePath(`/student/modules/${moduleId}`);
  return { success: true };
}

export async function addModuleVideoAction(input: unknown) {
  await requireAdmin();
  const parsed = videoSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid video data." };
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("module_videos")
    .insert(parsed.data)
    .select("*")
    .single();

  if (error) return { error: error.message };

  revalidatePath(`/admin/modules/${parsed.data.module_id}`);
  revalidatePath(`/student/modules/${parsed.data.module_id}`);
  return { data };
}

export async function deleteModuleVideoAction(
  videoId: string,
  moduleId: string
) {
  await requireAdmin();
  const admin = createAdminClient();
  const { error } = await admin
    .from("module_videos")
    .delete()
    .eq("id", videoId);

  if (error) return { error: error.message };

  revalidatePath(`/admin/modules/${moduleId}`);
  revalidatePath(`/student/modules/${moduleId}`);
  return { success: true };
}

export async function markResourceViewedAction(
  moduleId: string,
  resourceId: string
) {
  const { userId } = await requireAuth();
  const admin = createAdminClient();

  const { data: mod } = await admin
    .from("modules")
    .select("course_id")
    .eq("id", moduleId)
    .single();

  if (!mod) return { error: "Module not found." };

  const { data: progress } = await admin
    .from("module_progress")
    .select("materials_viewed")
    .eq("user_id", userId)
    .eq("module_id", moduleId)
    .maybeSingle();

  const viewed = new Set<string>(progress?.materials_viewed ?? []);
  viewed.add(resourceId);

  await admin.from("module_progress").upsert(
    {
      user_id: userId,
      course_id: mod.course_id,
      module_id: moduleId,
      materials_viewed: Array.from(viewed),
      status: "in_progress",
      started_at: new Date().toISOString(),
    },
    { onConflict: "user_id,module_id" }
  );

  await recalculateModuleAndCourseProgress(userId, moduleId);
  revalidatePath(`/student/modules/${moduleId}`);
  revalidatePath(`/student/courses/${mod.course_id}`);
  revalidatePath("/student/dashboard");
  return { success: true };
}

export async function markModuleCompletedAction(moduleId: string) {
  const { userId } = await requireAuth();
  const admin = createAdminClient();

  const { data: mod } = await admin
    .from("modules")
    .select("course_id")
    .eq("id", moduleId)
    .single();

  if (!mod) return { error: "Module not found." };

  // Ensure any published assessments in this module have been submitted first
  const { data: publishedAssessments } = await admin
    .from("assessments")
    .select("id")
    .eq("module_id", moduleId)
    .eq("is_published", true);

  if (publishedAssessments && publishedAssessments.length > 0) {
    const assessmentIds = publishedAssessments.map((a) => a.id);
    const { data: submitted } = await admin
      .from("assessment_attempts")
      .select("assessment_id")
      .eq("user_id", userId)
      .in("assessment_id", assessmentIds)
      .in("status", ["submitted", "timed_out", "evaluated"]);

    const submittedSet = new Set((submitted ?? []).map((s) => s.assessment_id));
    if (submittedSet.size < assessmentIds.length) {
      return {
        error: "Complete all module assessments before marking this module complete.",
      };
    }
  }

  // Mark all module resources as viewed so progress stays consistent at 100%
  const [{ data: resources }, { data: videos }] = await Promise.all([
    admin.from("module_resources").select("id").eq("module_id", moduleId),
    admin.from("module_videos").select("id").eq("module_id", moduleId),
  ]);

  await admin.from("module_progress").upsert(
    {
      user_id: userId,
      course_id: mod.course_id,
      module_id: moduleId,
      materials_viewed: (resources ?? []).map((r) => r.id),
      videos_completed: (videos ?? []).map((v) => v.id),
      assessment_completed: true,
      status: "completed",
      progress_percentage: 100,
      started_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
    },
    { onConflict: "user_id,module_id" }
  );

  // Roll up course enrollment completion cleanly
  const { data: publishedModules } = await admin
    .from("modules")
    .select("id")
    .eq("course_id", mod.course_id)
    .eq("is_published", true);

  if (publishedModules && publishedModules.length > 0) {
    const { data: allModuleProgress } = await admin
      .from("module_progress")
      .select("module_id, progress_percentage")
      .eq("user_id", userId)
      .eq("course_id", mod.course_id);

    const progressByMod = new Map(
      (allModuleProgress ?? []).map((p) => [
        p.module_id,
        Number(p.progress_percentage),
      ])
    );

    const sumPct = publishedModules.reduce(
      (acc, m) => acc + (progressByMod.get(m.id) ?? 0),
      0
    );
    const coursePct =
      Math.round((sumPct / publishedModules.length) * 100) / 100;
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

  revalidatePath(`/student/modules/${moduleId}`);
  revalidatePath(`/student/courses/${mod.course_id}`);
  revalidatePath("/student/dashboard");
  return { success: true };
}
