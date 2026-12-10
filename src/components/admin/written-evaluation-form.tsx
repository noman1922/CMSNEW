"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";

export interface WrittenAnswerItem {
  answer_id: string;
  question_id: string;
  question_number: number;
  question_text: string;
  question_type: string;
  max_marks: number;
  student_answer: string | null;
  word_count: number;
  evaluation_status: string;
  current_marks: number;
  current_feedback: string;
}

export function WrittenEvaluationForm({
  attemptId,
  items,
}: {
  attemptId: string;
  items: WrittenAnswerItem[];
}) {
  const router = useRouter();
  const [scores, setScores] = React.useState<
    Record<string, { marks: number; feedback: string }>
  >(() => {
    const initial: Record<string, { marks: number; feedback: string }> = {};
    for (const item of items) {
      initial[item.answer_id] = {
        marks: item.current_marks,
        feedback: item.current_feedback,
      };
    }
    return initial;
  });
  const [saving, setSaving] = React.useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const evaluations = items.map((item) => ({
        answer_id: item.answer_id,
        question_id: item.question_id,
        marks_awarded: Number(scores[item.answer_id]?.marks ?? 0),
        feedback: scores[item.answer_id]?.feedback ?? "",
      }));

      const res = await fetch(`/api/evaluations/${attemptId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ evaluations }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to save evaluation.");
        return;
      }

      toast.success(
        "Written evaluation saved and final assessment score recalculated."
      );
      router.refresh();
    } catch {
      toast.error("Network error while saving evaluation.");
    } finally {
      setSaving(false);
    }
  };

  if (items.length === 0) {
    return null;
  }

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-white">
          Written &amp; Subjective Answer Evaluation ({items.length})
        </h2>
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Evaluation &amp; Recalculate Score
        </Button>
      </div>

      {items.map((item) => {
        const entry = scores[item.answer_id] ?? { marks: 0, feedback: "" };
        return (
          <Card key={item.answer_id}>
            <CardHeader className="pb-3 border-b border-[#254457]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-sm">
                  Question {item.question_number} ({item.question_type.replace("_", " ")})
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="tabular-nums">
                    Max Marks: {item.max_marks}
                  </Badge>
                  {item.evaluation_status === "reviewed" ? (
                    <Badge variant="success" className="gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      Evaluated
                    </Badge>
                  ) : (
                    <Badge variant="warning">Pending Review</Badge>
                  )}
                </div>
              </div>
              <p className="text-sm text-[#D4DEE5] pt-1 whitespace-pre-wrap">
                {item.question_text}
              </p>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs uppercase tracking-wider text-[#8FA2B0]">
                    Student&apos;s Submitted Answer
                  </Label>
                  <span className="text-xs text-[#8FA2B0] tabular-nums">
                    {item.word_count} words
                  </span>
                </div>
                <div className="rounded-md border border-[#254457] bg-[#091A24] p-4 text-sm leading-relaxed text-white whitespace-pre-wrap">
                  {item.student_answer || (
                    <span className="italic text-[#7E94A3]">
                      No answer submitted by learner.
                    </span>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor={`marks-${item.answer_id}`}>
                    Marks Awarded (0 – {item.max_marks}) *
                  </Label>
                  <Input
                    id={`marks-${item.answer_id}`}
                    type="number"
                    step="0.5"
                    min={0}
                    max={item.max_marks}
                    value={entry.marks}
                    onChange={(e) =>
                      setScores((prev) => ({
                        ...prev,
                        [item.answer_id]: {
                          ...entry,
                          marks: Number(e.target.value),
                        },
                      }))
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-3">
                  <Label htmlFor={`fb-${item.answer_id}`}>
                    Evaluator Feedback (Optional)
                  </Label>
                  <Textarea
                    id={`fb-${item.answer_id}`}
                    rows={2}
                    value={entry.feedback}
                    onChange={(e) =>
                      setScores((prev) => ({
                        ...prev,
                        [item.answer_id]: {
                          ...entry,
                          feedback: e.target.value,
                        },
                      }))
                    }
                    placeholder="Provide constructive grading notes for the learner..."
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}

      <div className="flex justify-end">
        <Button type="submit" disabled={saving}>
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Evaluation &amp; Recalculate Final Score
        </Button>
      </div>
    </form>
  );
}
