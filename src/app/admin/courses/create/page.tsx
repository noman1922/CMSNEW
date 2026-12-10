import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui/empty-state";
import { CourseForm } from "@/components/admin/course-form";

export default async function AdminCreateCoursePage() {
  await requireAdmin();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/admin/courses"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8FA2B0] hover:text-white mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Courses
        </Link>
        <PageHeader
          title="Create New Course"
          description="Define course metadata, instructor, thumbnail, and progression settings."
        />
      </div>
      <CourseForm />
    </div>
  );
}
