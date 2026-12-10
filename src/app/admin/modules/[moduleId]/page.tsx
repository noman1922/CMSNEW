import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  Assessment,
  Course,
  Module,
  ModuleResource,
  ModuleVideo,
} from "@/types/database";
import { PageHeader } from "@/components/ui/empty-state";
import { ModuleDetailManager } from "@/components/admin/module-detail-manager";

export default async function AdminModuleDetailPage({
  params,
}: {
  params: Promise<{ moduleId: string }>;
}) {
  const { moduleId } = await params;
  await requireAdmin();
  const admin = createAdminClient();

  const [
    { data: mod },
    { data: courses },
    { data: resources },
    { data: videos },
    { data: assessments },
  ] = await Promise.all([
    admin.from("modules").select("*, courses(title)").eq("id", moduleId).single(),
    admin.from("courses").select("id, title").order("title", { ascending: true }),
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
      .from("assessments")
      .select("*")
      .eq("module_id", moduleId)
      .order("created_at", { ascending: true }),
  ]);

  if (!mod) notFound();

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/admin/courses/${mod.course_id}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8FA2B0] hover:text-white mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          Back to {(mod.courses as any)?.title || "Course"}
        </Link>
        <PageHeader
          title={mod.title}
          description="Attach PDFs, presentations, reading notes, recorded lessons, and assessments to this module."
        />
      </div>

      <ModuleDetailManager
        module={mod as Module}
        courses={(courses ?? []) as Pick<Course, "id" | "title">[]}
        resources={(resources ?? []) as ModuleResource[]}
        videos={(videos ?? []) as ModuleVideo[]}
        assessments={(assessments ?? []) as Assessment[]}
      />
    </div>
  );
}
