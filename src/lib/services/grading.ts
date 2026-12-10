import { countWords } from "@/lib/utils";
import type {
  Assessment,
  Question,
  QuestionOption,
  AnswerEvaluationStatus,
  PassStatus,
  ResultEvaluationStatus,
} from "@/types/database";

export interface QuestionWithOptions extends Question {
  options: QuestionOption[];
}

export interface SubmittedAnswerInput {
  question_id: string;
  selected_option_ids: string[];
  text_answer?: string | null;
}

export interface GradedAnswerRecord {
  question_id: string;
  selected_option_ids: string[];
  text_answer: string | null;
  word_count: number;
  is_correct: boolean | null;
  auto_marks_awarded: number;
  final_marks_awarded: number;
  evaluation_status: AnswerEvaluationStatus;
}

export interface ComputedAssessmentResult {
  total_marks: number;
  objective_total_marks: number;
  written_total_marks: number;
  objective_marks_obtained: number;
  written_marks_obtained: number;
  final_marks_obtained: number;
  objective_percentage: number;
  final_percentage: number | null;
  correct_count: number;
  incorrect_count: number;
  unanswered_count: number;
  pending_written_count: number;
  evaluation_status: ResultEvaluationStatus;
  pass_status: PassStatus;
  is_published: boolean;
  evaluated_at: string | null;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function isObjectiveQuestion(q: Question): boolean {
  if (q.question_type === "mcq" || q.question_type === "multiple_select") {
    return true;
  }
  if (
    q.question_type === "short_answer" &&
    q.auto_grade_short_answer &&
    Boolean(q.exact_match_answer?.trim())
  ) {
    return true;
  }
  return false;
}

/**
 * Automatically evaluates all submitted answers on the server.
 * Written and non-auto-graded short-answer questions are marked `pending_review`
 * and NEVER produce a misleading final percentage or pass/fail outcome.
 */
export function gradeAssessmentSubmission(params: {
  assessment: Assessment;
  questions: QuestionWithOptions[];
  submittedAnswers: SubmittedAnswerInput[];
}): {
  gradedAnswers: GradedAnswerRecord[];
  result: ComputedAssessmentResult;
} {
  const { assessment, questions, submittedAnswers } = params;
  const answerMap = new Map(submittedAnswers.map((a) => [a.question_id, a]));

  const gradedAnswers: GradedAnswerRecord[] = [];

  let objectiveTotalMarks = 0;
  let writtenTotalMarks = 0;
  let objectiveMarksObtained = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  let pendingWrittenCount = 0;

  for (const question of questions) {
    const submitted = answerMap.get(question.id);
    const selectedIds = submitted?.selected_option_ids ?? [];
    const textAnswer = submitted?.text_answer?.trim() ?? null;
    const words = countWords(textAnswer);
    const marks = Number(question.marks);
    const negativeMarks = assessment.negative_marking_enabled
      ? Number(question.negative_marks || 0)
      : 0;

    if (isObjectiveQuestion(question)) {
      objectiveTotalMarks += marks;

      if (question.question_type === "mcq") {
        if (selectedIds.length === 0) {
          unansweredCount++;
          gradedAnswers.push({
            question_id: question.id,
            selected_option_ids: [],
            text_answer: null,
            word_count: 0,
            is_correct: false,
            auto_marks_awarded: 0,
            final_marks_awarded: 0,
            evaluation_status: "auto_graded",
          });
        } else {
          const correctOptionIds = question.options
            .filter((o) => o.is_correct)
            .map((o) => o.id);
          const isCorrect =
            selectedIds.length === 1 && correctOptionIds.includes(selectedIds[0]);

          if (isCorrect) {
            correctCount++;
            objectiveMarksObtained += marks;
          } else {
            incorrectCount++;
            objectiveMarksObtained -= negativeMarks;
          }

          const awarded = isCorrect ? marks : -negativeMarks;
          gradedAnswers.push({
            question_id: question.id,
            selected_option_ids: selectedIds,
            text_answer: null,
            word_count: 0,
            is_correct: isCorrect,
            auto_marks_awarded: round2(awarded),
            final_marks_awarded: round2(awarded),
            evaluation_status: "auto_graded",
          });
        }
      } else if (question.question_type === "multiple_select") {
        if (selectedIds.length === 0) {
          unansweredCount++;
          gradedAnswers.push({
            question_id: question.id,
            selected_option_ids: [],
            text_answer: null,
            word_count: 0,
            is_correct: false,
            auto_marks_awarded: 0,
            final_marks_awarded: 0,
            evaluation_status: "auto_graded",
          });
        } else {
          const correctSet = new Set(
            question.options.filter((o) => o.is_correct).map((o) => o.id)
          );
          const selectedSet = new Set(selectedIds);
          const isCorrect =
            correctSet.size === selectedSet.size &&
            [...correctSet].every((id) => selectedSet.has(id));

          if (isCorrect) {
            correctCount++;
            objectiveMarksObtained += marks;
          } else {
            incorrectCount++;
            objectiveMarksObtained -= negativeMarks;
          }

          const awarded = isCorrect ? marks : -negativeMarks;
          gradedAnswers.push({
            question_id: question.id,
            selected_option_ids: selectedIds,
            text_answer: null,
            word_count: 0,
            is_correct: isCorrect,
            auto_marks_awarded: round2(awarded),
            final_marks_awarded: round2(awarded),
            evaluation_status: "auto_graded",
          });
        }
      } else {
        // Auto-graded short_answer (exact match)
        if (!textAnswer) {
          unansweredCount++;
          gradedAnswers.push({
            question_id: question.id,
            selected_option_ids: [],
            text_answer: null,
            word_count: 0,
            is_correct: false,
            auto_marks_awarded: 0,
            final_marks_awarded: 0,
            evaluation_status: "auto_graded",
          });
        } else {
          const expected = (question.exact_match_answer ?? "").trim();
          const isCorrect = question.case_sensitive
            ? textAnswer === expected
            : textAnswer.toLowerCase() === expected.toLowerCase();

          if (isCorrect) {
            correctCount++;
            objectiveMarksObtained += marks;
          } else {
            incorrectCount++;
            objectiveMarksObtained -= negativeMarks;
          }

          const awarded = isCorrect ? marks : -negativeMarks;
          gradedAnswers.push({
            question_id: question.id,
            selected_option_ids: [],
            text_answer: textAnswer,
            word_count: words,
            is_correct: isCorrect,
            auto_marks_awarded: round2(awarded),
            final_marks_awarded: round2(awarded),
            evaluation_status: "auto_graded",
          });
        }
      }
    } else {
      // Written or manually reviewed Short Answer
      writtenTotalMarks += marks;
      pendingWrittenCount++;
      if (!textAnswer) {
        unansweredCount++;
      }

      gradedAnswers.push({
        question_id: question.id,
        selected_option_ids: [],
        text_answer: textAnswer,
        word_count: words,
        is_correct: null,
        auto_marks_awarded: 0,
        final_marks_awarded: 0,
        evaluation_status: "pending_review",
      });
    }
  }

  // Clamp floor to 0 so negative marking never yields a negative total
  objectiveMarksObtained = Math.max(0, round2(objectiveMarksObtained));
  const totalMarks = round2(objectiveTotalMarks + writtenTotalMarks);
  const objectivePercentage =
    objectiveTotalMarks > 0
      ? round2((objectiveMarksObtained / objectiveTotalMarks) * 100)
      : 0;

  const hasPendingWritten = pendingWrittenCount > 0;
  const finalMarksObtained = objectiveMarksObtained;
  const finalPercentage = hasPendingWritten
    ? null
    : totalMarks > 0
    ? round2((finalMarksObtained / totalMarks) * 100)
    : 0;

  const evaluationStatus: ResultEvaluationStatus = hasPendingWritten
    ? "pending_review"
    : "auto_graded";

  const passStatus: PassStatus = hasPendingWritten
    ? "pending"
    : finalMarksObtained >= Number(assessment.pass_marks)
    ? "pass"
    : "fail";

  // Respect assessment.result_visibility
  let isPublished = false;
  if (assessment.result_visibility === "immediate") {
    isPublished = true;
  } else if (assessment.result_visibility === "after_review") {
    isPublished = !hasPendingWritten;
  } else {
    // manual_publish or hidden
    isPublished = false;
  }

  return {
    gradedAnswers,
    result: {
      total_marks: totalMarks,
      objective_total_marks: round2(objectiveTotalMarks),
      written_total_marks: round2(writtenTotalMarks),
      objective_marks_obtained: objectiveMarksObtained,
      written_marks_obtained: 0,
      final_marks_obtained: finalMarksObtained,
      objective_percentage: objectivePercentage,
      final_percentage: finalPercentage,
      correct_count: correctCount,
      incorrect_count: incorrectCount,
      unanswered_count: unansweredCount,
      pending_written_count: pendingWrittenCount,
      evaluation_status: evaluationStatus,
      pass_status: passStatus,
      is_published: isPublished,
      evaluated_at: hasPendingWritten ? null : new Date().toISOString(),
    },
  };
}

/**
 * Recalculates an assessment result after an administrator submits manual
 * evaluations for one or more written/short-answer questions.
 */
export function recalculateResultAfterManualReview(params: {
  assessment: Assessment;
  questions: Question[];
  answers: {
    question_id: string;
    auto_marks_awarded: number;
    final_marks_awarded: number;
    evaluation_status: AnswerEvaluationStatus;
  }[];
  currentlyPublished: boolean;
}): {
  written_marks_obtained: number;
  final_marks_obtained: number;
  final_percentage: number | null;
  pending_written_count: number;
  evaluation_status: ResultEvaluationStatus;
  pass_status: PassStatus;
  is_published: boolean;
  evaluated_at: string | null;
} {
  const { assessment, questions, answers, currentlyPublished } = params;
  const questionMap = new Map(questions.map((q) => [q.id, q]));

  let objectiveMarks = 0;
  let writtenMarks = 0;
  let totalMarks = 0;
  let pendingWrittenCount = 0;

  for (const q of questions) {
    totalMarks += Number(q.marks);
  }

  for (const ans of answers) {
    const q = questionMap.get(ans.question_id);
    if (!q) continue;
    if (isObjectiveQuestion(q)) {
      objectiveMarks += Number(ans.final_marks_awarded || 0);
    } else {
      if (ans.evaluation_status === "pending_review") {
        pendingWrittenCount++;
      } else {
        writtenMarks += Number(ans.final_marks_awarded || 0);
      }
    }
  }

  objectiveMarks = Math.max(0, round2(objectiveMarks));
  writtenMarks = Math.max(0, round2(writtenMarks));
  const finalMarks = round2(objectiveMarks + writtenMarks);
  const allReviewed = pendingWrittenCount === 0;

  const finalPercentage = allReviewed
    ? totalMarks > 0
      ? round2((finalMarks / totalMarks) * 100)
      : 0
    : null;

  const passStatus: PassStatus = allReviewed
    ? finalMarks >= Number(assessment.pass_marks)
      ? "pass"
      : "fail"
    : "pending";

  const evaluationStatus: ResultEvaluationStatus = allReviewed
    ? "evaluated"
    : "pending_review";

  let isPublished = currentlyPublished;
  if (assessment.result_visibility === "immediate") {
    isPublished = true;
  } else if (assessment.result_visibility === "after_review" && allReviewed) {
    isPublished = true;
  }

  return {
    written_marks_obtained: writtenMarks,
    final_marks_obtained: finalMarks,
    final_percentage: finalPercentage,
    pending_written_count: pendingWrittenCount,
    evaluation_status: evaluationStatus,
    pass_status: passStatus,
    is_published: isPublished,
    evaluated_at: allReviewed ? new Date().toISOString() : null,
  };
}
