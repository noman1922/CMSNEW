"use client";

import * as React from "react";
import { Download, Filter, RotateCcw } from "lucide-react";
import { formatDate } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface ReportFilterOptions {
  courses: { id: string; title: string }[];
  modules: { id: string; course_id: string; title: string }[];
  assessments: { id: string; course_id: string; title: string }[];
  students: { id: string; full_name: string; email: string }[];
}

export interface ReportsDataset {
  users: {
    id: string;
    full_name: string;
    email: string;
    role: string;
    is_active: boolean;
    created_at: string;
  }[];
  enrollments: {
    id: string;
    user_id: string;
    course_id: string;
    student_name: string;
    course_title: string;
    status: string;
    progress_percentage: number;
    enrolled_at: string;
  }[];
  moduleCompletions: {
    id: string;
    user_id: string;
    course_id: string;
    module_id: string;
    student_name: string;
    course_title: string;
    module_title: string;
    status: string;
    progress_percentage: number;
    updated_at: string;
  }[];
  results: {
    id: string;
    user_id: string;
    assessment_id: string;
    course_id: string;
    module_id: string | null;
    student_name: string;
    course_title: string;
    assessment_title: string;
    objective_marks_obtained: number;
    final_marks_obtained: number;
    total_marks: number;
    final_percentage: number | null;
    pass_status: string;
    pending_written_count: number;
    created_at: string;
  }[];
  evaluations: {
    id: string;
    student_id: string;
    course_id: string;
    module_id: string | null;
    student_name: string;
    assessment_title: string;
    evaluator_name: string;
    marks_awarded: number;
    max_marks: number;
    evaluated_at: string;
  }[];
}

type ReportType =
  | "assessments"
  | "pass_fail"
  | "student"
  | "users"
  | "enrollments"
  | "modules"
  | "evaluations";

const REPORT_TYPES: { id: ReportType; label: string; exportKey: string }[] = [
  { id: "assessments", label: "Assessment Performance", exportKey: "assessments" },
  { id: "pass_fail", label: "Pass / Fail Summary", exportKey: "assessments" },
  { id: "student", label: "Individual Student Report", exportKey: "assessments" },
  { id: "users", label: "User Registrations", exportKey: "users" },
  { id: "enrollments", label: "Course Enrollments", exportKey: "enrollments" },
  { id: "modules", label: "Module Completions", exportKey: "modules" },
  { id: "evaluations", label: "Written Evaluations", exportKey: "evaluations" },
];

