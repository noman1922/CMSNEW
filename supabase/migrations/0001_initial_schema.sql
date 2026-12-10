-- ============================================================================
-- ACI Learning & Assessment Management System
-- Migration 0001: Core Relational Schema, Constraints, Indexes, and Triggers
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- Shared updated_at trigger function
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. roles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE CHECK (name IN ('super_admin', 'admin', 'student')),
  display_name TEXT NOT NULL,
  description TEXT,
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_roles_updated_at ON public.roles;
CREATE TRIGGER trg_roles_updated_at
  BEFORE UPDATE ON public.roles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Seed baseline roles immediately so foreign keys work
INSERT INTO public.roles (name, display_name, description, permissions)
VALUES
  ('super_admin', 'Super Admin', 'Full system access including administrator management and system configuration.', '{"all": true}'::jsonb),
  ('admin', 'Admin', 'Manage learners, courses, modules, assessments, evaluations, and reports.', '{"users": true, "courses": true, "modules": true, "assessments": true, "evaluations": true, "reports": true}'::jsonb),
  ('student', 'Student', 'Access enrolled courses, study materials, recorded videos, and complete assessments.', '{"learn": true, "assess": true}'::jsonb)
ON CONFLICT (name) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. profiles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id),
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('super_admin', 'admin', 'student')),
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  avatar_url TEXT,
  department TEXT,
  job_title TEXT,
  bio TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_is_active ON public.profiles(is_active);
CREATE INDEX IF NOT EXISTS idx_profiles_created_at ON public.profiles(created_at DESC);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Sync role_id <-> role name on profiles
CREATE OR REPLACE FUNCTION public.sync_profile_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role_id UUID;
BEGIN
  SELECT id INTO v_role_id FROM public.roles WHERE name = NEW.role;
  IF v_role_id IS NULL THEN
    RAISE EXCEPTION 'Invalid role: %', NEW.role;
  END IF;
  NEW.role_id = v_role_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_sync_role ON public.profiles;
CREATE TRIGGER trg_profiles_sync_role
  BEFORE INSERT OR UPDATE OF role ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_role();

-- Auto-create profile on Supabase Auth signup.
-- SECURITY: Always assigns 'student' role regardless of any client metadata.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_student_role_id UUID;
  v_full_name TEXT;
  v_phone TEXT;
  v_avatar TEXT;
