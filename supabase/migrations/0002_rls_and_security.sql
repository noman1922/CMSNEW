-- ============================================================================
-- ACI Learning & Assessment Management System
-- Migration 0002: Row Level Security (RLS), Privilege Guards, and Safe Views
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Helper Functions (SECURITY DEFINER to avoid RLS recursion)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT is_active FROM public.profiles WHERE id = auth.uid()), FALSE);
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role IN ('admin', 'super_admin') AND is_active = TRUE FROM public.profiles WHERE id = auth.uid()),
    FALSE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT role = 'super_admin' AND is_active = TRUE FROM public.profiles WHERE id = auth.uid()),
    FALSE
  );
$$;

-- ----------------------------------------------------------------------------
-- Guard Trigger: Prevent privilege escalation on profiles
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_profile_updates()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role TEXT;
BEGIN
  -- Allow service_role / postgres migrations (auth.uid() IS NULL)
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT role INTO v_caller_role FROM public.profiles WHERE id = auth.uid();

  -- Only super_admin may change role or role_id
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.role_id IS DISTINCT FROM OLD.role_id) THEN
    IF v_caller_role <> 'super_admin' THEN
      RAISE EXCEPTION 'Unauthorized: only super_admin can modify user roles.';
    END IF;
  END IF;

  -- Only admin or super_admin may change is_active
  IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    IF v_caller_role NOT IN ('admin', 'super_admin') THEN
      RAISE EXCEPTION 'Unauthorized: only administrators can activate or deactivate accounts.';
    END IF;
    -- Regular admin cannot deactivate a super_admin
    IF OLD.role = 'super_admin' AND v_caller_role <> 'super_admin' THEN
      RAISE EXCEPTION 'Unauthorized: cannot modify a super_admin account.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_updates ON public.profiles;
CREATE TRIGGER trg_guard_profile_updates
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_updates();

-- ----------------------------------------------------------------------------
-- Safe Student Views (strip answer keys & explanations; enforce invoker RLS)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.student_questions
WITH (security_invoker = true) AS
SELECT
  id,
  assessment_id,
  question_type,
  question_text,
  marks,
  negative_marks,
  min_words,
  max_words,
  sort_order
FROM public.questions;

CREATE OR REPLACE VIEW public.student_question_options
WITH (security_invoker = true) AS
SELECT
  id,
  question_id,
  option_text,
  sort_order
FROM public.question_options;

-- ----------------------------------------------------------------------------
-- Enable RLS on ALL tables
-- ----------------------------------------------------------------------------
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.module_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.module_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manual_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.module_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- Policies: roles
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "roles_read_authenticated" ON public.roles;
CREATE POLICY "roles_read_authenticated" ON public.roles
  FOR SELECT TO authenticated USING (TRUE);

DROP POLICY IF EXISTS "roles_manage_super_admin" ON public.roles;
CREATE POLICY "roles_manage_super_admin" ON public.roles
  FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- ----------------------------------------------------------------------------
-- Policies: profiles
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "profiles_update_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_update_own_or_admin" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: courses
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "courses_select_published_or_enrolled_or_admin" ON public.courses;
CREATE POLICY "courses_select_published_or_enrolled_or_admin" ON public.courses
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR (status = 'published' AND visibility = 'public')
    OR EXISTS (
      SELECT 1 FROM public.course_enrollments ce
      WHERE ce.course_id = courses.id AND ce.user_id = auth.uid() AND ce.status <> 'dropped'
    )
  );

DROP POLICY IF EXISTS "courses_manage_admin" ON public.courses;
CREATE POLICY "courses_manage_admin" ON public.courses
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: course_enrollments
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "enrollments_select_own_or_admin" ON public.course_enrollments;
CREATE POLICY "enrollments_select_own_or_admin" ON public.course_enrollments
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "enrollments_insert_self_public_or_admin" ON public.course_enrollments;
CREATE POLICY "enrollments_insert_self_public_or_admin" ON public.course_enrollments
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    OR (
      user_id = auth.uid()
      AND EXISTS (
        SELECT 1 FROM public.courses c
        WHERE c.id = course_id AND c.status = 'published' AND c.visibility = 'public'
      )
    )
  );

DROP POLICY IF EXISTS "enrollments_update_admin" ON public.course_enrollments;
CREATE POLICY "enrollments_update_admin" ON public.course_enrollments
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "enrollments_delete_admin" ON public.course_enrollments;
CREATE POLICY "enrollments_delete_admin" ON public.course_enrollments
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: modules
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "modules_select_enrolled_or_admin" ON public.modules;
CREATE POLICY "modules_select_enrolled_or_admin" ON public.modules
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR (
      is_published = TRUE
      AND EXISTS (
        SELECT 1 FROM public.course_enrollments ce
        WHERE ce.course_id = modules.course_id AND ce.user_id = auth.uid() AND ce.status <> 'dropped'
      )
    )
  );

DROP POLICY IF EXISTS "modules_manage_admin" ON public.modules;
CREATE POLICY "modules_manage_admin" ON public.modules
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: module_resources
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "resources_select_enrolled_or_admin" ON public.module_resources;
CREATE POLICY "resources_select_enrolled_or_admin" ON public.module_resources
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.modules m
      JOIN public.course_enrollments ce ON ce.course_id = m.course_id
      WHERE m.id = module_resources.module_id
        AND m.is_published = TRUE
        AND ce.user_id = auth.uid()
        AND ce.status <> 'dropped'
    )
  );

