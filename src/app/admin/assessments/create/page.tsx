import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Course, Module } from "@/types/database";
import { PageHeader } from "@/components/ui/empty-state";
import { AssessmentForm } from "@/components/admin/assessment-form";

export default async function AdminCreateAssessmentPage({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string; moduleId?: string }>;
}) {
  await requireAdmin();
  const { courseId, moduleId } = await searchParams;
  const admin = createAdminClient();

  const [{ data: courses }, { data: modules }] = await Promise.all([
    admin.from("courses").select("id, title").order("title", { ascending: true }),
    admin
      .from("modules")
      .select("id, course_id, title")
      .order("sort_order", { ascending: true }),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/admin/assessments"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8FA2B0] hover:text-white mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Assessments
        </Link>
        <PageHeader
          title="Create Assessment"
          description="Set examination rules, timing, attempts, and result publication settings."
        />
      </div>

      <AssessmentForm
        courses={(courses ?? []) as Pick<Course, "id" | "title">[]}
        modules={(modules ?? []) as Pick<Module, "id" | "course_id" | "title">[]}
        defaultCourseId={courseId}
        defaultModuleId={moduleId}
      />
    </div>
  );
}
