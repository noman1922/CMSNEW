import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Course } from "@/types/database";
import { PageHeader } from "@/components/ui/empty-state";
import { ModuleForm } from "@/components/admin/module-form";

export default async function AdminCreateModulePage({
  searchParams,
}: {
  searchParams: Promise<{ courseId?: string }>;
}) {
  await requireAdmin();
  const { courseId } = await searchParams;
  const admin = createAdminClient();

  const { data: courses } = await admin
    .from("courses")
    .select("id, title")
    .order("title", { ascending: true });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href={courseId ? `/admin/courses/${courseId}` : "/admin/modules"}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8FA2B0] hover:text-white mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Link>
        <PageHeader
          title="Create Learning Module"
          description="Set module title, learning objectives, and unlock rules."
        />
      </div>
      <ModuleForm
        courses={(courses ?? []) as Pick<Course, "id" | "title">[]}
        defaultCourseId={courseId}
      />
    </div>
  );
}
