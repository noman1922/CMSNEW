import Link from "next/link";
import { ClipboardList, Edit, Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { PageHeader, EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function AdminAssessmentsPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const [{ data: assessments }, { data: questions }, { data: results }] =
    await Promise.all([
      admin
        .from("assessments")
        .select("*, courses(title), modules(title)")
        .order("created_at", { ascending: false }),
      admin.from("questions").select("assessment_id"),
      admin.from("assessment_results").select("assessment_id"),
    ]);

  const qCounts = new Map<string, number>();
  for (const q of questions ?? []) {
    qCounts.set(q.assessment_id, (qCounts.get(q.assessment_id) ?? 0) + 1);
  }
  const subCounts = new Map<string, number>();
  for (const r of results ?? []) {
    subCounts.set(r.assessment_id, (subCounts.get(r.assessment_id) ?? 0) + 1);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assessment Management"
        description="Configure MCQ, multiple-select, short-answer, and written examinations."
        actions={
          <Button size="sm" asChild>
            <Link href="/admin/assessments/create">
              <Plus className="h-4 w-4" />
              Create Assessment
            </Link>
          </Button>
        }
      />

      {(assessments ?? []).length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-5 w-5" />}
          title="No assessments created yet"
          description="Create an assessment and add MCQ or written questions with answer keys and marks."
          action={
            <Button size="sm" asChild>
              <Link href="/admin/assessments/create">
                <Plus className="h-4 w-4" />
                Create Assessment
              </Link>
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Assessment</TableHead>
                <TableHead>Course / Module</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Questions</TableHead>
                <TableHead>Marks (Pass)</TableHead>
                <TableHead>Submissions</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(assessments ?? []).map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium text-white">
                    {a.title}
                    <span className="block text-xs font-normal text-[#8FA2B0]">
                      {a.duration_minutes} mins · {a.max_attempts} attempt(s)
                    </span>
                  </TableCell>
                  <TableCell className="text-xs">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    <p className="font-medium text-[#D4DEE5]">{(a.courses as any)?.title || "—"}</p>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    <p className="text-[#8FA2B0]">{(a.modules as any)?.title || "Course-level"}</p>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="uppercase">
                      {a.assessment_type}
                    </Badge>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {qCounts.get(a.id) ?? 0}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {a.total_marks} ({a.pass_marks})
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {subCounts.get(a.id) ?? 0}
                  </TableCell>
                  <TableCell>
                    <Badge variant={a.is_published ? "success" : "warning"}>
                      {a.is_published ? "Published" : "Draft"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" asChild>
                      <Link href={`/admin/assessments/${a.id}`}>
                        <Edit className="h-3.5 w-3.5" />
                        Manage
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
