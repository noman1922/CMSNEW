"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import {
  createAssessmentAction,
  updateAssessmentAction,
} from "@/lib/actions/assessments";
import type {
  Assessment,
  AssessmentType,
  Course,
  Module,
  ResultVisibility,
} from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";

interface AssessmentFormProps {
  courses: Pick<Course, "id" | "title">[];
  modules: Pick<Module, "id" | "course_id" | "title">[];
  defaultCourseId?: string;
  defaultModuleId?: string;
  assessment?: Assessment;
}

export function AssessmentForm({
  courses,
  modules,
  defaultCourseId,
  defaultModuleId,
  assessment,
}: AssessmentFormProps) {
  const router = useRouter();

  const [courseId, setCourseId] = React.useState(
    assessment?.course_id || defaultCourseId || courses[0]?.id || ""
  );
  const [moduleId, setModuleId] = React.useState(
    assessment?.module_id || defaultModuleId || ""
  );
  const [title, setTitle] = React.useState(assessment?.title ?? "");
  const [description, setDescription] = React.useState(
    assessment?.description ?? ""
  );
  const [instructions, setInstructions] = React.useState(
    assessment?.instructions ??
      "Read each question carefully. Answers are saved automatically. Submit before the timer expires."
  );
  const [assessmentType, setAssessmentType] = React.useState<AssessmentType>(
    assessment?.assessment_type ?? "mixed"
  );
  const [passMarks, setPassMarks] = React.useState(
    Number(assessment?.pass_marks ?? 0)
  );
  const [durationMinutes, setDurationMinutes] = React.useState(
    assessment?.duration_minutes ?? 30
  );
  const [maxAttempts, setMaxAttempts] = React.useState(
    assessment?.max_attempts ?? 1
  );
  const [startDate, setStartDate] = React.useState(
    assessment?.start_date ? assessment.start_date.slice(0, 16) : ""
  );
  const [endDate, setEndDate] = React.useState(
    assessment?.end_date ? assessment.end_date.slice(0, 16) : ""
  );
  const [randomizeQuestions, setRandomizeQuestions] = React.useState(
    assessment?.randomize_questions ?? false
  );
  const [randomizeOptions, setRandomizeOptions] = React.useState(
    assessment?.randomize_options ?? false
  );
  const [negativeMarking, setNegativeMarking] = React.useState(
    assessment?.negative_marking_enabled ?? false
  );
  const [isPublished, setIsPublished] = React.useState(
    assessment?.is_published ?? false
  );
  const [resultVisibility, setResultVisibility] =
    React.useState<ResultVisibility>(
      assessment?.result_visibility ?? "immediate"
    );
  const [saving, setSaving] = React.useState(false);

  const courseModules = modules.filter((m) => m.course_id === courseId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const payload = {
      course_id: courseId,
      module_id: moduleId || null,
      title,
      description,
      instructions,
      assessment_type: assessmentType,
      pass_marks: Number(passMarks),
      duration_minutes: Number(durationMinutes),
      max_attempts: Number(maxAttempts),
      start_date: startDate ? new Date(startDate).toISOString() : null,
      end_date: endDate ? new Date(endDate).toISOString() : null,
      randomize_questions: randomizeQuestions,
      randomize_options: randomizeOptions,
      negative_marking_enabled: negativeMarking,
      is_published: isPublished,
      result_visibility: resultVisibility,
    };

    const res = assessment
      ? await updateAssessmentAction(assessment.id, payload)
      : await createAssessmentAction(payload);

    setSaving(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(
      assessment ? "Assessment settings saved." : "Assessment created."
    );
    if (!assessment && res.data?.id) {
      router.push(`/admin/assessments/${res.data.id}`);
    } else {
      router.refresh();
    }
  };

  return (
    <Card>
      <CardContent className="p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="courseId">Course *</Label>
              <Select
                id="courseId"
                value={courseId}
                onChange={(e) => {
                  setCourseId(e.target.value);
                  setModuleId("");
                }}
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

            <div className="space-y-1.5">
              <Label htmlFor="moduleId">Module (Optional)</Label>
              <Select
                id="moduleId"
                value={moduleId}
                onChange={(e) => setModuleId(e.target.value)}
              >
                <option value="">Course-level assessment</option>
                {courseModules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="title">Assessment Title *</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Module 1 Competency Exam"
                required
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="instructions">Exam Instructions</Label>
              <Textarea
                id="instructions"
                rows={3}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="assessmentType">Assessment Type</Label>
              <Select
                id="assessmentType"
                value={assessmentType}
                onChange={(e) =>
                  setAssessmentType(e.target.value as AssessmentType)
                }
              >
                <option value="mcq">Objective (MCQ / Multi-Select)</option>
                <option value="written">Written / Subjective</option>
                <option value="mixed">Mixed (Objective + Written)</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="resultVisibility">Result Visibility Policy</Label>
              <Select
                id="resultVisibility"
                value={resultVisibility}
                onChange={(e) =>
                  setResultVisibility(e.target.value as ResultVisibility)
                }
              >
                <option value="immediate">
                  Immediate (Objective score shown immediately; written after
                  review)
                </option>
                <option value="after_review">
                  After All Written Reviews Complete
                </option>
                <option value="manual_publish">
                  Manual Publish by Administrator
                </option>
                <option value="hidden">Hidden from Learners</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="passMarks">Pass Marks</Label>
              <Input
                id="passMarks"
                type="number"
                step="0.5"
                min={0}
                value={passMarks}
                onChange={(e) => setPassMarks(Number(e.target.value))}
              />
              <p className="text-[11px] text-[#8FA2B0]">
                Total marks are calculated automatically from added questions.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="duration">Duration (mins)</Label>
                <Input
                  id="duration"
                  type="number"
                  min={1}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="maxAttempts">Max Attempts</Label>
                <Input
                  id="maxAttempts"
                  type="number"
                  min={1}
                  value={maxAttempts}
                  onChange={(e) => setMaxAttempts(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="startDate">Available From (Optional)</Label>
              <Input
                id="startDate"
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="endDate">Available Until (Optional)</Label>
              <Input
                id="endDate"
                type="datetime-local"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 border-t border-[#254457] pt-4">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={randomizeQuestions}
                onChange={(e) => setRandomizeQuestions(e.target.checked)}
                className="h-4 w-4 rounded border-[#254457] text-primary"
              />
              <span className="text-sm text-[#D4DEE5]">
                Randomize question order per attempt
              </span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={randomizeOptions}
                onChange={(e) => setRandomizeOptions(e.target.checked)}
                className="h-4 w-4 rounded border-[#254457] text-primary"
              />
              <span className="text-sm text-[#D4DEE5]">
                Randomize MCQ answer options
              </span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={negativeMarking}
                onChange={(e) => setNegativeMarking(e.target.checked)}
                className="h-4 w-4 rounded border-[#254457] text-primary"
              />
              <span className="text-sm text-[#D4DEE5]">
                Enable negative marking for wrong objective answers
              </span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 rounded border-[#254457] text-primary"
              />
              <span className="text-sm font-medium text-white">
                Publish assessment to enrolled learners
              </span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/admin/assessments")}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {assessment ? "Save Settings" : "Create Assessment"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
