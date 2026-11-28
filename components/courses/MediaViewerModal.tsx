"use client";

import {
  CheckCircle2,
  Clock,
  Download,
  File,
  PlayCircle,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "react-hot-toast";

import { MobileVideoControls } from "@/components/courses/MobileVideoControls";
import type { CourseMedia, MaterialProgress } from "@/lib/course-content";
import { formatDurationCompact, getAssetUrl } from "@/lib/course-content";
import {
  sendMaterialHeartbeat,
  toggleMaterialCompleted,
  trackMaterialDownload,
} from "@/services/api";

const FLUSH_INTERVAL_SECONDS = 15;

export default function MediaViewerModal({
  media,
  onClose,
  onProgressUpdate,
}: {
  media: CourseMedia;
  onClose: () => void;
  onProgressUpdate?: (mediaId: string, progress: MaterialProgress) => void;
}) {
  const src = getAssetUrl(media.url);
  const isAv = media.type === "video" || media.type === "voice";
  const videoRef = useRef<HTMLVideoElement>(null);
  const [mounted, setMounted] = useState(false);
  const [useMobileControls, setUseMobileControls] = useState(false);

  const [progress, setProgress] = useState<MaterialProgress | null>(
    media.progress ?? null,
  );
  const [unsavedSeconds, setUnsavedSeconds] = useState(0);
  const [togglingComplete, setTogglingComplete] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const unsavedSecondsRef = useRef(0);
  const maxPercentRef = useRef(media.progress?.progressPercent ?? 0);
  const onProgressUpdateRef = useRef(onProgressUpdate);
  onProgressUpdateRef.current = onProgressUpdate;

  const applyProgress = useCallback(
    (next: MaterialProgress | null | undefined) => {
      if (!next) return;
      setProgress(next);
      maxPercentRef.current = Math.max(
        maxPercentRef.current,
        next.progressPercent ?? 0,
      );
      onProgressUpdateRef.current?.(media._id, next);
    },
    [media._id],
  );

  useEffect(() => {
    setProgress(media.progress ?? null);
    maxPercentRef.current = media.progress?.progressPercent ?? 0;
    unsavedSecondsRef.current = 0;
    setUnsavedSeconds(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [media._id]);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia("(max-width: 768px)");
    const update = () => setUseMobileControls(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mounted]);

  const flushHeartbeat = useCallback(
    async (keepalive = false) => {
      const pending = unsavedSecondsRef.current;
      const pct = maxPercentRef.current > 0 ? maxPercentRef.current : undefined;
      if (pending <= 0 && pct === undefined) return;

      const chunk = Math.min(60, pending);
      unsavedSecondsRef.current = Math.max(0, pending - chunk);
      setUnsavedSeconds(unsavedSecondsRef.current);

      if (keepalive && typeof window !== "undefined") {
        const apiBase = process.env.NEXT_PUBLIC_API_URL || "";
        fetch(`${apiBase}/topics/media/${media._id}/heartbeat`, {
          method: "POST",
          credentials: "include",
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seconds: chunk, progressPercent: pct }),
        }).catch(() => {});
        return;
      }

      try {
        const res = await sendMaterialHeartbeat(media._id, {
          seconds: chunk,
          progressPercent: pct,
        });
        applyProgress(res.progress);
      } catch {
        unsavedSecondsRef.current += chunk;
        setUnsavedSeconds(unsavedSecondsRef.current);
      }
    },
    [applyProgress, media._id],
  );

  useEffect(() => {
    // Record initial open right away so the material shows as read/opened.
    sendMaterialHeartbeat(media._id, { seconds: 0 })
      .then((res) => applyProgress(res.progress))
      .catch(() => {});

    const secondTimer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (isAv && videoRef.current?.paused) return;

      unsavedSecondsRef.current += 1;
      setUnsavedSeconds(unsavedSecondsRef.current);

      if (isAv && videoRef.current && videoRef.current.duration > 0) {
        const pct = Math.min(
          100,
          Math.round(
            (videoRef.current.currentTime / videoRef.current.duration) * 100,
          ),
        );
        if (pct > maxPercentRef.current) {
          maxPercentRef.current = pct;
        }
      }

      if (unsavedSecondsRef.current >= FLUSH_INTERVAL_SECONDS) {
        void flushHeartbeat(false);
      }
    }, 1000);

    const onPageHide = () => {
      if (unsavedSecondsRef.current > 0) {
        void flushHeartbeat(true);
      }
    };

    window.addEventListener("pagehide", onPageHide);
    return () => {
      clearInterval(secondTimer);
      window.removeEventListener("pagehide", onPageHide);
      if (unsavedSecondsRef.current > 0) {
        void flushHeartbeat(true);
      }
    };
  }, [applyProgress, flushHeartbeat, isAv, media._id]);

  const handleClose = async () => {
    if (unsavedSecondsRef.current > 0) {
      await flushHeartbeat(false);
    }
    onClose();
  };

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const res = await trackMaterialDownload(media._id);
      applyProgress(res.progress);
    } catch {
      /* still allow download */
    } finally {
      setDownloading(false);
      const a = document.createElement("a");
      a.href = src;
      a.download = media.title || "material";
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  };

  const handleToggleComplete = async () => {
    if (togglingComplete) return;
    setTogglingComplete(true);
    const nextCompleted = !progress?.completed;
    try {
      const res = await toggleMaterialCompleted(media._id, nextCompleted);
      applyProgress(res.progress);
      toast.success(
        nextCompleted ? "Marked as completed" : "Marked as in progress",
      );
    } catch {
      toast.error("Could not update progress");
    } finally {
      setTogglingComplete(false);
    }
  };

  if (!mounted) return null;

  const totalDisplayedSeconds =
    (progress?.timeSpentSeconds ?? 0) + unsavedSeconds;
  const isCompleted = Boolean(progress?.completed);

  const content = (
    <div className="fixed inset-0 z-[200] flex flex-col bg-black md:items-center md:justify-center md:bg-slate-900/90 md:p-6 md:backdrop-blur-sm">
      <div className="flex min-h-0 flex-1 flex-col md:h-[85vh] md:max-h-[85vh] md:w-full md:max-w-5xl md:overflow-hidden md:rounded-2xl md:bg-white md:shadow-2xl">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-zinc-950/90 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:border-slate-100 md:bg-slate-50">
          <div className="flex min-w-0 items-center gap-2.5">
            {isAv ? (
              <PlayCircle className="shrink-0 text-primary" size={20} />
            ) : (
              <File className="shrink-0 text-primary" size={20} />
            )}
            <h3 className="truncate text-base font-bold text-white md:text-lg md:text-slate-800">
              {media.title}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-semibold text-zinc-200 md:border-slate-200 md:bg-white md:text-slate-700"
              title="Time spent reading/watching this material"
            >
              <Clock size={13} className="text-primary" />
              {formatDurationCompact(totalDisplayedSeconds)}
            </span>

            <button
              type="button"
              onClick={handleToggleComplete}
              disabled={togglingComplete}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                isCompleted
                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                  : "border border-white/15 bg-white/10 text-zinc-200 hover:bg-white/20 md:border-slate-200 md:bg-white md:text-slate-700 md:hover:border-emerald-300 md:hover:text-emerald-700"
              }`}
            >
              <CheckCircle2 size={14} />
              {isCompleted ? "Completed" : "Mark as read"}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-zinc-200 transition-colors hover:bg-white/20 md:border-slate-200 md:bg-white md:text-slate-700 md:hover:border-primary/40 md:hover:text-primary"
            >
              <Download size={14} />
              Download
            </button>

            <button
              type="button"
              className="shrink-0 rounded-full p-2 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white md:text-slate-400 md:hover:bg-slate-200 md:hover:text-slate-700"
              onClick={() => void handleClose()}
              aria-label="Close viewer"
            >
              <X size={22} />
            </button>
          </div>
        </div>

        <div
          className={`relative flex min-h-0 flex-1 flex-col items-center justify-center bg-black md:bg-slate-100 ${
            isAv && useMobileControls
              ? "pb-[calc(5.5rem+env(safe-area-inset-bottom))]"
              : "pb-[max(0.5rem,env(safe-area-inset-bottom))] md:pb-0"
          }`}
          onContextMenu={(e) => e.preventDefault()}
        >
          {isAv ? (
            <video
              ref={videoRef}
              key={src}
              autoPlay
              playsInline
              preload="metadata"
              controls={!useMobileControls}
              className="block max-h-full w-full max-w-full object-contain"
              controlsList="nodownload"
              src={src}
              onEnded={() => {
                maxPercentRef.current = 100;
                void flushHeartbeat(false);
              }}
            >
              <track kind="captions" srcLang="en" label="English" />
            </video>
          ) : media.type === "pdf" ? (
            <iframe
              className="h-full w-full min-h-[50vh] md:min-h-0"
              src={`${src}#toolbar=0`}
              title={media.title}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-4">
              <img
                alt={media.title}
                className="max-h-full max-w-full object-contain"
                src={src}
              />
            </div>
          )}
        </div>
      </div>
      {isAv && useMobileControls ? (
        <MobileVideoControls videoRef={videoRef} />
      ) : null}
    </div>
  );

  return createPortal(content, document.body);
}
