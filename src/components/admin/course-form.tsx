"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Save, Upload } from "lucide-react";
import { courseSchema } from "@/lib/validations";
import { createCourseAction, updateCourseAction } from "@/lib/actions/courses";
import type { z } from "zod";
import type { Course } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";

type CourseFormInput = z.input<typeof courseSchema>;
type CourseFormOutput = z.output<typeof courseSchema>;

export function CourseForm({ course }: { course?: Course }) {
  const router = useRouter();
  const [uploading, setUploading] = React.useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CourseFormInput, unknown, CourseFormOutput>({
    resolver: zodResolver(courseSchema),
    defaultValues: {
      title: course?.title ?? "",
      description: course?.description ?? "",
      instructor_name: course?.instructor_name ?? "ACI Faculty",
      category: course?.category ?? "General",
      thumbnail_url: course?.thumbnail_url ?? "",
      status: course?.status ?? "draft",
      visibility: course?.visibility ?? "enrolled_only",
      sequential_modules: course?.sequential_modules ?? false,
      estimated_hours: Number(course?.estimated_hours ?? 0),
    },
  });

  const thumbnailUrl = watch("thumbnail_url");

  const handleThumbnailUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "course-thumbnails");
      fd.append("folder", "courses");

      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Thumbnail upload failed.");
        return;
      }
      setValue("thumbnail_url", data.publicUrl || "");
      toast.success("Thumbnail uploaded.");
    } catch {
      toast.error("Failed to upload thumbnail.");
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async (values: CourseFormOutput) => {
    const res = course
      ? await updateCourseAction(course.id, values)
      : await createCourseAction(values);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(
      course ? "Course updated successfully." : "Course created successfully."
    );

    if (!course && res.data?.id) {
      router.push(`/admin/courses/${res.data.id}`);
    } else {
      router.refresh();
    }
  };

  return (
    <Card>
      <CardContent className="p-6">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="title">Course Title *</Label>
              <Input
                id="title"
                placeholder="e.g., Pharmaceutical Compliance & Quality Standards"
                {...register("title")}
              />
              {errors.title && (
                <p className="text-xs text-red-300">{errors.title.message}</p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="description">Course Description *</Label>
              <Textarea
                id="description"
                rows={4}
                placeholder="Outline the scope, audience, and expected outcomes..."
                {...register("description")}
              />
              {errors.description && (
                <p className="text-xs text-red-300">
                  {errors.description.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="instructor_name">Instructor Name *</Label>
              <Input id="instructor_name" {...register("instructor_name")} />
              {errors.instructor_name && (
                <p className="text-xs text-red-300">
                  {errors.instructor_name.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="category">Category</Label>
              <Input
                id="category"
                placeholder="e.g., Operations, Leadership, Compliance"
                {...register("category")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="status">Status</Label>
              <Select id="status" {...register("status")}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="visibility">Enrollment Visibility</Label>
              <Select id="visibility" {...register("visibility")}>
                <option value="enrolled_only">Assigned / Enrolled Only</option>
                <option value="public">Public (Learners Can Self-Enroll)</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="estimated_hours">Estimated Hours</Label>
              <Input
                id="estimated_hours"
                type="number"
                step="0.5"
                min="0"
                {...register("estimated_hours")}
              />
            </div>

            <div className="space-y-1.5 flex items-end">
              <label className="flex items-center gap-2.5 rounded-md border border-[#254457] px-3 py-2 w-full cursor-pointer">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-[#254457] text-primary"
                  {...register("sequential_modules")}
                />
                <span className="text-sm text-[#D4DEE5]">
                  Enforce sequential module progression
                </span>
              </label>
            </div>
          </div>

          {/* Thumbnail Upload */}
          <div className="space-y-2 border-t border-[#254457] pt-4">
            <Label htmlFor="thumbnail_url">Course Thumbnail</Label>
            <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
              <Input
                id="thumbnail_url"
                placeholder="https://... or upload an image"
                {...register("thumbnail_url")}
              />
              <label className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md border border-[#254457] bg-[#0D2635] px-3 text-sm font-medium text-[#D4DEE5] hover:bg-[#133246] cursor-pointer">
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                Upload Image
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleThumbnailUpload}
                  className="hidden"
                  disabled={uploading}
                />
              </label>
            </div>
            {thumbnailUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={thumbnailUrl}
                alt="Course thumbnail preview"
                className="mt-2 h-28 w-48 rounded-md border border-[#254457] object-cover"
              />
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/admin/courses")}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {course ? "Save Course" : "Create Course"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
