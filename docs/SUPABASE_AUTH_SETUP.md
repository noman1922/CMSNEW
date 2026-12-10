# Supabase Authentication Configuration Guide (ACI CareerEDGE)

Frontend changes alone do **not** switch Supabase from confirmation-link emails to six-digit OTP emails. Complete the steps below in your **Supabase Dashboard** so signup verification, OTP resend, Google OAuth, and password reset work end-to-end.

---

## 1. Enable Email Verification & Six-Digit OTP

1. Open your Supabase Dashboard → **Authentication → Providers → Email**.
2. Ensure **Enable Email provider** is **ON**.
3. Ensure **Confirm email** is **ON** (required so new signups are created unconfirmed and receive an OTP).
4. Set **Email OTP Expiration** to `600` seconds (10 minutes) and **Email OTP Length** to `6` digits (under **Authentication → Sign In / Providers → Email** or **Auth Settings** depending on dashboard version).

---

## 2. Update the "Confirm signup" Email Template to Use `{{ .Token }}`

By default, Supabase sends `{{ .ConfirmationURL }}` (a clickable link). Replace it with the 6-digit OTP token template:

1. Go to **Authentication → Email Templates → Confirm signup**.
2. Set **Subject heading** to:
   ```
   Your ACI CareerEDGE verification code: {{ .Token }}
   ```
3. Replace the **Message body** with the contents of `supabase/templates/confirmation.html` (which renders `{{ .Token }}` and intentionally omits `{{ .ConfirmationURL }}`).
4. Click **Save**.

> **How verification works in this app:**
> - Registration calls `supabase.auth.signUp({ email, password, options: { data: { full_name } } })` and redirects to `/verify-otp?email=...`.
> - `/verify-otp` posts the 6-digit code to `POST /api/auth/verify-otp`, which calls `supabase.auth.verifyOtp({ email, token, type: "signup" })` via a **stateless** Supabase client (`persistSession: false`), immediately revokes any transient session, and clears browser cookies.
> - The user is redirected to `/login?verified=1&email=...` and **must manually log in** with their email and password.
> - Resend Code calls `supabase.auth.resend({ type: "signup", email })` with a 60-second cooldown.

---

## 3. Update the "Reset Password" Email Template

1. Go to **Authentication → Email Templates → Reset Password**.
2. Set **Subject heading** to:
   ```
   Reset your ACI CareerEDGE password
   ```
3. Paste the contents of `supabase/templates/recovery.html` into **Message body** and click **Save**.
4. Ensure the app passes `redirectTo: "${origin}/auth/callback?next=/reset-password"` (already implemented in `src/app/forgot-password/page.tsx`).

---

## 4. Configure Site URL & Allowed Redirect URLs

Go to **Authentication → URL Configuration**:

- **Site URL**:
  - Local development: `http://localhost:3000`
  - Production: `https://your-production-domain.com`
- **Redirect URLs** (add all applicable origins):
  - `http://localhost:3000/auth/callback`
  - `http://localhost:3000/reset-password`
  - `https://your-production-domain.com/auth/callback`
  - `https://your-production-domain.com/reset-password`

---

## 5. Configure Google OAuth

### A. Google Cloud Console
1. Open [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services → Credentials**.
2. Create an **OAuth 2.0 Client ID** (Web application).
3. Under **Authorized JavaScript origins**, add:
   - `http://localhost:3000`
   - `https://your-production-domain.com`
4. Under **Authorized redirect URIs**, add your **Supabase Callback URL**:
   - `https://<YOUR_SUPABASE_PROJECT_REF>.supabase.co/auth/v1/callback`
5. Copy the **Client ID** and **Client Secret**.

### B. Supabase Dashboard
1. Go to **Authentication → Providers → Google**.
2. Toggle **Enable Sign in with Google** to **ON**.
3. Paste the Google **Client ID** and **Client Secret**.
4. Click **Save**.

> When a learner clicks **Continue with Google**, Supabase opens the official Google account selector (`prompt=select_account`), returns an authorization code to `/auth/callback`, exchanges it via `exchangeCodeForSession(code)`, validates/creates the learner `profiles` record (always defaulting to `student`), checks `is_active`, and redirects to `/student/dashboard` or `/admin/dashboard`.

---

## 6. Configure Custom SMTP (Recommended for Production)

Supabase's built-in email service is strictly rate-limited (typically 2 emails/hour) and intended only for initial development. For reliable 6-digit OTP and password reset delivery:

1. Go to **Project Settings → Authentication → SMTP Settings** (or **Authentication → Notifications / SMTP**).
2. Enable **Custom SMTP**.
3. Enter credentials from an enterprise email provider (e.g., Resend, Postmark, AWS SES, SendGrid, or Microsoft 365 SMTP Relay):
   - Sender email (e.g., `no-reply@your-domain.com`)
   - Sender name (`ACI CareerEDGE`)
   - SMTP Host, Port (`587` or `465`), Username, and Password
4. Adjust **Rate Limits** under **Authentication → Rate Limits** so legitimate users can resend OTPs after the 60-second UI cooldown without hitting the default 2-emails/hour cap.

---

## 7. Security Checklist

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are used in browser clients.
- `SUPABASE_SERVICE_ROLE_KEY` is strictly server-only (`src/lib/supabase/admin.ts`) and never imported in client code.
- `src/lib/supabase/middleware.ts` and `src/lib/auth.ts` verify `user.email_confirmed_at` and `profiles.is_active` before allowing access to `/student/*` or `/admin/*`.
- New registrations (email/OTP or Google OAuth) always receive the `student` role via PostgreSQL trigger (`handle_new_user`), and `guard_profile_updates()` prevents role self-escalation.
