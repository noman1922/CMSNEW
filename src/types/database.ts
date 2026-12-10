export type UserRole = "super_admin" | "admin" | "student";

export type CourseStatus = "draft" | "published" | "archived";
export type CourseVisibility = "public" | "enrolled_only";
export type EnrollmentStatus = "active" | "completed" | "dropped";
export type ModuleUnlockRule =
  | "always"
  | "previous_completed"
  | "assessment_passed"
  | "scheduled";
export type ResourceType =
  | "pdf"
  | "presentation"
  | "reading"
  | "document"
  | "link";
export type VideoProvider =
  | "supabase_storage"
  | "external_url"
  | "private_stream";
export type AssessmentType = "mcq" | "written" | "mixed";
export type ResultVisibility =
  | "immediate"
  | "after_review"
  | "manual_publish"
  | "hidden";
export type QuestionType =
  | "mcq"
  | "multiple_select"
  | "written"
  | "short_answer";
export type AttemptStatus =
  | "in_progress"
  | "submitted"
  | "timed_out"
  | "evaluated";
export type AnswerEvaluationStatus =
  | "auto_graded"
  | "pending_review"
  | "reviewed";
export type ResultEvaluationStatus =
  | "auto_graded"
  | "pending_review"
  | "evaluated";
export type PassStatus = "pass" | "fail" | "pending";
export type ModuleProgressStatus = "not_started" | "in_progress" | "completed";
export type NotificationType =
  | "enrollment"
  | "module"
  | "assessment"
  | "result"
  | "evaluation"
  | "course_update"
  | "registration"
  | "submission"
  | "system";

export interface Profile {
  id: string;
  role_id: string;
  role: UserRole;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  department: string | null;
  job_title: string | null;
  bio: string | null;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Course {
  id: string;
  title: string;
  slug: string;
  description: string;
  thumbnail_url: string | null;
  instructor_name: string;
  instructor_id: string | null;
  category: string | null;
  status: CourseStatus;
  visibility: CourseVisibility;
  sequential_modules: boolean;
  estimated_hours: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CourseEnrollment {
  id: string;
  course_id: string;
  user_id: string;
  status: EnrollmentStatus;
  enrolled_by: string | null;
  progress_percentage: number;
  enrolled_at: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Module {
  id: string;
  course_id: string;
  title: string;
  description: string;
  learning_objectives: string[];
  sort_order: number;
  is_published: boolean;
  unlock_rule: ModuleUnlockRule;
  unlock_date: string | null;
  estimated_minutes: number | null;
  created_at: string;
  updated_at: string;
}

export interface ModuleResource {
  id: string;
  module_id: string;
  title: string;
  description: string | null;
  resource_type: ResourceType;
  file_path: string | null;
  file_url: string | null;
  content_markdown: string | null;
  file_size_bytes: number | null;
  mime_type: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ModuleVideo {
  id: string;
  module_id: string;
  title: string;
  description: string | null;
  provider: VideoProvider;
  video_url: string | null;
  storage_path: string | null;
  private_asset_id: string | null;
  duration_seconds: number;
  thumbnail_url: string | null;
  is_required: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface VideoProgress {
  id: string;
  user_id: string;
  video_id: string;
  module_id: string;
  last_position_seconds: number;
  watched_seconds: number;
  duration_seconds: number;
  is_completed: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Assessment {
  id: string;
  course_id: string;
  module_id: string | null;
  title: string;
  description: string;
  instructions: string;
  assessment_type: AssessmentType;
  total_marks: number;
  pass_marks: number;
  duration_minutes: number;
  max_attempts: number;
  start_date: string | null;
  end_date: string | null;
  randomize_questions: boolean;
  randomize_options: boolean;
  negative_marking_enabled: boolean;
  is_published: boolean;
  result_visibility: ResultVisibility;
  results_published_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Question {
  id: string;
  assessment_id: string;
  question_type: QuestionType;
  question_text: string;
  explanation: string | null;
  marks: number;
  negative_marks: number;
  min_words: number | null;
  max_words: number | null;
  exact_match_answer: string | null;
  case_sensitive: boolean;
  auto_grade_short_answer: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
  options?: QuestionOption[];
}

export interface QuestionOption {
  id: string;
  question_id: string;
  option_text: string;
  is_correct: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface SanitizedQuestionOption {
  id: string;
  question_id: string;
  option_text: string;
  sort_order: number;
}

export interface SanitizedQuestion {
  id: string;
  assessment_id: string;
  question_type: QuestionType;
  question_text: string;
  marks: number;
  negative_marks: number;
  min_words: number | null;
  max_words: number | null;
  sort_order: number;
  options: SanitizedQuestionOption[];
}

export interface AssessmentAttempt {
  id: string;
  assessment_id: string;
  user_id: string;
  attempt_number: number;
  status: AttemptStatus;
  started_at: string;
  expires_at: string;
  submitted_at: string | null;
  question_order: string[];
  option_orders: Record<string, string[]>;
  created_at: string;
  updated_at: string;
}

export interface StudentAnswer {
  id: string;
  attempt_id: string;
  question_id: string;
  selected_option_ids: string[];
  text_answer: string | null;
  word_count: number;
  is_correct: boolean | null;
  auto_marks_awarded: number;
  final_marks_awarded: number;
  evaluation_status: AnswerEvaluationStatus;
  feedback: string | null;
  created_at: string;
  updated_at: string;
}

export interface AssessmentResult {
  id: string;
  attempt_id: string;
  assessment_id: string;
  user_id: string;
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
  created_at: string;
  updated_at: string;
}

export interface ManualEvaluation {
  id: string;
  attempt_id: string;
  answer_id: string;
  question_id: string;
  evaluator_id: string | null;
  marks_awarded: number;
  max_marks: number;
  feedback: string | null;
  evaluated_at: string;
  created_at: string;
  updated_at: string;
}

export interface ModuleProgress {
  id: string;
  user_id: string;
  course_id: string;
  module_id: string;
  status: ModuleProgressStatus;
  materials_viewed: string[];
  videos_completed: string[];
  assessment_completed: boolean;
  progress_percentage: number;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: NotificationType;
  link: string | null;
  is_read: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ActivityLog {
  id: string;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface SystemSetting {
  id: string;
  key: string;
  value: Record<string, unknown>;
  description: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}
