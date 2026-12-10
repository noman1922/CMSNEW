"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Save, Shield, Trash2, UserCheck, UserX } from "lucide-react";
import {
  adminUpdateUserAction,
  toggleUserActiveAction,
  updateUserRoleAction,
} from "@/lib/actions/users";
import {
  enrollUserInCourseAction,
  unenrollUserFromCourseAction,
} from "@/lib/actions/courses";
import type { Course, Profile, UserRole } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";

interface UserDetailManagerProps {
  targetUser: Profile;
  viewerRole: UserRole;
  viewerId: string;
  allCourses: Pick<Course, "id" | "title" | "status">[];
  enrollments: {
    id: string;
    course_id: string;
    status: string;
    progress_percentage: number;
    course_title: string;
  }[];
}

export function UserDetailManager({
  targetUser,
  viewerRole,
  viewerId,
  allCourses,
  enrollments,
}: UserDetailManagerProps) {
  const router = useRouter();
  const [fullName, setFullName] = React.useState(targetUser.full_name || "");
  const [phone, setPhone] = React.useState(targetUser.phone || "");
  const [department, setDepartment] = React.useState(
    targetUser.department || ""
  );
  const [jobTitle, setJobTitle] = React.useState(targetUser.job_title || "");
  const [bio, setBio] = React.useState(targetUser.bio || "");
  const [saving, setSaving] = React.useState(false);

  const [selectedRole, setSelectedRole] = React.useState<UserRole>(
    targetUser.role
  );
  const [roleSaving, setRoleSaving] = React.useState(false);

  const [selectedCourseId, setSelectedCourseId] = React.useState("");
  const [enrolling, setEnrolling] = React.useState(false);

  const enrolledIds = new Set(enrollments.map((e) => e.course_id));
  const assignableCourses = allCourses.filter((c) => !enrolledIds.has(c.id));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await adminUpdateUserAction(targetUser.id, {
      full_name: fullName,
      phone,
      department,
      job_title: jobTitle,
      bio,
    });
    setSaving(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("User information updated.");
    router.refresh();
  };

  const handleRoleChange = async () => {
    setRoleSaving(true);
    const res = await updateUserRoleAction(targetUser.id, selectedRole);
    setRoleSaving(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(`Role updated to ${selectedRole.replace("_", " ")}.`);
    router.refresh();
  };

  const handleToggleActive = async () => {
    const res = await toggleUserActiveAction(
      targetUser.id,
      !targetUser.is_active
    );
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(
      targetUser.is_active ? "Account deactivated." : "Account activated."
    );
    router.refresh();
  };

  const handleEnroll = async () => {
    if (!selectedCourseId) return;
    setEnrolling(true);
    const res = await enrollUserInCourseAction(selectedCourseId, targetUser.id);
    setEnrolling(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setSelectedCourseId("");
    toast.success("Course assigned to user.");
    router.refresh();
  };

  const handleUnenroll = async (courseId: string) => {
    const res = await unenrollUserFromCourseAction(courseId, targetUser.id);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("User unenrolled from course.");
    router.refresh();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Profile Details</CardTitle>
          <CardDescription>
            Edit learner metadata and employment details.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Full Name</Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Email Address</Label>
                <Input value={targetUser.email} disabled />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="department">Department</Label>
                <Input
                  id="department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="jobTitle">Job Title</Label>
                <Input
                  id="jobTitle"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bio">Notes / Bio</Label>
              <Textarea
                id="bio"
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save Profile
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Account Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Access &amp; Role Controls</CardTitle>
          <CardDescription>Manage status and platform permissions.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between rounded-md border border-[#254457] p-3">
            <div>
              <p className="text-xs text-[#8FA2B0]">Account Status</p>
              <Badge
                className="mt-1"
                variant={targetUser.is_active ? "success" : "destructive"}
              >
                {targetUser.is_active ? "Active" : "Deactivated"}
              </Badge>
            </div>
            {targetUser.id !== viewerId && (
              <Button
                size="sm"
                variant={targetUser.is_active ? "destructive" : "outline"}
                onClick={handleToggleActive}
              >
                {targetUser.is_active ? (
                  <>
                    <UserX className="h-3.5 w-3.5" />
                    Deactivate
                  </>
                ) : (
                  <>
                    <UserCheck className="h-3.5 w-3.5" />
                    Activate
                  </>
                )}
              </Button>
            )}
          </div>

          {viewerRole === "super_admin" ? (
            <div className="space-y-2.5 border-t border-[#254457] pt-4">
              <Label htmlFor="userRole" className="flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-primary" />
                Platform Role (Super Admin Only)
              </Label>
              <div className="flex items-center gap-2">
                <Select
                  id="userRole"
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                  disabled={targetUser.id === viewerId}
                >
                  <option value="student">Student / Learner</option>
                  <option value="admin">Admin</option>
                  <option value="super_admin">Super Admin</option>
                </Select>
                <Button
                  size="sm"
                  onClick={handleRoleChange}
                  disabled={
                    roleSaving ||
                    selectedRole === targetUser.role ||
                    targetUser.id === viewerId
                  }
                >
                  {roleSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Update
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#8FA2B0] border-t border-[#254457] pt-4">
              Role:{" "}
              <strong className="capitalize text-[#D4DEE5]">
                {targetUser.role.replace("_", " ")}
              </strong>{" "}
              (Only Super Admins can change user roles.)
            </div>
          )}
        </CardContent>
      </Card>

      {/* Course Assignments & Progress */}
      <Card className="lg:col-span-3">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <CardTitle>Assigned Courses &amp; Progress</CardTitle>
            <CardDescription>
              Enroll this user in courses and monitor completion.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="sm:w-64"
            >
              <option value="">Select course to assign...</option>
              {assignableCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.status})
                </option>
              ))}
            </Select>
            <Button
              size="sm"
              onClick={handleEnroll}
              disabled={!selectedCourseId || enrolling}
            >
              {enrolling ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Assign
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {enrollments.length === 0 ? (
            <p className="text-sm text-[#8FA2B0]">
              No courses assigned to this user yet.
            </p>
          ) : (
            <div className="divide-y divide-[#1C3849]">
              {enrollments.map((e) => (
                <div
                  key={e.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-white">
                        {e.course_title}
                      </p>
                      <Badge
                        variant={
                          e.status === "completed" ? "success" : "secondary"
                        }
                      >
                        {e.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 max-w-sm">
                      <Progress value={Number(e.progress_percentage || 0)} />
                      <span className="text-xs font-medium text-[#B8C4CC] tabular-nums w-10">
                        {Math.round(Number(e.progress_percentage || 0))}%
                      </span>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void handleUnenroll(e.course_id)}
                  >
                    <Trash2 className="h-4 w-4 text-red-300" />
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
