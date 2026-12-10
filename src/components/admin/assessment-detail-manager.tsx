"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Edit,
  Eye,
  Loader2,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import {
  deleteAssessmentAction,
  deleteQuestionAction,
  publishAssessmentResultsAction,
  saveQuestionAction,
} from "@/lib/actions/assessments";
import { formatDateTime } from "@/lib/utils";
import type {
  Assessment,
  Course,
  Module,
  Question,
  QuestionOption,
  QuestionType,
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
import { AssessmentForm } from "@/components/admin/assessment-form";
import { toast } from "sonner";

interface QuestionWithOpts extends Question {
  options: QuestionOption[];
}

interface SubmissionSummary {
  attempt_id: string;
  student_name: string;
  student_email: string;
  objective_marks_obtained: number;
  objective_total_marks: number;
  final_marks_obtained: number;
  total_marks: number;
  pending_written_count: number;
  pass_status: string;
  is_published: boolean;
  created_at: string;
}

interface AssessmentDetailManagerProps {
  assessment: Assessment;
  courses: Pick<Course, "id" | "title">[];
  modules: Pick<Module, "id" | "course_id" | "title">[];
  questions: QuestionWithOpts[];
  submissions: SubmissionSummary[];
}

interface OptionDraft {
  option_text: string;
  is_correct: boolean;
}

const DEFAULT_OPTIONS: OptionDraft[] = [
  { option_text: "", is_correct: true },
  { option_text: "", is_correct: false },
  { option_text: "", is_correct: false },
  { option_text: "", is_correct: false },
];

export function AssessmentDetailManager({
  assessment,
  courses,
  modules,
  questions,
  submissions,
}: AssessmentDetailManagerProps) {
  const router = useRouter();

  // Question builder state
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [qType, setQType] = React.useState<QuestionType>("mcq");
  const [qText, setQText] = React.useState("");
  const [qExplanation, setQExplanation] = React.useState("");
  const [qMarks, setQMarks] = React.useState(1);
  const [qNegMarks, setQNegMarks] = React.useState(0);
  const [qMinWords, setQMinWords] = React.useState<string>("");
  const [qMaxWords, setQMaxWords] = React.useState<string>("");
  const [qExactAnswer, setQExactAnswer] = React.useState("");
  const [qAutoGradeShort, setQAutoGradeShort] = React.useState(false);
  const [qCaseSensitive, setQCaseSensitive] = React.useState(false);
  const [options, setOptions] = React.useState<OptionDraft[]>(DEFAULT_OPTIONS);
  const [savingQ, setSavingQ] = React.useState(false);
  const [publishing, setPublishing] = React.useState(false);

  const resetBuilder = () => {
    setEditingId(null);
    setQType("mcq");
    setQText("");
    setQExplanation("");
    setQMarks(1);
    setQNegMarks(0);
    setQMinWords("");
    setQMaxWords("");
    setQExactAnswer("");
    setQAutoGradeShort(false);
    setQCaseSensitive(false);
    setOptions([
      { option_text: "", is_correct: true },
      { option_text: "", is_correct: false },
      { option_text: "", is_correct: false },
      { option_text: "", is_correct: false },
    ]);
  };

  const loadForEdit = (q: QuestionWithOpts) => {
    setEditingId(q.id);
    setQType(q.question_type);
    setQText(q.question_text);
    setQExplanation(q.explanation ?? "");
    setQMarks(Number(q.marks));
    setQNegMarks(Number(q.negative_marks || 0));
    setQMinWords(q.min_words !== null ? String(q.min_words) : "");
    setQMaxWords(q.max_words !== null ? String(q.max_words) : "");
    setQExactAnswer(q.exact_match_answer ?? "");
    setQAutoGradeShort(q.auto_grade_short_answer);
    setQCaseSensitive(q.case_sensitive);
    setOptions(
      q.options.length > 0
        ? q.options.map((o) => ({
            option_text: o.option_text,
            is_correct: o.is_correct,
          }))
        : DEFAULT_OPTIONS
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingQ(true);

    const cleanedOptions =
      qType === "mcq" || qType === "multiple_select"
        ? options
            .filter((o) => o.option_text.trim().length > 0)
            .map((o, idx) => ({
              option_text: o.option_text.trim(),
              is_correct: o.is_correct,
              sort_order: idx + 1,
            }))
        : [];

    const res = await saveQuestionAction(
      {
        assessment_id: assessment.id,
        question_type: qType,
        question_text: qText,
        explanation: qExplanation || null,
        marks: Number(qMarks),
        negative_marks: Number(qNegMarks || 0),
        min_words: qMinWords ? Number(qMinWords) : null,
        max_words: qMaxWords ? Number(qMaxWords) : null,
        exact_match_answer: qExactAnswer || null,
        auto_grade_short_answer: qAutoGradeShort,
        case_sensitive: qCaseSensitive,
        sort_order: editingId
          ? questions.find((q) => q.id === editingId)?.sort_order ?? 1
          : questions.length + 1,
        options: cleanedOptions,
      },
      editingId ?? undefined
    );

    setSavingQ(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(editingId ? "Question updated." : "Question added.");
    resetBuilder();
    router.refresh();
  };

  const handlePublishResults = async (publish: boolean) => {
    setPublishing(true);
    const res = await publishAssessmentResultsAction(assessment.id, publish);
    setPublishing(false);
    if (res.error) toast.error(res.error);
    else {
      toast.success(
        publish
          ? "Results published to learners."
          : "Results unpublished from learner view."
      );
      router.refresh();
    }
  };

  const handleDeleteAssessment = async () => {
    if (
      !window.confirm(
        "Delete this assessment, all questions, and all learner submissions?"
      )
    ) {
      return;
    }
    const res = await deleteAssessmentAction(assessment.id);
    if (res.error) toast.error(res.error);
    else {
      toast.success("Assessment deleted.");
      router.push("/admin/assessments");
    }
  };

  return (
    <Tabs defaultValue="questions" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList>
          <TabsTrigger value="questions">
            Questions ({questions.length})
          </TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
          <TabsTrigger value="submissions">
            Submissions ({submissions.length})
          </TabsTrigger>
          <TabsTrigger value="settings">Configuration</TabsTrigger>
        </TabsList>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={publishing}
            onClick={() => void handlePublishResults(true)}
          >
            {publishing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Publish All Results
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={handleDeleteAssessment}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
        </div>
      </div>

      {/* Questions Builder Tab */}
      <TabsContent value="questions" className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>
              {editingId ? "Edit Question" : "Add Question"}
            </CardTitle>
            <CardDescription>
              Configure question type, marks, answer key, or written word limits.
              Total marks ({assessment.total_marks}) sync automatically.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveQuestion} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="qType">Question Type</Label>
                  <Select
                    id="qType"
                    value={qType}
                    onChange={(e) => setQType(e.target.value as QuestionType)}
                  >
                    <option value="mcq">Multiple Choice (Single Correct)</option>
                    <option value="multiple_select">
                      Multiple Select (Multiple Correct)
                    </option>
                    <option value="written">
                      Written / Essay (Manual Review)
                    </option>
                    <option value="short_answer">Short Answer</option>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="qMarks">Marks *</Label>
                  <Input
                    id="qMarks"
                    type="number"
                    step="0.5"
                    min={0.5}
                    value={qMarks}
                    onChange={(e) => setQMarks(Number(e.target.value))}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="qNegMarks">Negative Marks (if wrong)</Label>
                  <Input
                    id="qNegMarks"
                    type="number"
                    step="0.25"
                    min={0}
                    value={qNegMarks}
                    onChange={(e) => setQNegMarks(Number(e.target.value))}
                    disabled={qType === "written"}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="qText">Question Prompt *</Label>
                <Textarea
                  id="qText"
                  rows={3}
                  value={qText}
                  onChange={(e) => setQText(e.target.value)}
                  placeholder="Enter the exact question text..."
                  required
                />
              </div>

              {/* Options Editor for MCQ / Multiple Select */}
              {(qType === "mcq" || qType === "multiple_select") && (
                <div className="space-y-2.5 rounded-md border border-[#254457] bg-[#091A24] p-4">
                  <div className="flex items-center justify-between">
                    <Label>
                      Answer Options (
                      {qType === "mcq"
                        ? "select exactly 1 correct answer"
                        : "select all correct answers"}
                      )
                    </Label>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setOptions((prev) => [
                          ...prev,
                          { option_text: "", is_correct: false },
                        ])
                      }
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Option
                    </Button>
                  </div>

                  {options.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2.5">
                      <input
                        type={qType === "mcq" ? "radio" : "checkbox"}
                        name="correct-option"
                        checked={opt.is_correct}
                        onChange={() => {
                          setOptions((prev) =>
                            prev.map((o, i) =>
                              qType === "mcq"
                                ? { ...o, is_correct: i === idx }
                                : i === idx
                                ? { ...o, is_correct: !o.is_correct }
                                : o
                            )
                          );
                        }}
                        className="h-4 w-4 text-primary"
                        title="Mark as correct answer"
                      />
                      <Input
                        value={opt.option_text}
                        onChange={(e) =>
                          setOptions((prev) =>
                            prev.map((o, i) =>
                              i === idx
                                ? { ...o, option_text: e.target.value }
                                : o
                            )
                          )
                        }
                        placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                      />
                      {options.length > 2 && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() =>
                            setOptions((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Written word limits */}
              {qType === "written" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="minWords">Minimum Word Limit (Optional)</Label>
                    <Input
                      id="minWords"
                      type="number"
                      min={0}
                      value={qMinWords}
                      onChange={(e) => setQMinWords(e.target.value)}
                      placeholder="e.g., 50"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="maxWords">Maximum Word Limit (Optional)</Label>
                    <Input
                      id="maxWords"
                      type="number"
                      min={1}
                      value={qMaxWords}
                      onChange={(e) => setQMaxWords(e.target.value)}
                      placeholder="e.g., 500"
                    />
                  </div>
                </div>
              )}

              {/* Short Answer Auto-Grade Config */}
              {qType === "short_answer" && (
                <div className="space-y-3 rounded-md border border-[#254457] bg-[#091A24] p-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={qAutoGradeShort}
                      onChange={(e) => setQAutoGradeShort(e.target.checked)}
                      className="h-4 w-4 rounded border-[#254457] text-primary"
                    />
                    <span className="text-sm text-[#D4DEE5]">
                      Auto-grade using exact-match answer key (leave unchecked
                      for manual instructor evaluation)
                    </span>
                  </label>
                  {qAutoGradeShort && (
                    <div className="grid gap-3 sm:grid-cols-3 items-end">
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="exactAns">Expected Exact Answer</Label>
                        <Input
                          id="exactAns"
                          value={qExactAnswer}
                          onChange={(e) => setQExactAnswer(e.target.value)}
                          placeholder="Exact expected text"
                        />
                      </div>
                      <label className="flex items-center gap-2 pb-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={qCaseSensitive}
                          onChange={(e) => setQCaseSensitive(e.target.checked)}
                          className="h-4 w-4 rounded border-[#254457] text-primary"
                        />
                        <span className="text-xs text-[#D4DEE5]">
                          Case sensitive
                        </span>
                      </label>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="qExp">
                  Answer Explanation / Grading Rubric (Optional)
                </Label>
                <Input
                  id="qExp"
                  value={qExplanation}
                  onChange={(e) => setQExplanation(e.target.value)}
                  placeholder="Shown to learners on published result breakdown"
                />
              </div>

              <div className="flex justify-end gap-2">
                {editingId && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={resetBuilder}
                  >
                    Cancel Edit
                  </Button>
                )}
                <Button type="submit" size="sm" disabled={savingQ}>
                  {savingQ ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {editingId ? "Update Question" : "Add Question"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Existing Questions List */}
        <Card>
          <CardHeader>
            <CardTitle>
              Assessment Questions ({questions.length} · Total{" "}
              {assessment.total_marks} marks)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {questions.length === 0 ? (
              <p className="text-sm text-[#8FA2B0]">
                No questions added yet. Use the form above to add MCQ,
                multiple-select, short-answer, or written questions.
              </p>
            ) : (
              <div className="divide-y divide-[#1C3849]">
                {questions.map((q, idx) => (
                  <div key={q.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#7E94A3]">
                            Q{idx + 1}
                          </span>
                          <Badge variant="secondary" className="uppercase text-[11px]">
                            {q.question_type.replace("_", " ")}
                          </Badge>
                          <Badge variant="outline" className="tabular-nums">
                            {q.marks} marks
                          </Badge>
                          {q.negative_marks > 0 && (
                            <Badge variant="warning">-{q.negative_marks}</Badge>
                          )}
                        </div>
                        <p className="text-sm font-medium text-white whitespace-pre-wrap">
                          {q.question_text}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => loadForEdit(q)}
                          title="Edit question"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={async () => {
                            if (!window.confirm("Delete this question?")) return;
                            await deleteQuestionAction(q.id, assessment.id);
                            toast.success("Question deleted.");
                            router.refresh();
                          }}
                          title="Delete question"
                        >
                          <Trash2 className="h-4 w-4 text-red-300" />
                        </Button>
                      </div>
                    </div>

                    {q.options.length > 0 && (
                      <div className="grid gap-1.5 sm:grid-cols-2 pl-5">
                        {q.options.map((o, oIdx) => (
                          <div
                            key={o.id}
                            className={`flex items-center gap-2 rounded border px-2.5 py-1.5 text-xs ${
                              o.is_correct
                                ? "border-emerald-400/35 bg-emerald-500/12 text-emerald-200 font-medium"
                                : "border-[#254457] text-[#B8C4CC]"
                            }`}
                          >
                            {o.is_correct && (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            )}
                            <span>
                              {String.fromCharCode(65 + oIdx)}. {o.option_text}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {q.question_type === "written" && (
                      <p className="pl-5 text-xs text-[#8FA2B0]">
                        Manual evaluation ·{" "}
                        {q.min_words ? `Min ${q.min_words} words` : "No min"}{" "}
                        · {q.max_words ? `Max ${q.max_words} words` : "No max"}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Live Preview Tab */}
      <TabsContent value="preview">
        <Card>
          <CardHeader className="border-b border-[#254457]">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="h-4 w-4 text-primary" />
                  Learner View Preview: {assessment.title}
                </CardTitle>
                <CardDescription>
                  {assessment.duration_minutes} mins · {assessment.total_marks}{" "}
                  total marks · Pass: {assessment.pass_marks} marks
                </CardDescription>
              </div>
              <Badge variant="outline">Preview Only</Badge>
            </div>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            {questions.length === 0 ? (
              <p className="text-sm text-[#8FA2B0]">
                Add questions to preview this assessment.
              </p>
            ) : (
              questions.map((q, idx) => (
                <div
                  key={q.id}
                  className="rounded-lg border border-[#254457] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#8FA2B0]">
                      Question {idx + 1} ({q.question_type.replace("_", " ")})
                    </span>
                    <span className="text-xs font-medium text-[#B8C4CC]">
                      {q.marks} marks
                    </span>
                  </div>
                  <p className="text-sm font-medium text-white">
                    {q.question_text}
                  </p>
                  {(q.question_type === "mcq" ||
                    q.question_type === "multiple_select") && (
                    <div className="space-y-1.5">
                      {q.options.map((o, oIdx) => (
                        <div
                          key={o.id}
                          className="rounded border border-[#254457] px-3 py-2 text-sm text-[#D4DEE5]"
                        >
                          {String.fromCharCode(65 + oIdx)}. {o.option_text}
                        </div>
                      ))}
                    </div>
                  )}
                  {q.question_type === "short_answer" && (
                    <Input disabled placeholder="Short text response field" />
                  )}
                  {q.question_type === "written" && (
                    <Textarea
                      disabled
                      rows={3}
                      placeholder="Written essay response area"
                    />
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Submissions Tab */}
      <TabsContent value="submissions">
        <Card>
          <CardHeader>
            <CardTitle>Assessment Submissions ({submissions.length})</CardTitle>
            <CardDescription>
              Inspect scores and evaluate pending written answers.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {submissions.length === 0 ? (
              <p className="text-sm text-[#8FA2B0]">
                No learners have submitted this assessment yet.
              </p>
            ) : (
              <div className="divide-y divide-[#1C3849]">
                {submissions.map((sub) => (
                  <div
                    key={sub.attempt_id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-medium text-white">
                        {sub.student_name || sub.student_email}
                      </p>
                      <p className="text-xs text-[#8FA2B0]">
                        {sub.student_email} · {formatDateTime(sub.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs text-[#B8C4CC] tabular-nums">
                        Obj: {sub.objective_marks_obtained}/
                        {sub.objective_total_marks}
                      </span>
                      {sub.pending_written_count > 0 ? (
                        <Badge variant="warning">Pending Written Review</Badge>
                      ) : (
                        <Badge
                          variant={
                            sub.pass_status === "pass"
                              ? "success"
                              : "destructive"
                          }
                        >
                          Final: {sub.final_marks_obtained}/{sub.total_marks}
                        </Badge>
                      )}
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/admin/submissions/${sub.attempt_id}`}>
                          {sub.pending_written_count > 0 ? "Evaluate" : "Review"}
                        </Link>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Configuration Tab */}
      <TabsContent value="settings">
        <AssessmentForm
          courses={courses}
          modules={modules}
          assessment={assessment}
        />
      </TabsContent>
    </Tabs>
  );
}
