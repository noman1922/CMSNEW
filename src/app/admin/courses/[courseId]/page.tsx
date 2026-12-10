import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Course, Module, Profile } from "@/types/database";
import { PageHeader } from "@/components/ui/empty-state";
import { CourseDetailManager } from "@/components/admin/course-detail-manager";

export default async function AdminCourseDetailPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  await requireAdmin();
  const admin = createAdminClient();

  const [
    { data: course },
    { data: modules },
    { data: enrollments },
    { data: users },
  ] = await Promise.all([
    admin.from("courses").select("*").eq("id", courseId).single(),
    admin
      .from("modules")
      .select("*")
      .eq("course_id", courseId)
      .order("sort_order", { ascending: true }),
    admin
      .from("course_enrollments")
      .select("*, profiles!course_enrollments_user_id_fkey(full_name, email)")
      .eq("course_id", courseId)
      .order("enrolled_at", { ascending: false }),
    admin
      .from("profiles")
      .select("id, full_name, email")
      .eq("is_active", true)
      .order("full_name", { ascending: true }),
  ]);

  if (!course) notFound();

  const mappedEnrollments = (enrollments ?? []).map((e) => ({
    id: e.id,
    user_id: e.user_id,
    status: e.status,
    progress_percentage: Number(e.progress_percentage || 0),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    full_name: (e.profiles as any)?.full_name || "",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    email: (e.profiles as any)?.email || "",
  }));

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/courses"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8FA2B0] hover:text-white mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Courses
        </Link>
        <PageHeader
          title={course.title}
          description={`Instructor: ${course.instructor_name} · Status: ${course.status}`}
        />
      </div>

      <CourseDetailManager
        course={course as Course}
        modules={(modules ?? []) as Module[]}
        enrollments={mappedEnrollments}
        availableUsers={(users ?? []) as Pick<Profile, "id" | "full_name" | "email">[]}
      />
    </div>
  );
}
