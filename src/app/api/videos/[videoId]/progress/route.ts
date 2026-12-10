import { NextResponse } from "next/server";
import { getApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { videoProgressSchema } from "@/lib/validations";
import { recalculateModuleAndCourseProgress } from "@/lib/services/progress";

export async function POST(
  request: Request,
  context: { params: Promise<{ videoId: string }> }
) {
  const auth = await getApiAuth();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { videoId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = videoProgressSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid progress payload." },
      { status: 400 }
    );
  }

  const { module_id, last_position_seconds, watched_seconds, duration_seconds } =
    parsed.data;

  const admin = createAdminClient();

  const { data: existing } = await admin
    .from("video_progress")
    .select("*")
    .eq("user_id", auth.userId)
    .eq("video_id", videoId)
    .maybeSingle();

  const maxWatched = Math.max(
    Number(existing?.watched_seconds ?? 0),
    watched_seconds
  );
  const completionRatio =
    duration_seconds > 0 ? last_position_seconds / duration_seconds : 0;
  const isCompleted =
    Boolean(existing?.is_completed) ||
    Boolean(parsed.data.is_completed) ||
    completionRatio >= 0.9;

  const { data: saved, error } = await admin
    .from("video_progress")
    .upsert(
      {
        user_id: auth.userId,
        video_id: videoId,
        module_id,
        last_position_seconds,
        watched_seconds: maxWatched,
        duration_seconds,
        is_completed: isCompleted,
        completed_at: isCompleted
          ? existing?.completed_at ?? new Date().toISOString()
          : null,
      },
      { onConflict: "user_id,video_id" }
    )
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to save video progress." },
      { status: 500 }
    );
  }

  // Trigger module progress rollup when video becomes completed or started
  if (isCompleted !== Boolean(existing?.is_completed) || !existing) {
    await recalculateModuleAndCourseProgress(auth.userId, module_id);
  }

  return NextResponse.json({ progress: saved });
}
