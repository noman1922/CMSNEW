"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Edit,
  Loader2,
  Plus,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  archiveCourseAction,
  deleteCourseAction,
  enrollUserInCourseAction,
  unenrollUserFromCourseAction,
} from "@/lib/actions/courses";
import { deleteModuleAction, reorderModulesAction } from "@/lib/actions/modules";
import type { Course, Module, Profile } from "@/types/database";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { CourseForm } from "@/components/admin/course-form";
import { toast } from "sonner";

interface CourseDetailManagerProps {
  course: Course;
  modules: Module[];
  enrollments: {
    id: string;
    user_id: string;
    status: string;
    progress_percentage: number;
    full_name: string;
    email: string;
  }[];
  availableUsers: Pick<Profile, "id" | "full_name" | "email">[];
}

export function CourseDetailManager({
  course,
  modules: initialModules,
  enrollments,
  availableUsers,
}: CourseDetailManagerProps) {
  const router = useRouter();
  const [modules, setModules] = React.useState(initialModules);
  const [selectedUserId, setSelectedUserId] = React.useState("");
  const [enrolling, setEnrolling] = React.useState(false);
  const [reordering, setReordering] = React.useState(false);

  React.useEffect(() => {
    setModules(initialModules);
  }, [initialModules]);

  const enrolledIds = new Set(enrollments.map((e) => e.user_id));
  const assignableUsers = availableUsers.filter((u) => !enrolledIds.has(u.id));

  const moveModule = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= modules.length) return;
    const copy = [...modules];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setModules(copy);

    setReordering(true);
    const res = await reorderModulesAction(
      course.id,
      copy.map((m) => m.id)
    );
    setReordering(false);
    if (res.error) {
      toast.error(res.error);
      setModules(initialModules);
    } else {
      toast.success("Module order updated.");
      router.refresh();
    }
  };

  const handleDeleteModule = async (moduleId: string) => {
    if (!window.confirm("Delete this module and its materials?")) return;
    const res = await deleteModuleAction(moduleId, course.id);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Module deleted.");
    router.refresh();
  };

  const handleEnrollUser = async () => {
    if (!selectedUserId) return;
    setEnrolling(true);
    const res = await enrollUserInCourseAction(course.id, selectedUserId);
    setEnrolling(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setSelectedUserId("");
    toast.success("Learner enrolled in course.");
    router.refresh();
  };

  const handleUnenrollUser = async (userId: string) => {
    const res = await unenrollUserFromCourseAction(course.id, userId);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Learner removed from course.");
    router.refresh();
  };

  const handleArchive = async () => {
    const res = await archiveCourseAction(course.id);
    if (res.error) toast.error(res.error);
    else {
      toast.success("Course archived.");
      router.refresh();
    }
  };

  const handleDeleteCourse = async () => {
    if (
      !window.confirm(
        "Permanently delete this course, its modules, and linked assessments?"
      )
    ) {
      return;
    }
    const res = await deleteCourseAction(course.id);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Course deleted.");
    router.push("/admin/courses");
  };

  return (
    <Tabs defaultValue="modules" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList>
          <TabsTrigger value="modules">Modules ({modules.length})</TabsTrigger>
          <TabsTrigger value="enrollments">
            Enrollments ({enrollments.length})
          </TabsTrigger>
          <TabsTrigger value="settings">Course Settings</TabsTrigger>
        </TabsList>

        <div className="flex items-center gap-2">
          {course.status !== "archived" && (
            <Button variant="outline" size="sm" onClick={handleArchive}>
              <Archive className="h-3.5 w-3.5" />
              Archive
            </Button>
          )}
          <Button variant="destructive" size="sm" onClick={handleDeleteCourse}>
            <Trash2 className="h-3.5 w-3.5" />
            Delete Course
          </Button>
        </div>
      </div>

      {/* Modules Tab */}
      <TabsContent value="modules">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Course Modules</CardTitle>
              <CardDescription>
                Manage sequence, learning materials, recorded videos, and unlock
                rules.
              </CardDescription>
            </div>
            <Button size="sm" asChild>
              <Link href={`/admin/modules/create?courseId=${course.id}`}>
                <Plus className="h-4 w-4" />
                Add Module
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {modules.length === 0 ? (
              <p className="text-sm text-[#8FA2B0] py-4">
                No modules in this course yet. Add your first module to begin
                structuring content.
              </p>
            ) : (
              <div className="divide-y divide-[#1C3849]">
                {modules.map((mod, idx) => (
                  <div
                    key={mod.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[#7E94A3] tabular-nums">
                          #{idx + 1}
                        </span>
                        <p className="text-sm font-semibold text-white">
                          {mod.title}
                        </p>
                        <Badge
                          variant={mod.is_published ? "success" : "warning"}
                        >
                          {mod.is_published ? "Published" : "Draft"}
                        </Badge>
                        <Badge variant="outline" className="text-[11px]">
                          Unlock: {mod.unlock_rule.replace("_", " ")}
                        </Badge>
                      </div>
                      {mod.description && (
                        <p className="text-xs text-[#8FA2B0] line-clamp-1">
                          {mod.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        disabled={idx === 0 || reordering}
                        onClick={() => void moveModule(idx, -1)}
                        title="Move up"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        disabled={idx === modules.length - 1 || reordering}
                        onClick={() => void moveModule(idx, 1)}
                        title="Move down"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/admin/modules/${mod.id}`}>
                          <Edit className="h-3.5 w-3.5" />
                          Manage Content
                        </Link>
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => void handleDeleteModule(mod.id)}
                        title="Delete module"
                      >
                        <Trash2 className="h-4 w-4 text-red-300" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Enrollments Tab */}
      <TabsContent value="enrollments">
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle>Enrolled Learners</CardTitle>
              <CardDescription>
                Assign learners to this course and track progress.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="sm:w-72"
              >
                <option value="">Select user to enroll...</option>
                {assignableUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name || u.email} ({u.email})
                  </option>
                ))}
              </Select>
              <Button
                size="sm"
                onClick={handleEnrollUser}
                disabled={!selectedUserId || enrolling}
              >
                {enrolling ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                Enroll
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {enrollments.length === 0 ? (
              <p className="text-sm text-[#8FA2B0] py-4">
                No learners enrolled in this course yet.
              </p>
            ) : (
              <div className="divide-y divide-[#1C3849]">
                {enrollments.map((enr) => (
                  <div
                    key={enr.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="space-y-1 flex-1">
                      <Link
                        href={`/admin/users/${enr.user_id}`}
                        className="text-sm font-medium text-white hover:text-primary hover:underline"
                      >
                        {enr.full_name || enr.email}
                      </Link>
                      <p className="text-xs text-[#8FA2B0]">{enr.email}</p>
                    </div>
                    <div className="flex items-center gap-3 w-full sm:w-56">
                      <Progress value={enr.progress_percentage} />
                      <span className="text-xs font-medium text-[#D4DEE5] tabular-nums w-10">
                        {Math.round(enr.progress_percentage)}%
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleUnenrollUser(enr.user_id)}
                    >
                      <Trash2 className="h-4 w-4 text-red-300" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Course Settings Tab */}
      <TabsContent value="settings">
        <CourseForm course={course} />
      </TabsContent>
    </Tabs>
  );
}