DROP POLICY IF EXISTS "resources_manage_admin" ON public.module_resources;
CREATE POLICY "resources_manage_admin" ON public.module_resources
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: module_videos
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "videos_select_enrolled_or_admin" ON public.module_videos;
CREATE POLICY "videos_select_enrolled_or_admin" ON public.module_videos
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.modules m
      JOIN public.course_enrollments ce ON ce.course_id = m.course_id
      WHERE m.id = module_videos.module_id
        AND m.is_published = TRUE
        AND ce.user_id = auth.uid()
        AND ce.status <> 'dropped'
    )
  );

DROP POLICY IF EXISTS "videos_manage_admin" ON public.module_videos;
CREATE POLICY "videos_manage_admin" ON public.module_videos
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: video_progress
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "video_progress_own_or_admin" ON public.video_progress;
CREATE POLICY "video_progress_own_or_admin" ON public.video_progress
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "video_progress_insert_own" ON public.video_progress;
CREATE POLICY "video_progress_insert_own" ON public.video_progress
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "video_progress_update_own" ON public.video_progress;
CREATE POLICY "video_progress_update_own" ON public.video_progress
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: assessments
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "assessments_select_enrolled_or_admin" ON public.assessments;
CREATE POLICY "assessments_select_enrolled_or_admin" ON public.assessments
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR (
      is_published = TRUE
      AND EXISTS (
        SELECT 1 FROM public.course_enrollments ce
        WHERE ce.course_id = assessments.course_id AND ce.user_id = auth.uid() AND ce.status <> 'dropped'
      )
    )
  );

DROP POLICY IF EXISTS "assessments_manage_admin" ON public.assessments;
CREATE POLICY "assessments_manage_admin" ON public.assessments
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: questions & question_options
-- CRITICAL SECURITY: Only admins can directly SELECT questions/question_options
-- (which hold exact_match_answer, explanation, and is_correct).
-- Students receive sanitized questions & options exclusively through the
-- server-side assessment API after enrollment & attempt verification.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "questions_admin_only" ON public.questions;
CREATE POLICY "questions_admin_only" ON public.questions
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "question_options_admin_only" ON public.question_options;
CREATE POLICY "question_options_admin_only" ON public.question_options
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: assessment_attempts
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "attempts_select_own_or_admin" ON public.assessment_attempts;
CREATE POLICY "attempts_select_own_or_admin" ON public.assessment_attempts
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "attempts_manage_admin" ON public.assessment_attempts;
CREATE POLICY "attempts_manage_admin" ON public.assessment_attempts
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: student_answers
-- Students can view their own answers; writes occur via server-side API.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "student_answers_select_own_or_admin" ON public.student_answers;
CREATE POLICY "student_answers_select_own_or_admin" ON public.student_answers
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.assessment_attempts aa
      WHERE aa.id = student_answers.attempt_id AND aa.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "student_answers_manage_admin" ON public.student_answers;
CREATE POLICY "student_answers_manage_admin" ON public.student_answers
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: assessment_results
-- Students can ONLY read their own published results; never modify them.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "results_select_own_published_or_admin" ON public.assessment_results;
CREATE POLICY "results_select_own_published_or_admin" ON public.assessment_results
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR (user_id = auth.uid() AND is_published = TRUE)
  );

DROP POLICY IF EXISTS "results_manage_admin" ON public.assessment_results;
CREATE POLICY "results_manage_admin" ON public.assessment_results
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: manual_evaluations
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "manual_evaluations_select_own_or_admin" ON public.manual_evaluations;
CREATE POLICY "manual_evaluations_select_own_or_admin" ON public.manual_evaluations
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.assessment_attempts aa
      JOIN public.assessment_results ar ON ar.attempt_id = aa.id
      WHERE aa.id = manual_evaluations.attempt_id
        AND aa.user_id = auth.uid()
        AND ar.is_published = TRUE
    )
  );

DROP POLICY IF EXISTS "manual_evaluations_manage_admin" ON public.manual_evaluations;
CREATE POLICY "manual_evaluations_manage_admin" ON public.manual_evaluations
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: module_progress
-- Students can read their own progress; writes occur exclusively via
-- server-side progress actions/APIs to prevent completion tampering.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "module_progress_select_own_or_admin" ON public.module_progress;
CREATE POLICY "module_progress_select_own_or_admin" ON public.module_progress
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "module_progress_manage_admin" ON public.module_progress;
CREATE POLICY "module_progress_manage_admin" ON public.module_progress
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: notifications
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own" ON public.notifications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own" ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "notifications_manage_admin" ON public.notifications;
CREATE POLICY "notifications_manage_admin" ON public.notifications
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: activity_logs
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "activity_logs_select_own_or_admin" ON public.activity_logs;
CREATE POLICY "activity_logs_select_own_or_admin" ON public.activity_logs
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "activity_logs_insert_authenticated" ON public.activity_logs;
CREATE POLICY "activity_logs_insert_authenticated" ON public.activity_logs
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- ----------------------------------------------------------------------------
-- Policies: system_settings
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "system_settings_select_authenticated" ON public.system_settings;
CREATE POLICY "system_settings_select_authenticated" ON public.system_settings
  FOR SELECT TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "system_settings_manage_super_admin" ON public.system_settings;
CREATE POLICY "system_settings_manage_super_admin" ON public.system_settings
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());
