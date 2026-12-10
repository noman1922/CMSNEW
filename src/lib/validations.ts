import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  remember: z.boolean().optional(),
});

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(120, "Full name must be under 120 characters."),
    email: z.string().trim().email("Please enter a valid email address."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[a-z]/, "Include at least one lowercase letter.")
      .regex(/[0-9]/, "Include at least one number."),
    confirmPassword: z.string(),
    acceptTerms: z.boolean().refine((val) => val === true, {
      message: "You must accept the terms of use to create an account.",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const otpVerifySchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  token: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Please enter the complete 6-digit verification code."),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[a-z]/, "Include at least one lowercase letter.")
      .regex(/[0-9]/, "Include at least one number."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

export const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required.").max(120),
  phone: z.string().trim().max(30).optional().nullable(),
  department: z.string().trim().max(100).optional().nullable(),
  job_title: z.string().trim().max(100).optional().nullable(),
  bio: z.string().trim().max(500).optional().nullable(),
});

export const courseSchema = z.object({
  title: z.string().trim().min(3, "Course title must be at least 3 characters.").max(180),
  description: z.string().trim().min(10, "Provide a concise course description.").max(4000),
  instructor_name: z.string().trim().min(2, "Instructor name is required.").max(120),
  category: z.string().trim().max(80).optional().default("General"),
  thumbnail_url: z.string().trim().optional().nullable(),
  status: z.enum(["draft", "published", "archived"]).default("draft"),
  visibility: z.enum(["public", "enrolled_only"]).default("enrolled_only"),
  sequential_modules: z.boolean().default(false),
  estimated_hours: z.coerce.number().min(0).max(500).default(0),
});

export const moduleSchema = z.object({
  course_id: z.string().uuid("Select a valid course."),
  title: z.string().trim().min(3, "Module title must be at least 3 characters.").max(180),
  description: z.string().trim().max(4000).default(""),
  learning_objectives: z.array(z.string().trim().min(1)).default([]),
  sort_order: z.coerce.number().int().min(1).default(1),
  is_published: z.boolean().default(false),
  unlock_rule: z
    .enum(["always", "previous_completed", "assessment_passed", "scheduled"])
    .default("always"),
  unlock_date: z.string().optional().nullable(),
  estimated_minutes: z.coerce.number().int().min(1).max(600).default(30),
});

export const resourceSchema = z.object({
  module_id: z.string().uuid(),
  title: z.string().trim().min(2, "Resource title is required.").max(180),
  description: z.string().trim().max(1000).optional().nullable(),
  resource_type: z.enum(["pdf", "presentation", "reading", "document", "link"]),
  file_path: z.string().optional().nullable(),
  file_url: z.string().optional().nullable(),
  content_markdown: z.string().optional().nullable(),
  file_size_bytes: z.number().optional().nullable(),
  mime_type: z.string().optional().nullable(),
  sort_order: z.coerce.number().int().min(1).default(1),
});

export const videoSchema = z.object({
  module_id: z.string().uuid(),
  title: z.string().trim().min(2, "Video title is required.").max(180),
  description: z.string().trim().max(1000).optional().nullable(),
  provider: z.enum(["supabase_storage", "external_url", "private_stream"]),
  video_url: z.string().optional().nullable(),
  storage_path: z.string().optional().nullable(),
  private_asset_id: z.string().optional().nullable(),
  duration_seconds: z.coerce.number().int().min(0).default(0),
  is_required: z.boolean().default(true),
  sort_order: z.coerce.number().int().min(1).default(1),
});

export const assessmentSchema = z.object({
  course_id: z.string().uuid("Select a valid course."),
  module_id: z.string().uuid().optional().nullable().or(z.literal("")),
  title: z.string().trim().min(3, "Assessment title is required.").max(200),
  description: z.string().trim().max(2000).default(""),
  instructions: z.string().trim().max(4000).default(""),
  assessment_type: z.enum(["mcq", "written", "mixed"]).default("mixed"),
  pass_marks: z.coerce.number().min(0).default(0),
  duration_minutes: z.coerce.number().int().min(1).max(480).default(30),
  max_attempts: z.coerce.number().int().min(1).max(20).default(1),
  start_date: z.string().optional().nullable(),
  end_date: z.string().optional().nullable(),
  randomize_questions: z.boolean().default(false),
  randomize_options: z.boolean().default(false),
  negative_marking_enabled: z.boolean().default(false),
  is_published: z.boolean().default(false),
  result_visibility: z
    .enum(["immediate", "after_review", "manual_publish", "hidden"])
    .default("immediate"),
});

export const questionOptionInputSchema = z.object({
  id: z.string().uuid().optional(),
  option_text: z.string().trim().min(1, "Option text cannot be empty."),
  is_correct: z.boolean().default(false),
  sort_order: z.number().int().min(1).default(1),
});

export const questionSchema = z.object({
  assessment_id: z.string().uuid(),
  question_type: z.enum(["mcq", "multiple_select", "written", "short_answer"]),
  question_text: z.string().trim().min(3, "Question text is required."),
  explanation: z.string().trim().optional().nullable(),
  marks: z.coerce.number().positive("Marks must be greater than 0."),
  negative_marks: z.coerce.number().min(0).default(0),
  min_words: z.coerce.number().int().min(0).optional().nullable(),
  max_words: z.coerce.number().int().min(1).optional().nullable(),
  exact_match_answer: z.string().trim().optional().nullable(),
  case_sensitive: z.boolean().default(false),
  auto_grade_short_answer: z.boolean().default(false),
  sort_order: z.coerce.number().int().min(1).default(1),
  options: z.array(questionOptionInputSchema).default([]),
});

export const saveAnswerSchema = z.object({
  attempt_id: z.string().uuid(),
  question_id: z.string().uuid(),
  selected_option_ids: z.array(z.string().uuid()).default([]),
  text_answer: z.string().optional().nullable(),
});

export const submitAssessmentSchema = z.object({
  attempt_id: z.string().uuid(),
  answers: z
    .array(
      z.object({
        question_id: z.string().uuid(),
        selected_option_ids: z.array(z.string().uuid()).default([]),
        text_answer: z.string().optional().nullable(),
      })
    )
    .optional(),
  timed_out: z.boolean().optional().default(false),
});

export const manualEvaluationSchema = z.object({
  evaluations: z
    .array(
      z.object({
        answer_id: z.string().uuid(),
        question_id: z.string().uuid(),
        marks_awarded: z.coerce.number().min(0),
        feedback: z.string().trim().max(3000).optional().nullable(),
      })
    )
    .min(1),
});

export const videoProgressSchema = z.object({
  module_id: z.string().uuid(),
  last_position_seconds: z.number().min(0),
  watched_seconds: z.number().min(0),
  duration_seconds: z.number().min(0),
  is_completed: z.boolean().optional(),
});
