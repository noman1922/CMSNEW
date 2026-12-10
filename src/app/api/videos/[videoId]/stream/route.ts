import crypto from "crypto";
import { NextResponse } from "next/server";
import { getApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Resolves a playable URL for a module video after verifying authentication
 * and course enrollment. Designed to seamlessly support:
 * 1. supabase_storage (short-lived signed URLs for private bucket)
 * 2. private_stream (HMAC-signed URL for an internal office video server)
 * 3. external_url (direct MP4/WebM or embeddable URL)
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ videoId: string }> }
) {
  const auth = await getApiAuth();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { videoId } = await context.params;
  const admin = createAdminClient();

  const { data: video } = await admin
    .from("module_videos")
    .select("*, modules!inner(id, course_id, is_published)")
    .eq("id", videoId)
    .single();

  if (!video) {
    return NextResponse.json({ error: "Video not found." }, { status: 404 });
  }

  const isAdmin =
    auth.profile.role === "admin" || auth.profile.role === "super_admin";

  if (!isAdmin) {
    const { data: enrollment } = await admin
      .from("course_enrollments")
      .select("id")
      .eq("course_id", video.modules.course_id)
      .eq("user_id", auth.userId)
      .neq("status", "dropped")
      .maybeSingle();

    if (!enrollment || !video.modules.is_published) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  // Provider 1: Supabase Private Storage Bucket
  if (video.provider === "supabase_storage" && video.storage_path) {
    const { data: signed, error } = await admin.storage
      .from("module-videos")
      .createSignedUrl(video.storage_path, 3600);

    if (error || !signed?.signedUrl) {
      return NextResponse.json(
        { error: "Unable to generate video playback URL." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      provider: "supabase_storage",
      streamUrl: signed.signedUrl,
      expiresInSeconds: 3600,
    });
  }

  // Provider 2: Private / Internal Office Video Server
  if (video.provider === "private_stream") {
    const { data: setting } = await admin
      .from("system_settings")
      .select("value")
      .eq("key", "video_hosting")
      .maybeSingle();

    const baseUrl =
      (setting?.value as { privateServerBaseUrl?: string } | null)
        ?.privateServerBaseUrl ||
      process.env.PRIVATE_VIDEO_SERVER_URL ||
      "";
    const secret = process.env.PRIVATE_VIDEO_SIGNING_SECRET || "";
    const ttl =
      (setting?.value as { signedUrlTtlSeconds?: number } | null)
        ?.signedUrlTtlSeconds || 3600;

    if (!baseUrl || !video.private_asset_id) {
      return NextResponse.json(
        {
          error:
            "Private video server is not configured. Set the internal server base URL in System Settings.",
        },
        { status: 503 }
      );
    }

    const exp = Math.floor(Date.now() / 1000) + ttl;
    const payload = `${video.private_asset_id}:${auth.userId}:${exp}`;
    const sig = secret
      ? crypto.createHmac("sha256", secret).update(payload).digest("hex")
      : "";

    const cleanBase = baseUrl.replace(/\/+$/, "");
    const streamUrl = `${cleanBase}/streams/${encodeURIComponent(
      video.private_asset_id
    )}?uid=${encodeURIComponent(auth.userId)}&exp=${exp}${
      sig ? `&sig=${sig}` : ""
    }`;

    return NextResponse.json({
      provider: "private_stream",
      streamUrl,
      expiresInSeconds: ttl,
    });
  }

  // Provider 3: External URL
  if (!video.video_url) {
    return NextResponse.json(
      { error: "No video source URL configured." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    provider: "external_url",
    streamUrl: video.video_url,
    expiresInSeconds: null,
  });
}