BEGIN
  SELECT id INTO v_student_role_id FROM public.roles WHERE name = 'student';

  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'name'), ''),
    SPLIT_PART(NEW.email, '@', 1)
  );
  v_phone := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'phone'), '');
  v_avatar := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'avatar_url'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'picture'), '')
  );

  INSERT INTO public.profiles (id, role_id, role, full_name, email, phone, avatar_url, is_active)
  VALUES (
    NEW.id,
    v_student_role_id,
    'student',
    v_full_name,
    LOWER(NEW.email),
    v_phone,
    v_avatar,
    TRUE
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = CASE WHEN public.profiles.full_name = '' THEN EXCLUDED.full_name ELSE public.profiles.full_name END,
        avatar_url = COALESCE(public.profiles.avatar_url, EXCLUDED.avatar_url),
        updated_at = NOW();

  -- Notify active admins of new registration (non-blocking)
  BEGIN
    INSERT INTO public.notifications (user_id, title, message, type, link, metadata)
    SELECT
      p.id,
      'New Learner Registered',
      v_full_name || ' (' || LOWER(NEW.email) || ') created a new learner account.',
      'registration',
      '/admin/users/' || NEW.id::text,
      jsonb_build_object('student_id', NEW.id, 'email', LOWER(NEW.email))
    FROM public.profiles p
    WHERE p.role IN ('admin', 'super_admin') AND p.is_active = TRUE;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 3. courses
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT,
  instructor_name TEXT NOT NULL DEFAULT 'ACI Faculty',
  instructor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  category TEXT DEFAULT 'General',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  visibility TEXT NOT NULL DEFAULT 'enrolled_only' CHECK (visibility IN ('public', 'enrolled_only')),
  sequential_modules BOOLEAN NOT NULL DEFAULT FALSE,
  estimated_hours NUMERIC(5,2) DEFAULT 0,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_courses_status ON public.courses(status);
CREATE INDEX IF NOT EXISTS idx_courses_visibility ON public.courses(visibility);
CREATE INDEX IF NOT EXISTS idx_courses_created_at ON public.courses(created_at DESC);

DROP TRIGGER IF EXISTS trg_courses_updated_at ON public.courses;
CREATE TRIGGER trg_courses_updated_at
  BEFORE UPDATE ON public.courses
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 4. course_enrollments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.course_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'dropped')),
  enrolled_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  progress_percentage NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (progress_percentage >= 0 AND progress_percentage <= 100),
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(course_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_enrollments_user ON public.course_enrollments(user_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_course ON public.course_enrollments(course_id);

DROP TRIGGER IF EXISTS trg_course_enrollments_updated_at ON public.course_enrollments;
CREATE TRIGGER trg_course_enrollments_updated_at
  BEFORE UPDATE ON public.course_enrollments
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 5. modules
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.modules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  learning_objectives TEXT[] NOT NULL DEFAULT '{}',
  sort_order INTEGER NOT NULL DEFAULT 1,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  unlock_rule TEXT NOT NULL DEFAULT 'always' CHECK (unlock_rule IN ('always', 'previous_completed', 'assessment_passed', 'scheduled')),
  unlock_date TIMESTAMPTZ,
  estimated_minutes INTEGER DEFAULT 30,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_modules_course_order ON public.modules(course_id, sort_order);

DROP TRIGGER IF EXISTS trg_modules_updated_at ON public.modules;
CREATE TRIGGER trg_modules_updated_at
  BEFORE UPDATE ON public.modules
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 6. module_resources
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.module_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id UUID NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  resource_type TEXT NOT NULL DEFAULT 'pdf' CHECK (resource_type IN ('pdf', 'presentation', 'reading', 'document', 'link')),
  file_path TEXT,
  file_url TEXT,
  content_markdown TEXT,
  file_size_bytes BIGINT,
  mime_type TEXT,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_module_resources_module ON public.module_resources(module_id, sort_order);

DROP TRIGGER IF EXISTS trg_module_resources_updated_at ON public.module_resources;
CREATE TRIGGER trg_module_resources_updated_at
  BEFORE UPDATE ON public.module_resources
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 7. module_videos & video_progress
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.module_videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id UUID NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  provider TEXT NOT NULL DEFAULT 'external_url' CHECK (provider IN ('supabase_storage', 'external_url', 'private_stream')),
  video_url TEXT,
  storage_path TEXT,
  private_asset_id TEXT,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  thumbnail_url TEXT,
  is_required BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_module_videos_module ON public.module_videos(module_id, sort_order);

DROP TRIGGER IF EXISTS trg_module_videos_updated_at ON public.module_videos;
CREATE TRIGGER trg_module_videos_updated_at
  BEFORE UPDATE ON public.module_videos
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TABLE IF NOT EXISTS public.video_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  video_id UUID NOT NULL REFERENCES public.module_videos(id) ON DELETE CASCADE,
  module_id UUID NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  last_position_seconds NUMERIC(10,2) NOT NULL DEFAULT 0,
  watched_seconds NUMERIC(10,2) NOT NULL DEFAULT 0,
  duration_seconds NUMERIC(10,2) NOT NULL DEFAULT 0,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, video_id)
);

CREATE INDEX IF NOT EXISTS idx_video_progress_user_module ON public.video_progress(user_id, module_id);

DROP TRIGGER IF EXISTS trg_video_progress_updated_at ON public.video_progress;
CREATE TRIGGER trg_video_progress_updated_at
  BEFORE UPDATE ON public.video_progress
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 8. assessments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  module_id UUID REFERENCES public.modules(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  instructions TEXT NOT NULL DEFAULT 'Read each question carefully. Your answers are saved automatically. Submit before the timer expires.',
  assessment_type TEXT NOT NULL DEFAULT 'mixed' CHECK (assessment_type IN ('mcq', 'written', 'mixed')),
  total_marks NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (total_marks >= 0),
  pass_marks NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (pass_marks >= 0),
  duration_minutes INTEGER NOT NULL DEFAULT 30 CHECK (duration_minutes > 0),
  max_attempts INTEGER NOT NULL DEFAULT 1 CHECK (max_attempts > 0),
  start_date TIMESTAMPTZ,
  end_date TIMESTAMPTZ,
  randomize_questions BOOLEAN NOT NULL DEFAULT FALSE,
  randomize_options BOOLEAN NOT NULL DEFAULT FALSE,
  negative_marking_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  result_visibility TEXT NOT NULL DEFAULT 'immediate' CHECK (result_visibility IN ('immediate', 'after_review', 'manual_publish', 'hidden')),
  results_published_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_date IS NULL OR start_date IS NULL OR end_date > start_date)
);

