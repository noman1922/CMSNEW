import { createClient } from "@supabase/supabase-js";

/**
 * Service-role Supabase client for privileged server-side operations:
 * - Reading answer keys for automatic grading (never exposed to browser)
 * - Writing assessment_results and student_answers during server-side grading
 * - Creating signed storage URLs after verifying enrollment
 * - Writing notifications and activity logs across users
 *
 * NEVER import this file in Client Components.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables."
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
