import { NextResponse } from "next/server";
import { getApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const ALLOWED_BUCKETS = [
  "course-thumbnails",
  "module-resources",
  "module-videos",
  "avatars",
] as const;

type AllowedBucket = (typeof ALLOWED_BUCKETS)[number];

export async function POST(request: Request) {
  const auth = await getApiAuth();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  const bucket = formData.get("bucket") as AllowedBucket | null;
  const folder = (formData.get("folder") as string | null) || "uploads";

  if (!file || !bucket || !ALLOWED_BUCKETS.includes(bucket)) {
    return NextResponse.json(
      { error: "Valid file and target storage bucket are required." },
      { status: 400 }
    );
  }

  const isAdmin =
    auth.profile.role === "admin" || auth.profile.role === "super_admin";

  // Only admins may upload course/module assets; learners can only upload their own avatar
  if (bucket !== "avatars" && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const prefix = bucket === "avatars" ? auth.userId : folder.replace(/[^a-zA-Z0-9/_-]/g, "");
  const storagePath = `${prefix}/${Date.now()}-${safeName}`;

  const buffer = Buffer.from(await file.arrayBuffer());
  const admin = createAdminClient();

  const { error: uploadError } = await admin.storage
    .from(bucket)
    .upload(storagePath, buffer, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json(
      { error: uploadError.message || "File upload failed." },
      { status: 500 }
    );
  }

  let publicUrl: string | null = null;
  if (bucket === "course-thumbnails" || bucket === "avatars") {
    const { data } = admin.storage.from(bucket).getPublicUrl(storagePath);
    publicUrl = data.publicUrl;
  }

  return NextResponse.json({
    bucket,
    path: storagePath,
    publicUrl,
    size: file.size,
    mimeType: file.type,
    originalName: file.name,
  });
}
