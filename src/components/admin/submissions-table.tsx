"use client";

import * as React from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { Download, ExternalLink, PenSquare } from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import { DataTable } from "@/components/ui/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";

export interface SubmissionRow {
  attempt_id: string;
  assessment_id: string;
  student_name: string;
  student_email: string;
  course_id: string;
  course_title: string;
  module_title: string;
  assessment_title: string;
  submitted_at: string;
  objective_marks_obtained: number;
  objective_total_marks: number;
  final_marks_obtained: number;
  total_marks: number;
  final_percentage: number | null;
  pending_written_count: number;
  evaluation_status: string;
  pass_status: string;
}

export function SubmissionsTable({
  submissions,
  courses,
}: {
  submissions: SubmissionRow[];
  courses: { id: string; title: string }[];
}) {
  const [courseFilter, setCourseFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState("all");

  const filtered = React.useMemo(() => {
    return submissions.filter((s) => {
      if (courseFilter !== "all" && s.course_id !== courseFilter) return false;
      if (statusFilter !== "all" && s.evaluation_status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [submissions, courseFilter, statusFilter]);

  const columns: ColumnDef<SubmissionRow>[] = [
    {
      accessorKey: "student_name",
      header: "Student",
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-white">
            {row.original.student_name || "Unnamed Learner"}
          </p>
          <p className="text-xs text-[#8FA2B0]">{row.original.student_email}</p>
        </div>
      ),
    },
    {
      accessorKey: "course_title",
      header: "Course / Module",
      cell: ({ row }) => (
        <div className="text-xs">
          <p className="font-medium text-[#E5EDF2]">
            {row.original.course_title}
          </p>
          <p className="text-[#8FA2B0]">{row.original.module_title}</p>
        </div>
      ),
    },
    {
      accessorKey: "assessment_title",
      header: "Assessment",
      cell: ({ row }) => (
        <span className="font-medium text-white">
          {row.original.assessment_title}
        </span>
      ),
    },
    {
      accessorKey: "submitted_at",
      header: "Submitted",
      cell: ({ row }) => (
        <span className="text-xs text-[#8FA2B0]">
          {formatDateTime(row.original.submitted_at)}
        </span>
      ),
    },
    {
      accessorKey: "objective_marks_obtained",
      header: "Objective Score",
      cell: ({ row }) => (
        <span className="tabular-nums">
          {row.original.objective_marks_obtained} /{" "}
          {row.original.objective_total_marks}
        </span>
      ),
    },
    {
      accessorKey: "final_marks_obtained",
      header: "Final Score",
      cell: ({ row }) =>
        row.original.pending_written_count > 0 ? (
          <span className="text-xs text-amber-300 font-medium">
            Awaiting Review
          </span>
        ) : (
          <span className="tabular-nums font-medium text-white">
            {row.original.final_marks_obtained} / {row.original.total_marks} (
            {row.original.final_percentage ?? 0}%)
          </span>
        ),
    },
    {
      accessorKey: "evaluation_status",
      header: "Status",
      cell: ({ row }) => {
        const s = row.original;
        if (s.pending_written_count > 0) {
          return (
            <Badge variant="warning">
              Pending Review ({s.pending_written_count})
            </Badge>
          );
        }
        return (
          <Badge variant={s.pass_status === "pass" ? "success" : "destructive"}>
            {s.pass_status === "pass" ? "Evaluated · Pass" : "Evaluated · Fail"}
          </Badge>
        );
      },
    },
    {
      id: "actions",
      header: "Action",
      enableSorting: false,
      cell: ({ row }) => {
        const s = row.original;
        return (
          <Button
            size="sm"
            variant={s.pending_written_count > 0 ? "default" : "outline"}
            asChild
          >
            <Link href={`/admin/submissions/${s.attempt_id}`}>
              {s.pending_written_count > 0 ? (
                <>
                  <PenSquare className="h-3.5 w-3.5" />
                  Evaluate
                </>
              ) : (
                <>
                  <ExternalLink className="h-3.5 w-3.5" />
                  Review
                </>
              )}
            </Link>
          </Button>
        );
      },
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={filtered}
      searchPlaceholder="Search by student, email, course, or assessment..."
      emptyTitle="No submissions found"
      emptyDescription="Assessment submissions will appear here once learners submit exams."
      toolbarExtra={
        <>
          <Select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="w-48"
            aria-label="Filter by course"
          >
            <option value="all">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-44"
            aria-label="Filter by evaluation status"
          >
            <option value="all">All Statuses</option>
            <option value="pending_review">Pending Written Review</option>
            <option value="auto_graded">Auto Graded</option>
            <option value="evaluated">Manually Evaluated</option>
          </Select>
          <Button size="sm" variant="outline" asChild>
            <a href="/api/reports/export?type=assessments">
              <Download className="h-4 w-4" />
              Export CSV
            </a>
          </Button>
        </>
      }
    />
  );
}
