"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import { formatDuration } from "@/lib/utils";
import type { ModuleVideo, VideoProgress } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface RecordedVideoPlayerProps {
  video: ModuleVideo;
  initialProgress?: VideoProgress | null;
  onCompleted?: (videoId: string) => void;
}

export function RecordedVideoPlayer({
  video,
  initialProgress,
  onCompleted,
}: RecordedVideoPlayerProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);

  const [streamUrl, setStreamUrl] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [isPlaying, setIsPlaying] = React.useState(false);
  const [currentTime, setCurrentTime] = React.useState(
    Number(initialProgress?.last_position_seconds ?? 0)
  );
  const [duration, setDuration] = React.useState(
    Number(initialProgress?.duration_seconds || video.duration_seconds || 0)
  );
  const [volume, setVolume] = React.useState(1);
  const [muted, setMuted] = React.useState(false);
  const [completed, setCompleted] = React.useState(
    Boolean(initialProgress?.is_completed)
  );
  const [resumedNotice, setResumedNotice] = React.useState(false);

  const lastSavedRef = React.useRef<number>(0);
  const watchedRef = React.useRef<number>(
    Number(initialProgress?.watched_seconds ?? 0)
  );

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fetch(`/api/videos/${video.id}/stream`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load video stream.");
        if (active) setStreamUrl(data.streamUrl);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [video.id]);

  const persistProgress = React.useCallback(
    async (position: number, dur: number, markComplete = false) => {
      try {
        const res = await fetch(`/api/videos/${video.id}/progress`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            module_id: video.module_id,
            last_position_seconds: Math.floor(position),
            watched_seconds: Math.floor(Math.max(watchedRef.current, position)),
            duration_seconds: Math.floor(dur || video.duration_seconds || 0),
            is_completed: markComplete,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.progress?.is_completed && !completed) {
            setCompleted(true);
            onCompleted?.(video.id);
          }
        }
      } catch {
        // Non-blocking progress save
      }
    },
    [video.id, video.module_id, video.duration_seconds, completed, onCompleted]
  );

  const handleLoadedMetadata = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.duration && Number.isFinite(el.duration)) {
      setDuration(el.duration);
    }
    const resumeAt = Number(initialProgress?.last_position_seconds ?? 0);
    if (resumeAt > 3 && (!el.duration || resumeAt < el.duration - 5)) {
      el.currentTime = resumeAt;
      setResumedNotice(true);
    }
  };

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    if (!el) return;
    setCurrentTime(el.currentTime);
    watchedRef.current = Math.max(watchedRef.current, el.currentTime);

    const now = Date.now();
    if (now - lastSavedRef.current > 10_000) {
      lastSavedRef.current = now;
      void persistProgress(el.currentTime, el.duration || duration);
    }
  };

  const handleEnded = () => {
    setIsPlaying(false);
    const el = videoRef.current;
    void persistProgress(
      el?.duration || duration,
      el?.duration || duration,
      true
    );
  };

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play();
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
      void persistProgress(el.currentTime, el.duration || duration);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(e.target.value);
    const el = videoRef.current;
    if (el) {
      el.currentTime = nextTime;
      setCurrentTime(nextTime);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setVolume(val);
    setMuted(val === 0);
    if (videoRef.current) {
      videoRef.current.volume = val;
      videoRef.current.muted = val === 0;
    }
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
    }
  };

  const toggleFullscreen = () => {
    const target = containerRef.current || videoRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void target.requestFullscreen();
    }
  };

  // Normalize YouTube / Vimeo URLs into clean embeddable iframe URLs
  const embedUrl = React.useMemo(() => {
    if (!streamUrl) return null;
    if (
      streamUrl.includes("youtube.com/embed") ||
      streamUrl.includes("player.vimeo.com")
    ) {
      return streamUrl;
    }
    const ytWatch = streamUrl.match(
      /(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/
    );
    if (ytWatch?.[1]) {
      return `https://www.youtube.com/embed/${ytWatch[1]}`;
    }
    const vimeoMatch = streamUrl.match(/vimeo\.com\/(\d+)/);
    if (vimeoMatch?.[1]) {
      return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
    }
    return null;
  }, [streamUrl]);

  return (
    <div className="rounded-lg border border-[#254457] bg-[#0D2635] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#254457] px-4 py-3">
        <div>
          <h3 className="text-sm font-semibold text-white">{video.title}</h3>
          {video.description && (
            <p className="text-xs text-[#8FA2B0] mt-0.5">{video.description}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {resumedNotice && !completed && (
            <Badge variant="info">
              Resumed at {formatDuration(Number(initialProgress?.last_position_seconds ?? 0))}
            </Badge>
          )}
          {completed ? (
            <Badge variant="success" className="gap-1">
              <CheckCircle2 className="h-3 w-3" />
              Completed
            </Badge>
          ) : (
            <Badge variant="secondary">
              {video.is_required ? "Required Lesson" : "Optional Lesson"}
            </Badge>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center bg-slate-950 text-slate-300">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          <span className="text-sm">Preparing secure video stream...</span>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center h-56 bg-slate-950 text-slate-200 px-6 text-center">
          <AlertCircle className="h-6 w-6 text-amber-400 mb-2" />
          <p className="text-sm font-medium">{error}</p>
        </div>
      ) : embedUrl ? (
        <div className="space-y-3 bg-slate-950">
          <iframe
            src={embedUrl}
            className="aspect-video w-full"
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
            title={video.title}
          />
          {!completed && (
            <div className="flex justify-end bg-[#0D2635] px-4 py-2.5 border-t border-[#254457]">
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  void persistProgress(
                    video.duration_seconds || 60,
                    video.duration_seconds || 60,
                    true
                  )
                }
              >
                <CheckCircle2 className="h-4 w-4" />
                Mark Lesson Watched
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div ref={containerRef} className="bg-slate-950">
          <video
            ref={videoRef}
            src={streamUrl ?? undefined}
            className="aspect-video w-full bg-black"
            onLoadedMetadata={handleLoadedMetadata}
            onTimeUpdate={handleTimeUpdate}
            onEnded={handleEnded}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onClick={togglePlay}
            playsInline
            controlsList="nodownload"
          />

          {/* Custom Accessible Controls Bar */}
          <div className="flex flex-col gap-2 bg-slate-900 px-4 py-2.5 text-white">
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={1}
              value={Math.min(currentTime, duration || 100)}
              onChange={handleSeek}
              aria-label="Seek video"
              className="h-1.5 w-full cursor-pointer accent-blue-500"
            />
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-slate-800 cursor-pointer"
                  aria-label={isPlaying ? "Pause" : "Play"}
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                </button>
                <span className="text-xs text-slate-300 tabular-nums">
                  {formatDuration(currentTime)} / {formatDuration(duration)}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="hidden sm:flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleMute}
                    className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-slate-800 cursor-pointer"
                    aria-label={muted ? "Unmute" : "Mute"}
                  >
                    {muted || volume === 0 ? (
                      <VolumeX className="h-4 w-4" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={muted ? 0 : volume}
                    onChange={handleVolumeChange}
                    aria-label="Volume"
                    className="w-20 cursor-pointer accent-blue-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-slate-800 cursor-pointer"
                  aria-label="Toggle fullscreen"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