CREATE INDEX IF NOT EXISTS idx_assessments_course ON public.assessments(course_id);
CREATE INDEX IF NOT EXISTS idx_assessments_module ON public.assessments(module_id);
CREATE INDEX IF NOT EXISTS idx_assessments_published ON public.assessments(is_published);

DROP TRIGGER IF EXISTS trg_assessments_updated_at ON public.assessments;
CREATE TRIGGER trg_assessments_updated_at
  BEFORE UPDATE ON public.assessments
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 9. questions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  question_type TEXT NOT NULL CHECK (question_type IN ('mcq', 'multiple_select', 'written', 'short_answer')),
  question_text TEXT NOT NULL,
  explanation TEXT,
  marks NUMERIC(8,2) NOT NULL DEFAULT 1 CHECK (marks > 0),
  negative_marks NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (negative_marks >= 0),
  min_words INTEGER CHECK (min_words IS NULL OR min_words >= 0),
  max_words INTEGER CHECK (max_words IS NULL OR max_words > 0),
  exact_match_answer TEXT,
  case_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
  auto_grade_short_answer BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_questions_assessment ON public.questions(assessment_id, sort_order);

DROP TRIGGER IF EXISTS trg_questions_updated_at ON public.questions;
CREATE TRIGGER trg_questions_updated_at
  BEFORE UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 10. question_options
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.question_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  option_text TEXT NOT NULL,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_question_options_question ON public.question_options(question_id, sort_order);

DROP TRIGGER IF EXISTS trg_question_options_updated_at ON public.question_options;
CREATE TRIGGER trg_question_options_updated_at
  BEFORE UPDATE ON public.question_options
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 11. assessment_attempts
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.assessment_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attempt_number INTEGER NOT NULL DEFAULT 1 CHECK (attempt_number > 0),
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'timed_out', 'evaluated')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  submitted_at TIMESTAMPTZ,
  question_order UUID[] NOT NULL DEFAULT '{}',
  option_orders JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(assessment_id, user_id, attempt_number)
);

CREATE INDEX IF NOT EXISTS idx_attempts_assessment_user ON public.assessment_attempts(assessment_id, user_id);
CREATE INDEX IF NOT EXISTS idx_attempts_user ON public.assessment_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_attempts_status ON public.assessment_attempts(status);
CREATE INDEX IF NOT EXISTS idx_attempts_submitted_at ON public.assessment_attempts(submitted_at DESC);

