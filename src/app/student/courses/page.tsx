import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { requireAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageHeader, EmptyState } from "@/components/ui/empty-state";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { SelfEnrollButton } from "@/components/student/enroll-button";

export default async function StudentCoursesPage() {
  const { userId } = await requireAuth();
  const admin = createAdminClient();

  const [{ data: enrollments }, { data: publicCourses }, { data: allModules }] =
    await Promise.all([
      admin
        .from("course_enrollments")
        .select("*, courses(*)")
        .eq("user_id", userId)
        .neq("status", "dropped")
        .order("enrolled_at", { ascending: false }),
      admin
        .from("courses")
        .select("*")
        .eq("status", "published")
        .eq("visibility", "public")
        .order("created_at", { ascending: false }),
      admin
        .from("modules")
        .select("id, course_id")
        .eq("is_published", true),
    ]);

  const moduleCounts = new Map<string, number>();
  for (const m of allModules ?? []) {
    moduleCounts.set(m.course_id, (moduleCounts.get(m.course_id) ?? 0) + 1);
  }

  const enrolledIds = new Set((enrollments ?? []).map((e) => e.course_id));
  const discoverable = (publicCourses ?? []).filter(
    (c) => !enrolledIds.has(c.id)
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Courses"
        description="Access your enrolled training programs and explore available public courses."
      />

      <section className="space-y-4">
        <h2 className="text-base font-semibold text-white">
          Enrolled Courses ({(enrollments ?? []).length})
        </h2>

        {(enrollments ?? []).length === 0 ? (
          <EmptyState
            icon={<BookOpen className="h-5 w-5" />}
            title="No enrolled courses"
            description="Courses assigned to you by administrators or courses you self-enroll into will appear here."
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(enrollments ?? []).map((enr) => {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const course = enr.courses as any;
              if (!course) return null;
              const pct = Math.round(Number(enr.progress_percentage || 0));
              const totalModules = moduleCounts.get(course.id) ?? 0;

              return (
                <Card key={enr.id} className="flex flex-col overflow-hidden">
                  {course.thumbnail_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={course.thumbnail_url}
                      alt={course.title}
                      className="h-36 w-full object-cover border-b border-[#254457]"
                    />
                  ) : (
                    <div className="h-28 w-full bg-[#112E3F] border-b border-[#254457] flex items-center justify-center text-[#7E94A3]">
                      <BookOpen className="h-8 w-8" />
                    </div>
                  )}
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <Badge
                        variant={
                          enr.status === "completed" ? "success" : "info"
                        }
                      >
                        {enr.status === "completed" ? "Completed" : "Active"}
                      </Badge>
                      <span className="text-xs text-[#8FA2B0]">
                        {totalModules} {totalModules === 1 ? "module" : "modules"}
                      </span>
                    </div>
                    <CardTitle className="mt-2">{course.title}</CardTitle>
                    <CardDescription className="line-clamp-2">
                      {course.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="mt-auto space-y-3">
                    <p className="text-xs text-[#8FA2B0]">
                      Instructor:{" "}
                      <span className="font-medium text-[#D4DEE5]">
                        {course.instructor_name}
                      </span>
                    </p>
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-[#8FA2B0]">Progress</span>
                        <span className="font-medium text-[#D4DEE5] tabular-nums">
                          {pct}%
                        </span>
                      </div>
                      <Progress value={pct} />
                    </div>
                    <Button className="w-full" size="sm" asChild>
                      <Link href={`/student/courses/${course.id}`}>
                        Continue Learning
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {discoverable.length > 0 && (
        <section className="space-y-4 pt-2 border-t border-[#254457]">
          <h2 className="text-base font-semibold text-white">
            Available Public Courses ({discoverable.length})
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {discoverable.map((course) => (
              <Card key={course.id} className="flex flex-col overflow-hidden">
                {course.thumbnail_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={course.thumbnail_url}
                    alt={course.title}
                    className="h-36 w-full object-cover border-b border-[#254457]"
                  />
                ) : (
                  <div className="h-28 w-full bg-[#112E3F] border-b border-[#254457] flex items-center justify-center text-[#7E94A3]">
                    <BookOpen className="h-8 w-8" />
                  </div>
                )}
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <Badge variant="secondary">{course.category || "Course"}</Badge>
                    <span className="text-xs text-[#8FA2B0]">
                      {moduleCounts.get(course.id) ?? 0} modules
                    </span>
                  </div>
                  <CardTitle className="mt-2">{course.title}</CardTitle>
                  <CardDescription className="line-clamp-2">
                    {course.description}
                  </CardDescription>
                </CardHeader>
                <CardContent className="mt-auto space-y-3">
                  <p className="text-xs text-[#8FA2B0]">
                    Instructor:{" "}
                    <span className="font-medium text-[#D4DEE5]">
                      {course.instructor_name}
                    </span>
                  </p>
                  <SelfEnrollButton courseId={course.id} />
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