export function ReportsCenter({
  options,
  dataset,
}: {
  options: ReportFilterOptions;
  dataset: ReportsDataset;
}) {
  const [reportType, setReportType] = React.useState<ReportType>("assessments");
  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");
  const [courseId, setCourseId] = React.useState("");
  const [moduleId, setModuleId] = React.useState("");
  const [assessmentId, setAssessmentId] = React.useState("");
  const [studentId, setStudentId] = React.useState("");

  const inDateRange = React.useCallback(
    (iso: string) => {
      const d = iso.slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    },
    [fromDate, toDate]
  );

  const buildExportUrl = () => {
    const active = REPORT_TYPES.find((r) => r.id === reportType)!;
    const params = new URLSearchParams({ type: active.exportKey });
    if (fromDate) params.set("from", fromDate);
    if (toDate) params.set("to", toDate);
    if (courseId) params.set("courseId", courseId);
    if (moduleId) params.set("moduleId", moduleId);
    if (assessmentId) params.set("assessmentId", assessmentId);
    if (studentId) params.set("studentId", studentId);
    return `/api/reports/export?${params.toString()}`;
  };

  const resetFilters = () => {
    setFromDate("");
    setToDate("");
    setCourseId("");
    setModuleId("");
    setAssessmentId("");
    setStudentId("");
  };

  const filteredModules = courseId
    ? options.modules.filter((m) => m.course_id === courseId)
    : options.modules;

  const filteredAssessments = courseId
    ? options.assessments.filter((a) => a.course_id === courseId)
    : options.assessments;

  // Compute filtered subsets
  const filteredUsers = dataset.users.filter(
    (u) => (!studentId || u.id === studentId) && inDateRange(u.created_at)
  );
  const filteredEnrollments = dataset.enrollments.filter(
    (e) =>
      (!courseId || e.course_id === courseId) &&
      (!studentId || e.user_id === studentId) &&
      inDateRange(e.enrolled_at)
  );
  const filteredModuleProgress = dataset.moduleCompletions.filter(
    (m) =>
      (!courseId || m.course_id === courseId) &&
      (!moduleId || m.module_id === moduleId) &&
      (!studentId || m.user_id === studentId) &&
      inDateRange(m.updated_at)
  );
  const filteredResults = dataset.results.filter(
    (r) =>
      (!courseId || r.course_id === courseId) &&
      (!moduleId || r.module_id === moduleId) &&
      (!assessmentId || r.assessment_id === assessmentId) &&
      (!studentId || r.user_id === studentId) &&
      inDateRange(r.created_at)
  );
  const filteredEvaluations = dataset.evaluations.filter(
    (ev) =>
      (!courseId || ev.course_id === courseId) &&
      (!moduleId || ev.module_id === moduleId) &&
      (!studentId || ev.student_id === studentId) &&
      inDateRange(ev.evaluated_at)
  );

  // Pass/fail aggregation by assessment
  const passFailByAssessment = React.useMemo(() => {
    const map = new Map<
      string,
      { title: string; total: number; pass: number; fail: number; pending: number }
    >();
    for (const r of filteredResults) {
      const cur = map.get(r.assessment_id) ?? {
        title: r.assessment_title,
        total: 0,
        pass: 0,
        fail: 0,
        pending: 0,
      };
      cur.total++;
      if (r.pass_status === "pass") cur.pass++;
      else if (r.pass_status === "fail") cur.fail++;
      else cur.pending++;
      map.set(r.assessment_id, cur);
    }
    return Array.from(map.values());
  }, [filteredResults]);

  return (
    <div className="space-y-6">
      {/* Report Type Selector */}
      <div className="flex flex-wrap gap-2">
        {REPORT_TYPES.map((rt) => (
          <Button
            key={rt.id}
            size="sm"
            variant={reportType === rt.id ? "default" : "outline"}
            onClick={() => setReportType(rt.id)}
          >
            {rt.label}
          </Button>
        ))}
      </div>

      {/* Filters Card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Filter className="h-4 w-4 text-primary" />
                Report Filters
              </CardTitle>
              <CardDescription className="text-xs">
                Filter preview data and CSV export by date, course, module,
                assessment, or student.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" onClick={resetFilters}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
              <Button size="sm" asChild>
                <a href={buildExportUrl()}>
                  <Download className="h-4 w-4" />
                  Export Filtered CSV
                </a>
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-1">
              <Label className="text-xs">From Date</Label>
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">To Date</Label>
              <Input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Course</Label>
              <Select
                value={courseId}
                onChange={(e) => {
                  setCourseId(e.target.value);
                  setModuleId("");
                  setAssessmentId("");
                }}
              >
                <option value="">All Courses</option>
                {options.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Module</Label>
              <Select
                value={moduleId}
                onChange={(e) => setModuleId(e.target.value)}
              >
                <option value="">All Modules</option>
                {filteredModules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Assessment</Label>
              <Select
                value={assessmentId}
                onChange={(e) => setAssessmentId(e.target.value)}
              >
                <option value="">All Assessments</option>
                {filteredAssessments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Student</Label>
              <Select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
              >
                <option value="">All Students</option>
                {options.students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name || s.email}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Report Preview Table */}
      <Card className="overflow-hidden">
        {reportType === "users" && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Registered</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-[#8FA2B0]">
                    No user registration records match the selected filters.
                  </TableCell>
                </TableRow>
              ) : (
                filteredUsers.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium text-white">
                      {u.full_name || "—"}
                    </TableCell>
                    <TableCell>{u.email}</TableCell>
                    <TableCell className="capitalize">
                      {u.role.replace("_", " ")}
                    </TableCell>
                    <TableCell>
                      <Badge variant={u.is_active ? "success" : "destructive"}>
                        {u.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-[#8FA2B0]">
                      {formatDate(u.created_at)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}

        {reportType === "enrollments" && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Course</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Enrolled Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEnrollments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-[#8FA2B0]">
                    No course enrollment records match the selected filters.
                  </TableCell>
                </TableRow>
              ) : (
                filteredEnrollments.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-medium text-white">
                      {e.student_name}
                    </TableCell>
                    <TableCell>{e.course_title}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          e.status === "completed" ? "success" : "secondary"
                        }
                      >
                        {e.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {Math.round(e.progress_percentage)}%
                    </TableCell>
                    <TableCell className="text-xs text-[#8FA2B0]">
                      {formatDate(e.enrolled_at)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}

        {reportType === "modules" && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Course</TableHead>
                <TableHead>Module</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Completion</TableHead>
                <TableHead>Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredModuleProgress.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-[#8FA2B0]">
                    No module progress records match the selected filters.
                  </TableCell>
                </TableRow>
              ) : (
                filteredModuleProgress.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-medium text-white">
                      {m.student_name}
                    </TableCell>
                    <TableCell>{m.course_title}</TableCell>
                    <TableCell>{m.module_title}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          m.status === "completed" ? "success" : "info"
                        }
                      >
                        {m.status.replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {Math.round(m.progress_percentage)}%
                    </TableCell>
                    <TableCell className="text-xs text-[#8FA2B0]">
                      {formatDate(m.updated_at)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}

        {reportType === "pass_fail" && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Assessment</TableHead>
                <TableHead>Submissions</TableHead>
                <TableHead>Passed</TableHead>
                <TableHead>Failed</TableHead>
                <TableHead>Pending Review</TableHead>
                <TableHead>Pass Rate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {passFailByAssessment.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-[#8FA2B0]">
                    No assessment pass/fail data matches the selected filters.
                  </TableCell>
                </TableRow>
              ) : (
                passFailByAssessment.map((row) => {
                  const graded = row.pass + row.fail;
                  const passRate =
                    graded > 0 ? Math.round((row.pass / graded) * 100) : null;
                  return (
                    <TableRow key={row.title}>
                      <TableCell className="font-medium text-white">
                        {row.title}
                      </TableCell>
                      <TableCell className="tabular-nums">{row.total}</TableCell>
                      <TableCell className="text-emerald-300 font-medium tabular-nums">
                        {row.pass}
                      </TableCell>
                      <TableCell className="text-red-300 font-medium tabular-nums">
                        {row.fail}
                      </TableCell>
                      <TableCell className="text-amber-300 tabular-nums">
                        {row.pending}
                      </TableCell>
                      <TableCell className="font-medium tabular-nums">
                        {passRate !== null ? `${passRate}%` : "—"}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        )}

        {reportType === "evaluations" && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Assessment</TableHead>
                <TableHead>Marks Awarded</TableHead>
                <TableHead>Evaluator</TableHead>
                <TableHead>Evaluated On</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEvaluations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-[#8FA2B0]">
                    No manual written evaluation records match the selected
                    filters.
                  </TableCell>
                </TableRow>
              ) : (
                filteredEvaluations.map((ev) => (
                  <TableRow key={ev.id}>
                    <TableCell className="font-medium text-white">
                      {ev.student_name}
                    </TableCell>
                    <TableCell>{ev.assessment_title}</TableCell>
                    <TableCell className="tabular-nums font-medium">
                      {ev.marks_awarded} / {ev.max_marks}
                    </TableCell>
                    <TableCell>{ev.evaluator_name}</TableCell>
                    <TableCell className="text-xs text-[#8FA2B0]">
                      {formatDate(ev.evaluated_at)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}

        {(reportType === "assessments" || reportType === "student") && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Course</TableHead>
                <TableHead>Assessment</TableHead>
                <TableHead>Objective</TableHead>
                <TableHead>Final Score</TableHead>
                <TableHead>Outcome</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredResults.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-[#8FA2B0]">
                    No assessment records match the selected filters.
                  </TableCell>
                </TableRow>
              ) : (
                filteredResults.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium text-white">
                      {r.student_name}
                    </TableCell>
                    <TableCell>{r.course_title}</TableCell>
                    <TableCell>{r.assessment_title}</TableCell>
                    <TableCell className="tabular-nums">
                      {r.objective_marks_obtained}
                    </TableCell>
                    <TableCell className="tabular-nums font-medium">
                      {r.pending_written_count > 0
                        ? "Pending"
                        : `${r.final_marks_obtained}/${r.total_marks} (${r.final_percentage}%)`}
                    </TableCell>
                    <TableCell>
                      {r.pending_written_count > 0 ? (
                        <Badge variant="warning">Pending</Badge>
                      ) : r.pass_status === "pass" ? (
                        <Badge variant="success">Pass</Badge>
                      ) : (
                        <Badge variant="destructive">Fail</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-[#8FA2B0]">
                      {formatDate(r.created_at)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
