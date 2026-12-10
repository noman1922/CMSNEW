"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  PlayCircle,
  Presentation,
} from "lucide-react";
import {
  markModuleCompletedAction,
  markResourceViewedAction,
} from "@/lib/actions/modules";
import { formatFileSize } from "@/lib/utils";
import type {
  Assessment,
  Module,
  ModuleProgress,
  ModuleResource,
  ModuleVideo,
  VideoProgress,
} from "@/types/database";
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
import { RecordedVideoPlayer } from "@/components/student/video-player";
import { toast } from "sonner";

interface ModuleWorkspaceProps {
  module: Module;
  resources: ModuleResource[];
  videos: ModuleVideo[];
  videoProgress: VideoProgress[];
  assessments: (Assessment & {
    attemptCount: number;
    latestResult?: {
      attempt_id: string;
      evaluation_status: string;
      pass_status: string;
      final_marks_obtained: number;
      objective_marks_obtained: number;
      total_marks: number;
      pending_written_count: number;
      is_published: boolean;
    } | null;
  })[];
  progress: ModuleProgress | null;
  nextModuleId: string | null;
}

export function ModuleWorkspace({
  module,
  resources,
  videos,
  videoProgress,
  assessments,
  progress,
  nextModuleId,
}: ModuleWorkspaceProps) {
  const router = useRouter();
  const [viewedIds, setViewedIds] = React.useState<string[]>(
    progress?.materials_viewed ?? []
  );
  const [openingId, setOpeningId] = React.useState<string | null>(null);
  const [expandedReadingId, setExpandedReadingId] = React.useState<string | null>(
    null
  );
  const [completing, setCompleting] = React.useState(false);

  const videoProgressMap = new Map(videoProgress.map((vp) => [vp.video_id, vp]));

  const handleOpenResource = async (res: ModuleResource) => {
    if (res.resource_type === "reading" && res.content_markdown) {
      setExpandedReadingId((prev) => (prev === res.id ? null : res.id));
      if (!viewedIds.includes(res.id)) {
        setViewedIds((prev) => [...prev, res.id]);
        await markResourceViewedAction(module.id, res.id);
        router.refresh();
      }
      return;
    }

    setOpeningId(res.id);
    try {
      const response = await fetch(`/api/resources/${res.id}/download`);
      const data = await response.json();
      if (!response.ok || !data.url) {
        toast.error(data.error || "Unable to open resource.");
        return;
      }
      if (!viewedIds.includes(res.id)) {
        setViewedIds((prev) => [...prev, res.id]);
      }
      window.open(data.url, "_blank", "noopener,noreferrer");
      router.refresh();
    } catch {
      toast.error("Failed to open learning resource.");
    } finally {
      setOpeningId(null);
    }
  };

  const handleMarkComplete = async () => {
    setCompleting(true);
    const res = await markModuleCompletedAction(module.id);
    setCompleting(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Module marked as completed.");
    router.refresh();
  };

  const pct = Math.round(Number(progress?.progress_percentage ?? 0));

  return (
    <div className="space-y-6">
      {/* Progress & Objectives Banner */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge
                  variant={
                    progress?.status === "completed"
                      ? "success"
                      : progress?.status === "in_progress"
                      ? "info"
                      : "secondary"
                  }
                >
                  {progress?.status === "completed"
                    ? "Completed"
                    : progress?.status === "in_progress"
                    ? "In Progress"
                    : "Not Started"}
                </Badge>
                {module.estimated_minutes && (
                  <span className="text-xs text-[#8FA2B0]">
                    Est. {module.estimated_minutes} mins
                  </span>
                )}
              </div>
              <p className="text-sm text-[#B8C4CC]">{module.description}</p>
            </div>

            <div className="w-full sm:w-56 space-y-1.5 shrink-0">
              <div className="flex justify-between text-xs">
                <span className="text-[#8FA2B0]">Module Completion</span>
                <span className="font-semibold text-[#E5EDF2] tabular-nums">
                  {pct}%
                </span>
              </div>
              <Progress value={pct} />
            </div>
          </div>

          {module.learning_objectives && module.learning_objectives.length > 0 && (
            <div className="border-t border-[#254457] pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8FA2B0] mb-2">
                Learning Objectives
              </h3>
              <ul className="grid gap-1.5 sm:grid-cols-2 text-sm text-[#D4DEE5]">
                {module.learning_objectives.map((obj, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Step 1: Learning Materials */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold text-white">
            Learning Materials ({resources.length})
          </h2>
        </div>

        {resources.length === 0 ? (
          <Card>
            <CardContent className="p-5 text-sm text-[#8FA2B0]">
              No reading materials or documents attached to this module.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2.5">
            {resources.map((res) => {
              const isViewed = viewedIds.includes(res.id);
              const Icon =
                res.resource_type === "presentation"
                  ? Presentation
                  : res.resource_type === "link"
                  ? ExternalLink
                  : FileText;

              return (
                <Card key={res.id}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#112E3F] text-[#B8C4CC]">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-white">
                              {res.title}
                            </p>
                            {isViewed && (
                              <Badge variant="success" className="text-[11px]">
                                Viewed
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-[#8FA2B0] mt-0.5">
                            <span className="uppercase">{res.resource_type}</span>
                            {res.file_size_bytes
                              ? ` · ${formatFileSize(res.file_size_bytes)}`
                              : ""}
                            {res.description ? ` · ${res.description}` : ""}
                          </p>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenResource(res)}
                        disabled={openingId === res.id}
                      >
                        {openingId === res.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : res.resource_type === "reading" ? (
                          <BookOpen className="h-4 w-4" />
                        ) : (
                          <Download className="h-4 w-4" />
                        )}
                        {res.resource_type === "reading"
                          ? expandedReadingId === res.id
                            ? "Hide Reading"
                            : "Read Notes"
                          : "Open Material"}
                      </Button>
                    </div>

                    {expandedReadingId === res.id && res.content_markdown && (
                      <div className="rounded-md border border-[#254457] bg-[#091A24] p-4 text-sm leading-relaxed text-[#E5EDF2] whitespace-pre-wrap">
                        {res.content_markdown}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Step 2: Recorded Video Lessons */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <PlayCircle className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold text-white">
            Recorded Sessions ({videos.length})
          </h2>
        </div>

        {videos.length === 0 ? (
          <Card>
            <CardContent className="p-5 text-sm text-[#8FA2B0]">
              No recorded sessions attached to this module.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {videos.map((vid) => (
              <RecordedVideoPlayer
                key={vid.id}
                video={vid}
                initialProgress={videoProgressMap.get(vid.id)}
                onCompleted={() => router.refresh()}
              />
            ))}
          </div>
        )}
      </section>

      {/* Step 3: Module Assessments */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4 text-primary" />
          <h2 className="text-base font-semibold text-white">
            Module Assessments ({assessments.length})
          </h2>
        </div>

        {assessments.length === 0 ? (
          <Card>
            <CardContent className="p-5 text-sm text-[#8FA2B0]">
              No assessments are attached to this module.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {assessments.map((ass) => {
              const canAttempt = ass.attemptCount < ass.max_attempts;
              return (
                <Card key={ass.id}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="secondary" className="uppercase">
                        {ass.assessment_type}
                      </Badge>
                      <span className="text-xs text-[#8FA2B0] tabular-nums">
                        Attempts: {ass.attemptCount} / {ass.max_attempts}
                      </span>
                    </div>
                    <CardTitle className="mt-1.5">{ass.title}</CardTitle>
                    <CardDescription>
                      {ass.duration_minutes} minutes · {ass.total_marks} marks
                      (Pass: {ass.pass_marks})
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {ass.latestResult && (
                      <div className="rounded-md bg-[#091A24] border border-[#254457] px-3 py-2 text-xs flex items-center justify-between">
                        <span className="text-[#B8C4CC]">Latest Attempt:</span>
                        {ass.latestResult.pending_written_count > 0 ? (
                          <Badge variant="warning">Pending Written Review</Badge>
                        ) : ass.latestResult.is_published ? (
                          <Badge
                            variant={
                              ass.latestResult.pass_status === "pass"
                                ? "success"
                                : "destructive"
                            }
                          >
                            {ass.latestResult.final_marks_obtained}/
                            {ass.latestResult.total_marks} (
                            {ass.latestResult.pass_status.toUpperCase()})
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Submitted</Badge>
                        )}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      {canAttempt && (
                        <Button size="sm" className="flex-1" asChild>
                          <Link href={`/student/assessments/${ass.id}`}>
                            {ass.attemptCount > 0
                              ? "Retake Assessment"
                              : "Start Assessment"}
                          </Link>
                        </Button>
                      )}
                      {ass.latestResult && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          asChild
                        >
                          <Link
                            href={`/student/assessments/${ass.id}/result?attemptId=${ass.latestResult.attempt_id}`}
                          >
                            View Result
                          </Link>
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Footer Progression Controls */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-lg border border-[#254457] bg-[#0D2635] p-4">
        <div className="text-sm text-[#B8C4CC]">
          {progress?.status === "completed"
            ? "You have completed this module."
            : "Finished studying materials and watching the recorded session?"}
        </div>
        <div className="flex items-center gap-2">
          {progress?.status !== "completed" && assessments.length === 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleMarkComplete}
              disabled={completing}
            >
              {completing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              Mark Module Complete
            </Button>
          )}
          {nextModuleId && (
            <Button size="sm" asChild>
              <Link href={`/student/modules/${nextModuleId}`}>
                Next Module
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
