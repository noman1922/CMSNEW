"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Loader2,
  Save,
  Send,
} from "lucide-react";
import { cn, countWords, formatDateTime, formatDuration } from "@/lib/utils";
import type {
  Assessment,
  AssessmentAttempt,
  SanitizedQuestion,
} from "@/types/database";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

interface AnswerState {
  selected_option_ids: string[];
  text_answer: string;
}

interface AssessmentRunnerProps {
  assessment: Assessment;
  courseTitle: string;
  moduleTitle: string | null;
  completedAttemptsCount: number;
  hasInProgressAttempt: boolean;
  questionCount: number;
  latestCompletedAttemptId: string | null;
}

export function AssessmentRunner({
  assessment,
  courseTitle,
  moduleTitle,
  completedAttemptsCount,
  hasInProgressAttempt,
  questionCount,
  latestCompletedAttemptId,
}: AssessmentRunnerProps) {
  const router = useRouter();
  const [phase, setPhase] = React.useState<"intro" | "exam">("intro");
  const [starting, setStarting] = React.useState(false);
  const [attempt, setAttempt] = React.useState<AssessmentAttempt | null>(null);
  const [questions, setQuestions] = React.useState<SanitizedQuestion[]>([]);
  const [answers, setAnswers] = React.useState<Record<string, AnswerState>>({});
  const [flagged, setFlagged] = React.useState<Record<string, boolean>>({});
  const [currentIdx, setCurrentIdx] = React.useState(0);
  const [remainingSeconds, setRemainingSeconds] = React.useState<number>(
    assessment.duration_minutes * 60
  );
  const [savingQuestionId, setSavingQuestionId] = React.useState<string | null>(
    null
  );
  const [lastSavedAt, setLastSavedAt] = React.useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const submittedLockRef = React.useRef(false);

  const canStartNew =
    hasInProgressAttempt || completedAttemptsCount < assessment.max_attempts;

  const isAnswerFilled = React.useCallback(
    (q: SanitizedQuestion): boolean => {
      const a = answers[q.id];
      if (!a) return false;
      if (q.question_type === "mcq" || q.question_type === "multiple_select") {
        return a.selected_option_ids.length > 0;
      }
      return a.text_answer.trim().length > 0;
    },
    [answers]
  );

  const submitExam = React.useCallback(
    async (attemptId: string, timedOut: boolean) => {
      if (submittedLockRef.current) return;
      submittedLockRef.current = true;
      setSubmitting(true);
      setConfirmOpen(false);

      try {
        const answerList = Object.entries(answers).map(([questionId, val]) => ({
          question_id: questionId,
          selected_option_ids: val.selected_option_ids,
          text_answer: val.text_answer,
        }));

        const res = await fetch(
          `/api/assessments/${assessment.id}/submit`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              attempt_id: attemptId,
              answers: answerList,
              timed_out: timedOut,
            }),
          }
        );

        const data = await res.json();
        if (!res.ok) {
          submittedLockRef.current = false;
          setSubmitting(false);
          toast.error(data.error || "Failed to submit assessment.");
          return;
        }

        toast.success(
          timedOut
            ? "Time expired. Your answers have been automatically submitted."
            : "Assessment submitted successfully."
        );
        router.push(
          `/student/assessments/${assessment.id}/result?attemptId=${attemptId}`
        );
        router.refresh();
      } catch {
        submittedLockRef.current = false;
        setSubmitting(false);
        toast.error("Network error while submitting. Please try again.");
      }
    },
    [answers, assessment.id, router]
  );

  const handleStart = async () => {
    setStarting(true);
    try {
      const res = await fetch(`/api/assessments/${assessment.id}/start`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Unable to start assessment.");
        setStarting(false);
        return;
      }

      const loadedAnswers: Record<string, AnswerState> = {};
      for (const q of data.questions as SanitizedQuestion[]) {
        loadedAnswers[q.id] = { selected_option_ids: [], text_answer: "" };
      }
      for (const saved of data.savedAnswers ?? []) {
        loadedAnswers[saved.question_id] = {
          selected_option_ids: saved.selected_option_ids ?? [],
          text_answer: saved.text_answer ?? "",
        };
      }

      setAttempt(data.attempt);
      setQuestions(data.questions);
      setAnswers(loadedAnswers);

      const secondsLeft = Math.max(
        0,
        Math.floor(
          (new Date(data.attempt.expires_at).getTime() - Date.now()) / 1000
        )
      );
      setRemainingSeconds(secondsLeft);
      setPhase("exam");

      if (data.expired || secondsLeft === 0) {
        void submitExam(data.attempt.id, true);
      }
    } catch {
      toast.error("Unable to initialize assessment session.");
    } finally {
      setStarting(false);
    }
  };

  // Live countdown timer with automatic expiry submission
  React.useEffect(() => {
    if (phase !== "exam" || !attempt || submittedLockRef.current) return;

    const timer = window.setInterval(() => {
      const secs = Math.max(
        0,
        Math.floor(
          (new Date(attempt.expires_at).getTime() - Date.now()) / 1000
        )
      );
      setRemainingSeconds(secs);
      if (secs <= 0 && !submittedLockRef.current) {
        window.clearInterval(timer);
        void submitExam(attempt.id, true);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, attempt, submitExam]);

  const saveQuestionAnswer = async (
    questionId: string,
    override?: AnswerState,
    showToast = false
  ) => {
    if (!attempt) return;
    const state = override ?? answers[questionId];
    if (!state) return;

    setSavingQuestionId(questionId);
    try {
      const res = await fetch(`/api/assessments/${assessment.id}/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attempt_id: attempt.id,
          question_id: questionId,
          selected_option_ids: state.selected_option_ids,
          text_answer: state.text_answer,
        }),
      });
      if (res.ok) {
        setLastSavedAt(new Date().toLocaleTimeString());
        if (showToast) toast.success("Answer saved.");
      } else {
        const err = await res.json().catch(() => ({}));
        if (showToast) toast.error(err.error || "Could not save answer.");
      }
    } catch {
      if (showToast) toast.error("Network error while saving answer.");
    } finally {
      setSavingQuestionId(null);
    }
  };

  const handleSelectSingle = (questionId: string, optionId: string) => {
    const next: AnswerState = {
      selected_option_ids: [optionId],
      text_answer: "",
    };
    setAnswers((prev) => ({ ...prev, [questionId]: next }));
    void saveQuestionAnswer(questionId, next);
  };

  const handleToggleMulti = (questionId: string, optionId: string) => {
    const prevIds = answers[questionId]?.selected_option_ids ?? [];
    const nextIds = prevIds.includes(optionId)
      ? prevIds.filter((id) => id !== optionId)
      : [...prevIds, optionId];
    const next: AnswerState = {
      selected_option_ids: nextIds,
      text_answer: "",
    };
    setAnswers((prev) => ({ ...prev, [questionId]: next }));
    void saveQuestionAnswer(questionId, next);
  };

  const autoSaveTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

  const handleTextChange = (questionId: string, value: string) => {
    const next: AnswerState = {
      selected_option_ids: [],
      text_answer: value,
    };
    setAnswers((prev) => ({
      ...prev,
      [questionId]: next,
    }));

    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = window.setTimeout(() => {
      void saveQuestionAnswer(questionId, next);
    }, 2000);
  };

  if (phase === "intro") {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <Card>
          <CardHeader className="border-b border-[#254457] pb-5">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <Badge variant="secondary">{courseTitle}</Badge>
              {moduleTitle && <Badge variant="outline">{moduleTitle}</Badge>}
              <Badge variant="info" className="uppercase">
                {assessment.assessment_type}
              </Badge>
            </div>
            <CardTitle className="text-2xl">{assessment.title}</CardTitle>
            {assessment.description && (
              <CardDescription className="text-sm pt-1">
                {assessment.description}
              </CardDescription>
            )}
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="grid gap-4 sm:grid-cols-4">
              <div className="rounded-md border border-[#254457] bg-[#091A24] p-3">
                <p className="text-xs text-[#8FA2B0]">Duration</p>
                <p className="mt-1 text-base font-semibold text-white tabular-nums">
                  {assessment.duration_minutes} mins
                </p>
              </div>
              <div className="rounded-md border border-[#254457] bg-[#091A24] p-3">
                <p className="text-xs text-[#8FA2B0]">Questions</p>
                <p className="mt-1 text-base font-semibold text-white tabular-nums">
                  {questionCount}
                </p>
              </div>
              <div className="rounded-md border border-[#254457] bg-[#091A24] p-3">
                <p className="text-xs text-[#8FA2B0]">Total / Pass Marks</p>
                <p className="mt-1 text-base font-semibold text-white tabular-nums">
                  {assessment.total_marks} / {assessment.pass_marks}
                </p>
              </div>
              <div className="rounded-md border border-[#254457] bg-[#091A24] p-3">
                <p className="text-xs text-[#8FA2B0]">Attempts</p>
                <p className="mt-1 text-base font-semibold text-white tabular-nums">
                  {completedAttemptsCount} / {assessment.max_attempts}
                </p>
              </div>
            </div>

            {(assessment.start_date || assessment.end_date) && (
              <div className="rounded-md border border-[#254457] px-4 py-3 text-xs text-[#B8C4CC] flex flex-wrap gap-4">
                {assessment.start_date && (
                  <span>Opens: {formatDateTime(assessment.start_date)}</span>
                )}
                {assessment.end_date && (
                  <span>Closes: {formatDateTime(assessment.end_date)}</span>
                )}
              </div>
            )}

            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-white">
                Examination Instructions
              </h3>
              <div className="rounded-md border border-[#254457] bg-[#091A24] p-4 text-sm leading-relaxed text-[#D4DEE5] whitespace-pre-wrap">
                {assessment.instructions ||
                  "Answer all questions carefully. Objective answers are evaluated automatically upon submission; written responses are reviewed by an administrator."}
              </div>
              {assessment.negative_marking_enabled && (
                <p className="text-xs text-amber-300 flex items-center gap-1.5 pt-1">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Negative marking is enabled for incorrect objective answers on
                  this assessment.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#254457]">
              <Button variant="outline" asChild>
                <Link
                  href={
                    assessment.module_id
                      ? `/student/modules/${assessment.module_id}`
                      : `/student/courses/${assessment.course_id}`
                  }
                >
                  Back to Course
                </Link>
              </Button>

              <div className="flex items-center gap-2">
                {latestCompletedAttemptId && (
                  <Button variant="outline" asChild>
                    <Link
                      href={`/student/assessments/${assessment.id}/result?attemptId=${latestCompletedAttemptId}`}
                    >
                      View Previous Result
                    </Link>
                  </Button>
                )}

                {canStartNew ? (
                  <Button
                    onClick={handleStart}
                    disabled={starting || questionCount === 0}
                  >
                    {starting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {hasInProgressAttempt
                      ? "Resume Active Attempt"
                      : "Begin Assessment"}
                  </Button>
                ) : (
                  <Badge variant="secondary" className="px-3 py-1.5">
                    Maximum attempts reached
                  </Badge>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const currentQuestion = questions[currentIdx];
  const answeredCount = questions.filter((q) => isAnswerFilled(q)).length;
  const unansweredCount = questions.length - answeredCount;
  const isLowTime = remainingSeconds <= 300;
  const currentAnswer = currentQuestion
    ? answers[currentQuestion.id] ?? { selected_option_ids: [], text_answer: "" }
    : { selected_option_ids: [], text_answer: "" };
  const currentWords = countWords(currentAnswer.text_answer);

  return (
    <div className="space-y-5">
      {/* Sticky Exam Header */}
      <div className="sticky top-16 z-20 rounded-lg border border-[#254457] bg-[#0D2635] px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-semibold text-white">
              {assessment.title}
            </h1>
            <p className="text-xs text-[#8FA2B0]">
              Attempt #{attempt?.attempt_number} · Answered {answeredCount} of{" "}
              {questions.length}
              {lastSavedAt ? ` · Saved at ${lastSavedAt}` : ""}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-semibold tabular-nums",
                isLowTime
                  ? "border-red-400/40 bg-red-500/12 text-red-300"
                  : "border-[#254457] bg-[#091A24] text-[#E5EDF2]"
              )}
            >
              <Clock className="h-4 w-4" />
              {formatDuration(remainingSeconds)}
            </div>

            <Button
              size="sm"
              onClick={() => setConfirmOpen(true)}
              disabled={submitting}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Submit Assessment
            </Button>
          </div>
        </div>
      </div>

      {/* Exam Body: Question Card + Navigation Palette */}
      <div className="grid gap-6 lg:grid-cols-4">
        <div className="lg:col-span-3 space-y-4">
          {currentQuestion && (
            <Card>
              <CardHeader className="border-b border-[#254457] pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#8FA2B0]">
                      Question {currentIdx + 1} of {questions.length}
                    </span>
                    <Badge variant="secondary" className="uppercase text-[11px]">
                      {currentQuestion.question_type.replace("_", " ")}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="tabular-nums">
                      {currentQuestion.marks}{" "}
                      {currentQuestion.marks === 1 ? "mark" : "marks"}
                    </Badge>
                    {assessment.negative_marking_enabled &&
                      currentQuestion.negative_marks > 0 && (
                        <Badge variant="warning" className="tabular-nums">
                          -{currentQuestion.negative_marks} wrong
                        </Badge>
                      )}
                    <Button
                      type="button"
                      variant={flagged[currentQuestion.id] ? "secondary" : "ghost"}
                      size="sm"
                      onClick={() =>
                        setFlagged((prev) => ({
                          ...prev,
                          [currentQuestion.id]: !prev[currentQuestion.id],
                        }))
                      }
                    >
                      <Flag
                        className={cn(
                          "h-3.5 w-3.5",
                          flagged[currentQuestion.id] && "text-amber-600 fill-amber-500"
                        )}
                      />
                      {flagged[currentQuestion.id] ? "Flagged" : "Flag"}
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-6 space-y-6">
                <p className="text-base font-medium leading-relaxed text-white whitespace-pre-wrap">
                  {currentQuestion.question_text}
                </p>

                {/* MCQ Single Choice */}
                {currentQuestion.question_type === "mcq" && (
                  <div className="space-y-2.5">
                    {currentQuestion.options.map((opt, oIdx) => {
                      const checked = currentAnswer.selected_option_ids.includes(
                        opt.id
                      );
                      return (
                        <label
                          key={opt.id}
                          className={cn(
                            "flex items-start gap-3 rounded-md border p-3.5 cursor-pointer transition-colors",
                            checked
                              ? "border-primary bg-[#58A6FF]/12"
                              : "border-[#254457] hover:bg-[#133246]"
                          )}
                        >
                          <input
                            type="radio"
                            name={`q-${currentQuestion.id}`}
                            checked={checked}
                            onChange={() =>
                              handleSelectSingle(currentQuestion.id, opt.id)
                            }
                            className="mt-0.5 h-4 w-4 text-primary focus:ring-primary"
                          />
                          <span className="text-sm text-[#E5EDF2]">
                            <span className="font-medium text-[#8FA2B0] mr-2">
                              {String.fromCharCode(65 + oIdx)}.
                            </span>
                            {opt.option_text}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

                {/* Multiple Select */}
                {currentQuestion.question_type === "multiple_select" && (
                  <div className="space-y-2.5">
                    <p className="text-xs text-[#8FA2B0]">
                      Select all options that apply.
                    </p>
                    {currentQuestion.options.map((opt, oIdx) => {
                      const checked = currentAnswer.selected_option_ids.includes(
                        opt.id
                      );
                      return (
                        <label
                          key={opt.id}
                          className={cn(
                            "flex items-start gap-3 rounded-md border p-3.5 cursor-pointer transition-colors",
                            checked
                              ? "border-primary bg-[#58A6FF]/12"
                              : "border-[#254457] hover:bg-[#133246]"
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              handleToggleMulti(currentQuestion.id, opt.id)
                            }
                            className="mt-0.5 h-4 w-4 rounded border-[#254457] text-primary focus:ring-primary"
                          />
                          <span className="text-sm text-[#E5EDF2]">
                            <span className="font-medium text-[#8FA2B0] mr-2">
                              {String.fromCharCode(65 + oIdx)}.
                            </span>
                            {opt.option_text}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

                {/* Short Answer */}
                {currentQuestion.question_type === "short_answer" && (
                  <div className="space-y-2">
                    <Input
                      value={currentAnswer.text_answer}
                      onChange={(e) =>
                        handleTextChange(currentQuestion.id, e.target.value)
                      }
                      onBlur={() => void saveQuestionAnswer(currentQuestion.id)}
                      placeholder="Enter your concise answer here..."
                    />
                  </div>
                )}

                {/* Written Answer */}
                {currentQuestion.question_type === "written" && (
                  <div className="space-y-2">
                    <Textarea
                      rows={8}
                      value={currentAnswer.text_answer}
                      onChange={(e) =>
                        handleTextChange(currentQuestion.id, e.target.value)
                      }
                      onBlur={() => void saveQuestionAnswer(currentQuestion.id)}
                      placeholder="Write your detailed response here..."
                      className="leading-relaxed"
                    />
                    <div className="flex flex-wrap items-center justify-between text-xs text-[#8FA2B0] tabular-nums">
                      <span>
                        Word count:{" "}
                        <strong
                          className={cn(
                            currentQuestion.min_words &&
                              currentWords < currentQuestion.min_words
                              ? "text-amber-300"
                              : currentQuestion.max_words &&
                                currentWords > currentQuestion.max_words
                              ? "text-red-300"
                              : "text-[#E5EDF2]"
                          )}
                        >
                          {currentWords}
                        </strong>
                      </span>
                      <span>
                        {currentQuestion.min_words
                          ? `Min: ${currentQuestion.min_words} words`
                          : ""}
                        {currentQuestion.min_words && currentQuestion.max_words
                          ? " · "
                          : ""}
                        {currentQuestion.max_words
                          ? `Max: ${currentQuestion.max_words} words`
                          : ""}
                      </span>
                    </div>
                  </div>
                )}

                {/* Question Action Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#254457]">
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={currentIdx === 0}
                      onClick={() => {
                        void saveQuestionAnswer(currentQuestion.id);
                        setCurrentIdx((i) => Math.max(0, i - 1));
                      }}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Previous
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        void saveQuestionAnswer(currentQuestion.id, undefined, true)
                      }
                      disabled={savingQuestionId === currentQuestion.id}
                    >
                      {savingQuestionId === currentQuestion.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                      Save Answer
                    </Button>
                  </div>

                  {currentIdx < questions.length - 1 ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        void saveQuestionAnswer(currentQuestion.id);
                        setCurrentIdx((i) =>
                          Math.min(questions.length - 1, i + 1)
                        );
                      }}
                    >
                      Next Question
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        void saveQuestionAnswer(currentQuestion.id);
                        setConfirmOpen(true);
                      }}
                    >
                      Review &amp; Submit
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Question Navigator Sidebar */}
        <Card className="h-fit">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Question Navigator</CardTitle>
            <CardDescription className="text-xs">
              Jump directly to any question
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const filled = isAnswerFilled(q);
                const isCurrent = idx === currentIdx;
                const isFlagged = flagged[q.id];
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      if (currentQuestion) {
                        void saveQuestionAnswer(currentQuestion.id);
                      }
                      setCurrentIdx(idx);
                    }}
                    className={cn(
                      "relative flex h-9 items-center justify-center rounded-md border text-xs font-semibold tabular-nums transition-colors cursor-pointer",
                      isCurrent
                        ? "border-primary bg-primary text-white"
                        : filled
                        ? "border-emerald-400/40 bg-emerald-500/12 text-emerald-200"
                        : "border-[#254457] bg-[#0D2635] text-[#B8C4CC] hover:bg-[#133246]"
                    )}
                  >
                    {idx + 1}
                    {isFlagged && (
                      <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-[#0D2635]" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5 border-t border-[#254457] pt-3 text-xs text-[#B8C4CC]">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded bg-emerald-500/20 border border-emerald-400/40" />
                  Answered
                </span>
                <span className="font-medium tabular-nums">{answeredCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded bg-[#0D2635] border border-[#254457]" />
                  Unanswered
                </span>
                <span className="font-medium tabular-nums">
                  {unansweredCount}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  Flagged for review
                </span>
                <span className="font-medium tabular-nums">
                  {Object.values(flagged).filter(Boolean).length}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Submission Confirmation Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Final Submission</DialogTitle>
            <DialogDescription>
              Once submitted, you cannot modify your answers for this attempt.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-md border border-[#254457] bg-[#091A24] p-3">
                <p className="text-xs text-[#8FA2B0]">Answered Questions</p>
                <p className="mt-0.5 text-lg font-semibold text-emerald-300 tabular-nums">
                  {answeredCount} / {questions.length}
                </p>
              </div>
              <div className="rounded-md border border-[#254457] bg-[#091A24] p-3">
                <p className="text-xs text-[#8FA2B0]">Unanswered Questions</p>
                <p className="mt-0.5 text-lg font-semibold text-[#E5EDF2] tabular-nums">
                  {unansweredCount}
                </p>
              </div>
            </div>

            {unansweredCount > 0 && (
              <div className="flex items-start gap-2 rounded-md border border-amber-400/35 bg-amber-500/12 p-3 text-xs text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  You still have {unansweredCount} unanswered question(s). You
                  can go back to review them or submit now.
                </span>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={submitting}
            >
              Return to Exam
            </Button>
            <Button
              onClick={() => attempt && void submitExam(attempt.id, false)}
              disabled={submitting}
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              Confirm &amp; Submit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
