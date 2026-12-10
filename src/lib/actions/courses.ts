"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { courseSchema } from "@/lib/validations";
import { slugify } from "@/lib/utils";
import { createNotification, logActivity } from "@/lib/services/notifications";

export async function createCourseAction(input: unknown) {
  const { userId } = await requireAdmin();
  const parsed = courseSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid course data." };
  }

  const admin = createAdminClient();
  const baseSlug = slugify(parsed.data.title) || "course";
  const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 7)}`;

  const { data, error } = await admin
    .from("courses")
    .insert({
      ...parsed.data,
      slug,
      created_by: userId,
    })
    .select("*")
    .single();

  if (error) {
    return { error: error.message };
  }

  await logActivity({
    userId,
    action: "course_created",
    entityType: "course",
    entityId: data.id,
    details: { title: data.title },
  });

  revalidatePath("/admin/courses");
  revalidatePath("/student/courses");
  return { data };
}

export async function updateCourseAction(courseId: string, input: unknown) {
  const { userId } = await requireAdmin();
  const parsed = courseSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid course data." };
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("courses")
    .update(parsed.data)
    .eq("id", courseId)
    .select("*")
    .single();

  if (error) {
    return { error: error.message };
  }

  await logActivity({
    userId,
    action: "course_updated",
    entityType: "course",
    entityId: courseId,
    details: { title: data.title, status: data.status },
  });

  revalidatePath("/admin/courses");
  revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath("/student/courses");
  revalidatePath(`/student/courses/${courseId}`);
  return { data };
}

export async function deleteCourseAction(courseId: string) {
  const { userId } = await requireAdmin();
  const admin = createAdminClient();

  const { error } = await admin.from("courses").delete().eq("id", courseId);
  if (error) return { error: error.message };

  await logActivity({
    userId,
    action: "course_deleted",
    entityType: "course",
    entityId: courseId,
  });

  revalidatePath("/admin/courses");
  revalidatePath("/student/courses");
  return { success: true };
}

export async function archiveCourseAction(courseId: string) {
  const { userId } = await requireAdmin();
  const admin = createAdminClient();

  const { error } = await admin
    .from("courses")
    .update({ status: "archived" })
    .eq("id", courseId);

  if (error) return { error: error.message };

  await logActivity({
    userId,
    action: "course_archived",
    entityType: "course",
    entityId: courseId,
  });

  revalidatePath("/admin/courses");
  revalidatePath(`/admin/courses/${courseId}`);
  return { success: true };
}

export async function enrollUserInCourseAction(
  courseId: string,
  targetUserId: string
) {
  const { userId } = await requireAdmin();
  const admin = createAdminClient();

  const { data: course } = await admin
    .from("courses")
    .select("title")
    .eq("id", courseId)
    .single();

  if (!course) return { error: "Course not found." };

  const { error } = await admin.from("course_enrollments").upsert(
    {
      course_id: courseId,
      user_id: targetUserId,
      enrolled_by: userId,
      status: "active",
    },
    { onConflict: "course_id,user_id" }
  );

  if (error) return { error: error.message };

  await createNotification({
    userId: targetUserId,
    title: `Enrolled in ${course.title}`,
    message: `You have been enrolled in "${course.title}". Open your courses to begin learning.`,
    type: "enrollment",
    link: `/student/courses/${courseId}`,
    metadata: { courseId },
  });

  await logActivity({
    userId,
    action: "user_enrolled",
    entityType: "course_enrollment",
    entityId: courseId,
    details: { target_user_id: targetUserId, course_title: course.title },
  });

  revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath(`/admin/users/${targetUserId}`);
  revalidatePath("/student/courses");
  revalidatePath("/student/dashboard");
  return { success: true };
}

export async function unenrollUserFromCourseAction(
  courseId: string,
  targetUserId: string
) {
  await requireAdmin();
  const admin = createAdminClient();

  const { error } = await admin
    .from("course_enrollments")
    .delete()
    .eq("course_id", courseId)
    .eq("user_id", targetUserId);

  if (error) return { error: error.message };

  revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath(`/admin/users/${targetUserId}`);
  return { success: true };
}

export async function selfEnrollCourseAction(courseId: string) {
  const { userId } = await requireAuth();
  const admin = createAdminClient();

  const { data: course } = await admin
    .from("courses")
    .select("id, title, status, visibility")
    .eq("id", courseId)
    .single();

  if (!course || course.status !== "published" || course.visibility !== "public") {
    return { error: "This course is not open for self-enrollment." };
  }

  const { error } = await admin.from("course_enrollments").upsert(
    {
      course_id: courseId,
      user_id: userId,
      enrolled_by: userId,
      status: "active",
    },
    { onConflict: "course_id,user_id" }
  );

  if (error) return { error: error.message };

  await logActivity({
    userId,
    action: "self_enrolled",
    entityType: "course",
    entityId: courseId,
    details: { course_title: course.title },
  });

  revalidatePath("/student/courses");
  revalidatePath("/student/dashboard");
  revalidatePath(`/student/courses/${courseId}`);
  return { success: true };
}
