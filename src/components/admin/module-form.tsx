"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { createModuleAction, updateModuleAction } from "@/lib/actions/modules";
import type { Course, Module, ModuleUnlockRule } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";

interface ModuleFormProps {
  courses: Pick<Course, "id" | "title">[];
  defaultCourseId?: string;
  module?: Module;
}

export function ModuleForm({
  courses,
  defaultCourseId,
  module,
}: ModuleFormProps) {
  const router = useRouter();
  const [courseId, setCourseId] = React.useState(
    module?.course_id || defaultCourseId || courses[0]?.id || ""
  );
  const [title, setTitle] = React.useState(module?.title ?? "");
  const [description, setDescription] = React.useState(
    module?.description ?? ""
  );
  const [objectivesText, setObjectivesText] = React.useState(
    (module?.learning_objectives ?? []).join("\n")
  );
  const [sortOrder, setSortOrder] = React.useState(module?.sort_order ?? 1);
  const [estimatedMinutes, setEstimatedMinutes] = React.useState(
    module?.estimated_minutes ?? 30
  );
  const [unlockRule, setUnlockRule] = React.useState<ModuleUnlockRule>(
    module?.unlock_rule ?? "always"
  );
  const [unlockDate, setUnlockDate] = React.useState(
    module?.unlock_date ? module.unlock_date.slice(0, 16) : ""
  );
  const [isPublished, setIsPublished] = React.useState(
    module?.is_published ?? true
  );
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    const learning_objectives = objectivesText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      course_id: courseId,
      title,
      description,
      learning_objectives,
      sort_order: Number(sortOrder),
      estimated_minutes: Number(estimatedMinutes),
      unlock_rule: unlockRule,
      unlock_date:
        unlockRule === "scheduled" && unlockDate
          ? new Date(unlockDate).toISOString()
          : null,
      is_published: isPublished,
    };

    const res = module
      ? await updateModuleAction(module.id, payload)
      : await createModuleAction(payload);

    setSubmitting(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(module ? "Module updated." : "Module created.");
    if (!module && res.data?.id) {
      router.push(`/admin/modules/${res.data.id}`);
    } else {
      router.refresh();
    }
  };

  return (
    <Card>
      <CardContent className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="courseId">Course *</Label>
              <Select
                id="courseId"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                required
              >
                <option value="">Select course...</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="title">Module Title *</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Module 1: Regulatory Foundations"
                required
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Summarize what learners will study in this module..."
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="objectives">
                Learning Objectives (one per line)
              </Label>
              <Textarea
                id="objectives"
                rows={3}
                value={objectivesText}
                onChange={(e) => setObjectivesText(e.target.value)}
                placeholder={"Understand core SOP guidelines\nIdentify compliance risks"}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sortOrder">Order Number</Label>
              <Input
                id="sortOrder"
                type="number"
                min={1}
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="estimatedMinutes">Estimated Duration (mins)</Label>
              <Input
                id="estimatedMinutes"
                type="number"
                min={1}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="unlockRule">Unlock Rule</Label>
              <Select
                id="unlockRule"
                value={unlockRule}
                onChange={(e) =>
                  setUnlockRule(e.target.value as ModuleUnlockRule)
                }
              >
                <option value="always">Always Available</option>
                <option value="previous_completed">
                  After Previous Module Completed
                </option>
                <option value="assessment_passed">
                  After Previous Module Assessment Passed
                </option>
                <option value="scheduled">Scheduled Unlock Date</option>
              </Select>
            </div>

            {unlockRule === "scheduled" && (
              <div className="space-y-1.5">
                <Label htmlFor="unlockDate">Unlock Date &amp; Time</Label>
                <Input
                  id="unlockDate"
                  type="datetime-local"
                  value={unlockDate}
                  onChange={(e) => setUnlockDate(e.target.value)}
                />
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="h-4 w-4 rounded border-[#254457] text-primary"
                />
                <span className="text-sm text-[#D4DEE5]">
                  Publish module (visible to enrolled learners)
                </span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {module ? "Save Module" : "Create Module"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
