import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  PlayCircle,
} from "lucide-react";
import { getSessionProfile } from "@/lib/auth";
import { BrandMark } from "@/components/navigation/brand-mark";
import { Button } from "@/components/ui/button";

const capabilities = [
  {
    icon: BookOpen,
    title: "Structured Learning Modules",
    description:
      "Follow course curricula organized into sequential modules with reading documents, presentations, and clear learning objectives.",
  },
  {
    icon: PlayCircle,
    title: "Recorded Video Lessons",
    description:
      "Watch session recordings directly inside each module with playback resume and lesson completion tracking.",
  },
  {
    icon: ClipboardCheck,
    title: "Interactive Assessments",
    description:
      "Complete timed single-choice MCQ, multiple-select, short-answer, and written assessments in a focused exam workspace.",
  },
  {
    icon: FileCheck2,
    title: "Automatic Results",
    description:
      "Objective responses are evaluated immediately on submission, while written answers follow structured instructor review.",
  },
  {
    icon: BarChart3,
    title: "Learning Progress Tracking",
    description:
      "Monitor completed modules, enrolled course progress, and historical assessment outcomes from a single dashboard.",
  },
];

const steps = [
  {
    num: "01",
    title: "Create Your Account",
    description: "Register with your email and verify via six-digit code or sign in with Google.",
  },
  {
    num: "02",
    title: "Access Your Assigned Courses",
    description: "Open courses assigned by your organization or enroll in available programs.",
  },
  {
    num: "03",
    title: "Complete Learning Modules",
    description: "Study PDFs, presentations, and recorded sessions at your own pace.",
  },
  {
    num: "04",
    title: "Take Assessments",
    description: "Submit MCQ and written evaluations within configured attempt and time rules.",
  },
  {
    num: "05",
    title: "Track Your Results",
    description: "Review objective scores, evaluator feedback, and verified completion status.",
  },
];

export default async function HomePage() {
  const session = await getSessionProfile();
  const dashboardHref =
    session?.profile.role === "admin" || session?.profile.role === "super_admin"
      ? "/admin/dashboard"
      : "/student/dashboard";

  return (
    <div className="min-h-screen flex flex-col bg-[#0B1F2A] text-white">
      {/* Charcoal Top Navigation */}
      <header className="sticky top-0 z-30 h-14 border-b border-[#2E2E2E] bg-[#202020]">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandMark href="/" subtitle="Learning & Assessment" />

          <div className="flex items-center gap-2.5">
            {session ? (
              <Button size="sm" asChild>
                <Link href={dashboardHref}>
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button size="sm" asChild>
                  <Link href="/register">Create Account</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="relative flex-1">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[520px] aci-atmosphere"
        />

        {/* Hero Section */}
        <section className="relative border-b border-[#1A3545]">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 rounded border border-[#254457] bg-[#0D2635] px-2.5 py-1 text-xs font-medium text-[#B8C4CC]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#B44BD6]" />
                ACI CareerEDGE Platform
              </div>

              <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
                Learn. Assess. Grow.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[#B8C4CC]">
                A structured learning and assessment platform designed to help
                learners develop skills, complete training, and measure their
                progress.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {session ? (
                  <Button size="lg" asChild>
                    <Link href={dashboardHref}>
                      Go to Dashboard
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                ) : (
                  <>
                    <Button size="lg" asChild>
                      <Link href="/register">
                        Get Started
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                    <Button size="lg" variant="outline" asChild>
                      <Link href="/login">Sign In</Link>
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* Clean Structural Learning & Assessment Schematic */}
            <div className="lg:col-span-5">
              <div className="rounded-md border border-[#254457] bg-[#0D2635] shadow-[0_12px_32px_rgba(0,0,0,0.3)] overflow-hidden">
                <div className="h-[2px] w-full aci-hairline-top" />
                <div className="border-b border-[#1A3545] px-5 py-3.5 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#B8C4CC]">
                    Learning &amp; Assessment Flow
                  </span>
                  <span className="text-[11px] font-medium text-[#58A6FF]">
                    Structured Path
                  </span>
                </div>
                <div className="p-5 space-y-3">
                  {[
                    {
                      stage: "Module Content",
                      detail: "PDF documents, presentations, and reading notes",
                      tag: "Study",
                    },
                    {
                      stage: "Recorded Session",
                      detail: "On-demand lesson playback with resume tracking",
                      tag: "Watch",
                    },
                    {
                      stage: "Timed Assessment",
                      detail: "Objective MCQ and written examination interface",
                      tag: "Assess",
                    },
                    {
                      stage: "Verified Evaluation",
                      detail: "Instant objective scoring and instructor feedback",
                      tag: "Result",
                    },
                  ].map((item) => (
                    <div
                      key={item.stage}
                      className="flex items-start justify-between gap-3 rounded border border-[#1C3849] bg-[#091A24] px-3.5 py-2.5"
                    >
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#58A6FF] mt-0.5" />
                        <div>
                          <p className="text-sm font-medium text-white">
                            {item.stage}
                          </p>
                          <p className="text-xs text-[#9AAAB6] mt-0.5">
                            {item.detail}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded border border-[#254457] bg-[#0D2635] px-2 py-0.5 text-[11px] font-medium text-[#B8C4CC]">
                        {item.tag}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Platform Capabilities */}
        <section className="border-b border-[#1A3545]">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="max-w-2xl space-y-1.5 mb-8">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#58A6FF]">
                Platform Capabilities
              </p>
              <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
                Built for structured training and verified evaluation
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {capabilities.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.title}
                    className="rounded-md border border-[#254457] bg-[#0D2635] p-5 space-y-2.5"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded border border-[#254457] bg-[#091A24] text-[#58A6FF]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="text-sm font-semibold text-white">
                      {cap.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#B8C4CC]">
                      {cap.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="border-b border-[#1A3545]">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="max-w-2xl space-y-1.5 mb-8">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#58A6FF]">
                How It Works
              </p>
              <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
                Five clear steps from registration to verified results
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {steps.map((step) => (
                <div
                  key={step.num}
                  className="rounded-md border border-[#1E3B4D] bg-[#0D2635]/80 p-4 space-y-2"
                >
                  <span className="text-xs font-semibold tracking-wider text-[#58A6FF] tabular-nums">
                    {step.num}
                  </span>
                  <h3 className="text-sm font-semibold text-white">
                    {step.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#B8C4CC]">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="rounded-md border border-[#254457] bg-[#0D2635] overflow-hidden">
            <div className="h-[2px] w-full aci-hairline-top" />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 p-6 sm:p-8">
              <div className="space-y-1.5">
                <h2 className="text-xl font-semibold tracking-tight text-white">
                  Ready to start learning?
                </h2>
                <p className="text-sm text-[#B8C4CC]">
                  Create your learner account to access assigned courses and
                  assessments.
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Button size="lg" asChild>
                  <Link href={session ? dashboardHref : "/register"}>
                    {session ? "Open Dashboard" : "Create Your Account"}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Enterprise Charcoal Footer */}
      <footer className="border-t border-[#2E2E2E] bg-[#202020] py-4">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-2 px-4 sm:px-6 text-xs text-[#9AA8B2]">
          <span>ACI CareerEDGE &middot; Learning &amp; Assessment Platform</span>
          <span>
            &copy; {new Date().getFullYear()} ACI CareerEDGE. All rights
            reserved.
          </span>
        </div>
      </footer>
    </div>
  );
}
