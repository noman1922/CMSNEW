"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ClipboardList,
  FileText,
  Loader2,
  PlayCircle,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import {
  addModuleResourceAction,
  addModuleVideoAction,
  deleteModuleAction,
  deleteModuleResourceAction,
  deleteModuleVideoAction,
} from "@/lib/actions/modules";
import { formatDuration, formatFileSize } from "@/lib/utils";
import type {
  Assessment,
  Course,
  Module,
  ModuleResource,
  ModuleVideo,
  ResourceType,
  VideoProvider,
} from "@/types/database";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { ModuleForm } from "@/components/admin/module-form";
import { toast } from "sonner";

interface ModuleDetailManagerProps {
  module: Module;
  courses: Pick<Course, "id" | "title">[];
  resources: ModuleResource[];
  videos: ModuleVideo[];
  assessments: Assessment[];
}

export function ModuleDetailManager({
  module,
  courses,
  resources,
  videos,
  assessments,
}: ModuleDetailManagerProps) {
  const router = useRouter();

  // Resource form state
  const [resTitle, setResTitle] = React.useState("");
  const [resDesc, setResDesc] = React.useState("");
  const [resType, setResType] = React.useState<ResourceType>("pdf");
  const [resUrl, setResUrl] = React.useState("");
  const [resPath, setResPath] = React.useState("");
  const [resSize, setResSize] = React.useState<number | null>(null);
  const [resMime, setResMime] = React.useState<string | null>(null);
  const [resMarkdown, setResMarkdown] = React.useState("");
  const [uploadingRes, setUploadingRes] = React.useState(false);
  const [savingRes, setSavingRes] = React.useState(false);

  // Video form state
  const [vidTitle, setVidTitle] = React.useState("");
  const [vidDesc, setVidDesc] = React.useState("");
  const [vidProvider, setVidProvider] =
    React.useState<VideoProvider>("external_url");
  const [vidUrl, setVidUrl] = React.useState("");
  const [vidPath, setVidPath] = React.useState("");
  const [vidAssetId, setVidAssetId] = React.useState("");
  const [vidDuration, setVidDuration] = React.useState(0);
  const [vidRequired, setVidRequired] = React.useState(true);
  const [uploadingVid, setUploadingVid] = React.useState(false);
  const [savingVid, setSavingVid] = React.useState(false);

  const handleUploadResourceFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingRes(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "module-resources");
      fd.append("folder", module.id);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "File upload failed.");
        return;
      }
      setResPath(data.path);
      setResSize(data.size);
      setResMime(data.mimeType);
      if (!resTitle) setResTitle(file.name.replace(/\.[^/.]+$/, ""));
      toast.success("Material uploaded to Supabase Storage.");
    } catch {
      toast.error("Upload failed.");
    } finally {
      setUploadingRes(false);
    }
  };

  const handleAddResource = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRes(true);
    const res = await addModuleResourceAction({
      module_id: module.id,
      title: resTitle,
      description: resDesc || null,
      resource_type: resType,
      file_path: resPath || null,
      file_url: resUrl || null,
      content_markdown: resType === "reading" ? resMarkdown : null,
      file_size_bytes: resSize,
      mime_type: resMime,
      sort_order: resources.length + 1,
    });
    setSavingRes(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setResTitle("");
    setResDesc("");
    setResUrl("");
    setResPath("");
    setResSize(null);
    setResMime(null);
    setResMarkdown("");
    toast.success("Learning resource added.");
    router.refresh();
  };

  const handleUploadVideoFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVid(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "module-videos");
      fd.append("folder", module.id);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Video upload failed.");
        return;
      }
      setVidPath(data.path);
      setVidProvider("supabase_storage");
      if (!vidTitle) setVidTitle(file.name.replace(/\.[^/.]+$/, ""));
      toast.success("Video uploaded to private storage.");
    } catch {
      toast.error("Video upload failed.");
    } finally {
      setUploadingVid(false);
    }
  };

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingVid(true);
    const res = await addModuleVideoAction({
      module_id: module.id,
      title: vidTitle,
      description: vidDesc || null,
      provider: vidProvider,
      video_url: vidProvider === "external_url" ? vidUrl : null,
      storage_path: vidProvider === "supabase_storage" ? vidPath : null,
      private_asset_id: vidProvider === "private_stream" ? vidAssetId : null,
      duration_seconds: Number(vidDuration || 0),
      is_required: vidRequired,
      sort_order: videos.length + 1,
    });
    setSavingVid(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setVidTitle("");
    setVidDesc("");
    setVidUrl("");
    setVidPath("");
    setVidAssetId("");
    setVidDuration(0);
    toast.success("Recorded video added.");
    router.refresh();
  };

  const handleDeleteModule = async () => {
    if (!window.confirm("Delete this module and all its materials/videos?")) {
      return;
    }
    const res = await deleteModuleAction(module.id, module.course_id);
    if (res.error) toast.error(res.error);
    else {
      toast.success("Module deleted.");
      router.push(`/admin/courses/${module.course_id}`);
    }
  };

  return (
    <Tabs defaultValue="resources" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList>
          <TabsTrigger value="resources">
            Materials ({resources.length})
          </TabsTrigger>
          <TabsTrigger value="videos">Videos ({videos.length})</TabsTrigger>
          <TabsTrigger value="assessments">
            Assessments ({assessments.length})
          </TabsTrigger>
          <TabsTrigger value="settings">Module Settings</TabsTrigger>
        </TabsList>

        <Button variant="destructive" size="sm" onClick={handleDeleteModule}>
          <Trash2 className="h-3.5 w-3.5" />
          Delete Module
        </Button>
      </div>

      {/* Learning Materials Tab */}
      <TabsContent value="resources" className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>Add Learning Material</CardTitle>
            <CardDescription>
              Upload PDFs, slides, documents to Supabase Storage, add an
              external reference URL, or write reading notes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddResource} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="resTitle">Material Title *</Label>
                  <Input
                    id="resTitle"
                    value={resTitle}
                    onChange={(e) => setResTitle(e.target.value)}
                    placeholder="e.g., Standard Operating Procedures Handbook"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="resType">Resource Type</Label>
                  <Select
                    id="resType"
                    value={resType}
                    onChange={(e) => setResType(e.target.value as ResourceType)}
                  >
                    <option value="pdf">PDF Document</option>
                    <option value="presentation">Presentation (PPT/Slides)</option>
                    <option value="document">Word / Document</option>
                    <option value="reading">Reading Notes (Inline Text)</option>
                    <option value="link">External Link</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="resDesc">Short Description</Label>
                <Input
                  id="resDesc"
                  value={resDesc}
                  onChange={(e) => setResDesc(e.target.value)}
                  placeholder="Optional summary of this resource"
                />
              </div>

              {resType === "reading" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="resMarkdown">Reading Content *</Label>
                  <Textarea
                    id="resMarkdown"
                    rows={5}
                    value={resMarkdown}
                    onChange={(e) => setResMarkdown(e.target.value)}
                    placeholder="Enter structured study notes..."
                    required
                  />
                </div>
              ) : resType === "link" ? (
                <div className="space-y-1.5">
                  <Label htmlFor="resUrl">Resource URL *</Label>
                  <Input
                    id="resUrl"
                    type="url"
                    value={resUrl}
                    onChange={(e) => setResUrl(e.target.value)}
                    placeholder="https://..."
                    required
                  />
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Upload File to Supabase Storage</Label>
                    <label className="flex h-9 items-center justify-center gap-2 rounded-md border border-dashed border-[#254457] bg-[#091A24] px-3 text-xs font-medium text-[#D4DEE5] hover:bg-[#133246] cursor-pointer">
                      {uploadingRes ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      {resPath ? `Uploaded: ${resPath.split("/").pop()}` : "Choose File"}
                      <input
                        type="file"
                        onChange={handleUploadResourceFile}
                        className="hidden"
                        disabled={uploadingRes}
                      />
                    </label>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="resUrlAlt">Or External File URL</Label>
                    <Input
                      id="resUrlAlt"
                      type="url"
                      value={resUrl}
                      onChange={(e) => setResUrl(e.target.value)}
                      placeholder="https://..."
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={savingRes}>
                  {savingRes ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  Add Material
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Attached Learning Materials</CardTitle>
          </CardHeader>
          <CardContent>
            {resources.length === 0 ? (
              <p className="text-sm text-[#8FA2B0]">
                No materials added to this module yet.
              </p>
            ) : (
              <div className="divide-y divide-[#1C3849]">
                {resources.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="h-4 w-4 text-[#7E94A3]" />
                      <div>
                        <p className="text-sm font-medium text-white">
                          {r.title}
                        </p>
                        <p className="text-xs text-[#8FA2B0]">
                          <span className="uppercase">{r.resource_type}</span>
                          {r.file_size_bytes
                            ? ` · ${formatFileSize(r.file_size_bytes)}`
                            : ""}
                          {r.file_path ? " · Private Storage" : ""}
                        </p>
                      </div>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={async () => {
                        await deleteModuleResourceAction(r.id, module.id);
                        toast.success("Material removed.");
                        router.refresh();
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-red-300" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Recorded Videos Tab */}
      <TabsContent value="videos" className="space-y-5">
        <Card>
          <CardHeader>
            <CardTitle>Add Recorded Video Lesson</CardTitle>
            <CardDescription>
              Upload directly to private storage, link a video URL, or reference
              an internal office private video server asset ID.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddVideo} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="vidTitle">Video Title *</Label>
                  <Input
                    id="vidTitle"
                    value={vidTitle}
                    onChange={(e) => setVidTitle(e.target.value)}
                    placeholder="e.g., Session 1: Introduction & Case Walkthrough"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="vidProvider">Hosting Provider</Label>
                  <Select
                    id="vidProvider"
                    value={vidProvider}
                    onChange={(e) =>
                      setVidProvider(e.target.value as VideoProvider)
                    }
                  >
                    <option value="external_url">External Video URL</option>
                    <option value="supabase_storage">
                      Supabase Private Storage Upload
                    </option>
                    <option value="private_stream">
                      Internal / Private Video Server
                    </option>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vidDesc">Description</Label>
                <Input
                  id="vidDesc"
                  value={vidDesc}
                  onChange={(e) => setVidDesc(e.target.value)}
                />
              </div>

              {vidProvider === "supabase_storage" && (
                <div className="space-y-1.5">
                  <Label>Upload Video File (MP4 / WebM)</Label>
                  <label className="flex h-10 items-center justify-center gap-2 rounded-md border border-dashed border-[#254457] bg-[#091A24] px-3 text-xs font-medium text-[#D4DEE5] hover:bg-[#133246] cursor-pointer">
                    {uploadingVid ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    {vidPath
                      ? `Uploaded: ${vidPath.split("/").pop()}`
                      : "Select Video File"}
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      onChange={handleUploadVideoFile}
                      className="hidden"
                      disabled={uploadingVid}
                    />
                  </label>
                </div>
              )}

              {vidProvider === "external_url" && (
                <div className="space-y-1.5">
                  <Label htmlFor="vidUrl">Direct MP4/WebM or Embed URL *</Label>
                  <Input
                    id="vidUrl"
                    type="url"
                    value={vidUrl}
                    onChange={(e) => setVidUrl(e.target.value)}
                    placeholder="https://.../lesson.mp4"
                    required
                  />
                </div>
              )}

              {vidProvider === "private_stream" && (
                <div className="space-y-1.5">
                  <Label htmlFor="vidAssetId">
                    Internal Video Server Asset ID *
                  </Label>
                  <Input
                    id="vidAssetId"
                    value={vidAssetId}
                    onChange={(e) => setVidAssetId(e.target.value)}
                    placeholder="e.g., training-2026-mod01-session1"
                    required
                  />
                  <p className="text-xs text-[#8FA2B0]">
                    Resolved via signed token against your private video server
                    URL configured in System Settings.
                  </p>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2 items-end">
                <div className="space-y-1.5">
                  <Label htmlFor="vidDuration">Duration (seconds)</Label>
                  <Input
                    id="vidDuration"
                    type="number"
                    min={0}
                    value={vidDuration}
                    onChange={(e) => setVidDuration(Number(e.target.value))}
                  />
                </div>
                <label className="flex items-center gap-2 pb-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vidRequired}
                    onChange={(e) => setVidRequired(e.target.checked)}
                    className="h-4 w-4 rounded border-[#254457] text-primary"
                  />
                  <span className="text-sm text-[#D4DEE5]">
                    Required for module completion
                  </span>
                </label>
              </div>

              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={savingVid}>
                  {savingVid ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  Add Video Lesson
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Module Video Lessons</CardTitle>
          </CardHeader>
          <CardContent>
            {videos.length === 0 ? (
              <p className="text-sm text-[#8FA2B0]">
                No recorded videos attached yet.
              </p>
            ) : (
              <div className="divide-y divide-[#1C3849]">
                {videos.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-3">
                      <PlayCircle className="h-4 w-4 text-[#7E94A3]" />
                      <div>
                        <p className="text-sm font-medium text-white">
                          {v.title}
                        </p>
                        <p className="text-xs text-[#8FA2B0]">
                          Provider: {v.provider.replace("_", " ")} · Duration:{" "}
                          {formatDuration(v.duration_seconds)}
                          {v.is_required ? " · Required" : " · Optional"}
                        </p>
                      </div>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={async () => {
                        await deleteModuleVideoAction(v.id, module.id);
                        toast.success("Video removed.");
                        router.refresh();
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-red-300" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Linked Assessments Tab */}
      <TabsContent value="assessments">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Module Assessments</CardTitle>
              <CardDescription>
                MCQ, multiple-select, and written assessments linked to this
                module.
              </CardDescription>
            </div>
            <Button size="sm" asChild>
              <Link
                href={`/admin/assessments/create?courseId=${module.course_id}&moduleId=${module.id}`}
              >
                <Plus className="h-4 w-4" />
                Attach New Assessment
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {assessments.length === 0 ? (
              <p className="text-sm text-[#8FA2B0]">
                No assessments attached to this module yet.
              </p>
            ) : (
              <div className="divide-y divide-[#1C3849]">
                {assessments.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-3">
                      <ClipboardList className="h-4 w-4 text-[#7E94A3]" />
                      <div>
                        <p className="text-sm font-medium text-white">
                          {a.title}
                        </p>
                        <p className="text-xs text-[#8FA2B0]">
                          {a.duration_minutes} mins · {a.total_marks} marks
                          (Pass: {a.pass_marks})
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={a.is_published ? "success" : "warning"}>
                        {a.is_published ? "Published" : "Draft"}
                      </Badge>
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/admin/assessments/${a.id}`}>Manage</Link>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Module Settings Tab */}
      <TabsContent value="settings">
        <ModuleForm courses={courses} module={module} />
      </TabsContent>
    </Tabs>
  );
}