DROP TRIGGER IF EXISTS trg_assessment_attempts_updated_at ON public.assessment_attempts;
CREATE TRIGGER trg_assessment_attempts_updated_at
  BEFORE UPDATE ON public.assessment_attempts
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 12. student_answers
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES public.assessment_attempts(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  selected_option_ids UUID[] NOT NULL DEFAULT '{}',
  text_answer TEXT,
  word_count INTEGER NOT NULL DEFAULT 0,
  is_correct BOOLEAN,
  auto_marks_awarded NUMERIC(8,2) NOT NULL DEFAULT 0,
  final_marks_awarded NUMERIC(8,2) NOT NULL DEFAULT 0,
  evaluation_status TEXT NOT NULL DEFAULT 'pending_review' CHECK (evaluation_status IN ('auto_graded', 'pending_review', 'reviewed')),
  feedback TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(attempt_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_student_answers_attempt ON public.student_answers(attempt_id);
CREATE INDEX IF NOT EXISTS idx_student_answers_status ON public.student_answers(evaluation_status);

DROP TRIGGER IF EXISTS trg_student_answers_updated_at ON public.student_answers;
CREATE TRIGGER trg_student_answers_updated_at
  BEFORE UPDATE ON public.student_answers
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 13. assessment_results
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.assessment_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL UNIQUE REFERENCES public.assessment_attempts(id) ON DELETE CASCADE,
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  total_marks NUMERIC(8,2) NOT NULL DEFAULT 0,
  objective_total_marks NUMERIC(8,2) NOT NULL DEFAULT 0,
  written_total_marks NUMERIC(8,2) NOT NULL DEFAULT 0,
  objective_marks_obtained NUMERIC(8,2) NOT NULL DEFAULT 0,
  written_marks_obtained NUMERIC(8,2) NOT NULL DEFAULT 0,
  final_marks_obtained NUMERIC(8,2) NOT NULL DEFAULT 0,
  objective_percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
  final_percentage NUMERIC(5,2),
  correct_count INTEGER NOT NULL DEFAULT 0,
  incorrect_count INTEGER NOT NULL DEFAULT 0,
  unanswered_count INTEGER NOT NULL DEFAULT 0,
  pending_written_count INTEGER NOT NULL DEFAULT 0,
  evaluation_status TEXT NOT NULL DEFAULT 'auto_graded' CHECK (evaluation_status IN ('auto_graded', 'pending_review', 'evaluated')),
  pass_status TEXT NOT NULL DEFAULT 'pending' CHECK (pass_status IN ('pass', 'fail', 'pending')),
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  evaluated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_results_user ON public.assessment_results(user_id);
CREATE INDEX IF NOT EXISTS idx_results_assessment ON public.assessment_results(assessment_id);
CREATE INDEX IF NOT EXISTS idx_results_eval_status ON public.assessment_results(evaluation_status);
CREATE INDEX IF NOT EXISTS idx_results_created_at ON public.assessment_results(created_at DESC);

DROP TRIGGER IF EXISTS trg_assessment_results_updated_at ON public.assessment_results;
CREATE TRIGGER trg_assessment_results_updated_at
  BEFORE UPDATE ON public.assessment_results
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 14. manual_evaluations
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.manual_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES public.assessment_attempts(id) ON DELETE CASCADE,
  answer_id UUID NOT NULL UNIQUE REFERENCES public.student_answers(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  evaluator_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  marks_awarded NUMERIC(8,2) NOT NULL CHECK (marks_awarded >= 0),
  max_marks NUMERIC(8,2) NOT NULL CHECK (max_marks > 0),
  feedback TEXT,
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (marks_awarded <= max_marks)
);

CREATE INDEX IF NOT EXISTS idx_manual_evaluations_attempt ON public.manual_evaluations(attempt_id);
CREATE INDEX IF NOT EXISTS idx_manual_evaluations_evaluator ON public.manual_evaluations(evaluator_id);

DROP TRIGGER IF EXISTS trg_manual_evaluations_updated_at ON public.manual_evaluations;
CREATE TRIGGER trg_manual_evaluations_updated_at
  BEFORE UPDATE ON public.manual_evaluations
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 15. module_progress
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.module_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  module_id UUID NOT NULL REFERENCES public.modules(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed')),
  materials_viewed UUID[] NOT NULL DEFAULT '{}',
  videos_completed UUID[] NOT NULL DEFAULT '{}',
  assessment_completed BOOLEAN NOT NULL DEFAULT FALSE,
  progress_percentage NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (progress_percentage >= 0 AND progress_percentage <= 100),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, module_id)
);

CREATE INDEX IF NOT EXISTS idx_module_progress_user_course ON public.module_progress(user_id, course_id);

DROP TRIGGER IF EXISTS trg_module_progress_updated_at ON public.module_progress;
CREATE TRIGGER trg_module_progress_updated_at
  BEFORE UPDATE ON public.module_progress
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 16. notifications
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'system' CHECK (
    type IN (
      'enrollment', 'module', 'assessment', 'result', 'evaluation',
      'course_update', 'registration', 'submission', 'system'
    )
  ),
  link TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read, created_at DESC);

DROP TRIGGER IF EXISTS trg_notifications_updated_at ON public.notifications;
CREATE TRIGGER trg_notifications_updated_at
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 17. activity_logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_user ON public.activity_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_entity ON public.activity_logs(entity_type, entity_id);

DROP TRIGGER IF EXISTS trg_activity_logs_updated_at ON public.activity_logs;
CREATE TRIGGER trg_activity_logs_updated_at
  BEFORE UPDATE ON public.activity_logs
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 18. system_settings
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.system_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  description TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- Backfill profiles for any auth.users accounts created prior to migration
-- (always assigns default 'student' role)
-- ----------------------------------------------------------------------------
INSERT INTO public.profiles (id, role_id, role, full_name, email, avatar_url, is_active)
SELECT
  u.id,
  r.id,
  'student',
  COALESCE(
    NULLIF(TRIM(u.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(TRIM(u.raw_user_meta_data ->> 'name'), ''),
    SPLIT_PART(u.email, '@', 1)
  ),
  LOWER(u.email),
  COALESCE(
    NULLIF(TRIM(u.raw_user_meta_data ->> 'avatar_url'), ''),
    NULLIF(TRIM(u.raw_user_meta_data ->> 'picture'), '')
  ),
  TRUE
FROM auth.users u
CROSS JOIN public.roles r
WHERE r.name = 'student'
  AND u.email IS NOT NULL
ON CONFLICT (id) DO NOTHING;

DROP TRIGGER IF EXISTS trg_system_settings_updated_at ON public.system_settings;
CREATE TRIGGER trg_system_settings_updated_at
  BEFORE UPDATE ON public.system_settings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
