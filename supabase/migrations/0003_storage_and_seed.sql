-- ============================================================================
-- ACI Learning & Assessment Management System
-- Migration 0003: Supabase Storage Buckets, Storage Policies, and Default Settings
-- ============================================================================

-- Create storage buckets (private by default for learning resources & videos;
-- public for course thumbnails & user avatars)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('course-thumbnails', 'course-thumbnails', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', TRUE, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('module-resources', 'module-resources', FALSE, 52428800, ARRAY[
    'application/pdf',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/markdown'
  ]),
  ('module-videos', 'module-videos', FALSE, 524288000, ARRAY['video/mp4', 'video/webm', 'video/quicktime'])
ON CONFLICT (id) DO NOTHING;

-- Storage RLS Policies
DROP POLICY IF EXISTS "course_thumbnails_public_read" ON storage.objects;
CREATE POLICY "course_thumbnails_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'course-thumbnails');

DROP POLICY IF EXISTS "course_thumbnails_admin_write" ON storage.objects;
CREATE POLICY "course_thumbnails_admin_write"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'course-thumbnails' AND public.is_admin())
  WITH CHECK (bucket_id = 'course-thumbnails' AND public.is_admin());

DROP POLICY IF EXISTS "avatars_public_read" ON storage.objects;
CREATE POLICY "avatars_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars_own_write" ON storage.objects;
CREATE POLICY "avatars_own_write"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "module_resources_auth_read" ON storage.objects;
CREATE POLICY "module_resources_auth_read"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'module-resources' AND public.is_active_user());

DROP POLICY IF EXISTS "module_resources_admin_write" ON storage.objects;
CREATE POLICY "module_resources_admin_write"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'module-resources' AND public.is_admin())
  WITH CHECK (bucket_id = 'module-resources' AND public.is_admin());

DROP POLICY IF EXISTS "module_videos_auth_read" ON storage.objects;
CREATE POLICY "module_videos_auth_read"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'module-videos' AND public.is_active_user());

DROP POLICY IF EXISTS "module_videos_admin_write" ON storage.objects;
CREATE POLICY "module_videos_admin_write"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'module-videos' AND public.is_admin())
  WITH CHECK (bucket_id = 'module-videos' AND public.is_admin());

-- Default System Settings
INSERT INTO public.system_settings (key, value, description)
VALUES
  ('platform', '{"name": "ACI Learning & Assessment", "organization": "ACI Limited", "supportEmail": "learning@aci.local"}'::jsonb, 'Platform identity and contact information'),
  ('registration', '{"allowSelfRegistration": true, "allowGoogleOAuth": true, "requireEmailVerification": false}'::jsonb, 'Self-service learner registration and OAuth configuration'),
  ('video_hosting', '{"defaultProvider": "supabase_storage", "privateServerBaseUrl": "", "signedUrlTtlSeconds": 3600}'::jsonb, 'Video delivery and internal private video server settings'),
  ('assessments', '{"defaultDurationMinutes": 30, "defaultMaxAttempts": 1, "autoSaveIntervalSeconds": 15}'::jsonb, 'Default assessment engine parameters')
ON CONFLICT (key) DO NOTHING;

-- Helper note: To promote your initial Super Admin after signing up, run:
-- UPDATE public.profiles SET role = 'super_admin' WHERE email = 'your-admin@example.com';
