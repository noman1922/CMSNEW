import { NextResponse } from "next/server";
import { getApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { recalculateModuleAndCourseProgress } from "@/lib/services/progress";

export async function GET(
  _request: Request,
  context: { params: Promise<{ resourceId: string }> }
) {
  const auth = await getApiAuth();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { resourceId } = await context.params;
  const admin = createAdminClient();

  const { data: resource } = await admin
    .from("module_resources")
    .select("*, modules!inner(id, course_id, is_published)")
    .eq("id", resourceId)
    .single();

  if (!resource) {
    return NextResponse.json({ error: "Resource not found." }, { status: 404 });
  }

  const isAdmin =
    auth.profile.role === "admin" || auth.profile.role === "super_admin";

  if (!isAdmin) {
    const { data: enrollment } = await admin
      .from("course_enrollments")
      .select("id")
      .eq("course_id", resource.modules.course_id)
      .eq("user_id", auth.userId)
      .neq("status", "dropped")
      .maybeSingle();

    if (!enrollment || !resource.modules.is_published) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  // Mark material viewed in module_progress
  const { data: progress } = await admin
    .from("module_progress")
    .select("materials_viewed")
    .eq("user_id", auth.userId)
    .eq("module_id", resource.module_id)
    .maybeSingle();

  const viewed = new Set<string>(progress?.materials_viewed ?? []);
  if (!viewed.has(resource.id)) {
    viewed.add(resource.id);
    await admin.from("module_progress").upsert(
      {
        user_id: auth.userId,
        course_id: resource.modules.course_id,
        module_id: resource.module_id,
        materials_viewed: Array.from(viewed),
        status: "in_progress",
        started_at: new Date().toISOString(),
      },
      { onConflict: "user_id,module_id" }
    );
    await recalculateModuleAndCourseProgress(auth.userId, resource.module_id);
  }

  if (resource.file_path) {
    const { data: signed, error } = await admin.storage
      .from("module-resources")
      .createSignedUrl(resource.file_path, 3600);

    if (error || !signed?.signedUrl) {
      return NextResponse.json(
        { error: "Unable to create download link." },
        { status: 500 }
      );
    }

    return NextResponse.json({ url: signed.signedUrl });
  }

  return NextResponse.json({ url: resource.file_url });
}
