"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Clock, Download, Loader2, Mic, PlayCircle } from "lucide-react";
import { toast } from "react-hot-toast";

import CourseSectionShell from "@/components/courses/CourseSectionShell";
import MediaViewerModal from "@/components/courses/MediaViewerModal";
import {
  fetchCourseBundle,
  formatDurationCompact,
  getAssetUrl,
  isTutorialMedia,
  updateMediaProgressInTopics,
  type CourseMedia,
  type CourseSummary,
  type CourseTopic,
  type MaterialProgress,
} from "@/lib/course-content";
import { trackMaterialDownload } from "@/services/api";

export default function CourseTutorialsPage() {
  const { id: courseId } = useParams<{ id: string }>();
  const [course, setCourse] = useState<CourseSummary | null>(null);
  const [topics, setTopics] = useState<CourseTopic[]>([]);
  const [locked, setLocked] = useState(false);
  const [lockReason, setLockReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeMediaId, setActiveMediaId] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await fetchCourseBundle(courseId);
        setCourse(data.course);
        setTopics(data.topics);
        setLocked(data.locked);
        setLockReason(data.lockReason);
      } catch (error) {
        console.error(error);
        toast.error("Failed to load tutorials");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [courseId]);

  const handleProgressUpdate = useCallback(
    (mediaId: string, progress: MaterialProgress) => {
      setTopics((prev) => updateMediaProgressInTopics(prev, mediaId, progress));
    },
    [],
  );

  const grouped = useMemo(() => {
    return topics
      .map((topic) => ({
        topic,
        items: (topic.media || []).filter((m) => isTutorialMedia(m.type)),
      }))
      .filter((group) => group.items.length > 0);
  }, [topics]);

  const allTutorials = useMemo(() => grouped.flatMap((g) => g.items), [grouped]);
  const total = allTutorials.length;
  const watchedCount = allTutorials.filter(
    (m) => m.progress?.hasRead || m.progress?.completed,
  ).length;
  const totalSeconds = allTutorials.reduce(
    (sum, m) => sum + (m.progress?.timeSpentSeconds ?? 0),
    0,
  );
  const activeMedia = useMemo(
    () => allTutorials.find((m) => m._id === activeMediaId) ?? null,
    [allTutorials, activeMediaId],
  );

  const handleDownload = async (e: React.MouseEvent, item: CourseMedia) => {
    e.stopPropagation();
    try {
      const res = await trackMaterialDownload(item._id);
      if (res.progress) {
        handleProgressUpdate(item._id, res.progress);
      }
    } catch {
      /* ignore tracking error */
    }
    const a = document.createElement("a");
    a.href = getAssetUrl(item.url);
    a.download = item.title || "tutorial";
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center bg-slate-50">
        <Loader2 className="animate-spin text-primary" size={36} />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="flex flex-1 items-center justify-center text-slate-500">
        Course not found.
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <CourseSectionShell
        course={course}
        title="Tutorials"
        locked={locked}
        lockReason={lockReason}
        description="Watch lecture recordings and listen to audio lessons for each topic."
      >
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm text-sm">
          <span className="font-semibold text-slate-800">
            {watchedCount}/{total} {total === 1 ? "session" : "sessions"} watched
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-primary">
            <Clock size={14} />
            Watch time: {formatDurationCompact(totalSeconds)}
          </span>
        </div>

        {grouped.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <PlayCircle className="mx-auto mb-3 text-slate-300" size={40} />
            <h2 className="text-lg font-bold text-slate-700">No tutorials yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
              Video and audio lessons will appear here when your lecturer uploads them.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {grouped.map(({ topic, items }) => (
              <section key={topic._id}>
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-primary">
                  {topic.title}
                </h2>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {items.map((item) => {
                    const p = item.progress;
                    const pct = p?.completed ? 100 : p?.progressPercent ?? 0;
                    const timeSpent = p?.timeSpentSeconds ?? 0;

                    return (
                      <div
                        key={item._id}
                        className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all hover:border-primary/30 hover:shadow-md"
                      >
                        <button
                          type="button"
                          onClick={() => setActiveMediaId(item._id)}
                          className="w-full text-left"
                        >
                          <div className="relative flex aspect-video items-center justify-center bg-slate-900/95">
                            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-lg transition-transform group-hover:scale-105">
                              {item.type === "voice" ? (
                                <Mic size={24} />
                              ) : (
                                <PlayCircle size={26} />
                              )}
                            </div>
                            {pct > 0 && (
                              <div className="absolute inset-x-0 bottom-0 h-1.5 bg-white/20">
                                <div
                                  className="h-full bg-emerald-400 transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            )}
                          </div>
                        </button>
                        <div className="flex items-start justify-between gap-3 p-4">
                          <button
                            type="button"
                            onClick={() => setActiveMediaId(item._id)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <p className="truncate font-semibold text-slate-800 group-hover:text-primary">
                              {item.title}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="uppercase tracking-wide text-slate-400">
                                {item.type === "voice" ? "Audio lesson" : "Video lesson"}
                              </span>
                              {p?.completed ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700">
                                  <CheckCircle2 size={11} />
                                  Completed
                                </span>
                              ) : p?.hasRead ? (
                                <span className="rounded-full bg-primary/10 px-2 py-0.5 font-bold text-primary">
                                  {pct > 0 ? `${pct}% watched` : "Started"}
                                </span>
                              ) : null}
                              {timeSpent > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                                  <Clock size={11} />
                                  {formatDurationCompact(timeSpent)}
                                </span>
                              )}
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => void handleDownload(e, item)}
                            title="Download tutorial"
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:border-primary/30 hover:text-primary"
                          >
                            <Download size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </CourseSectionShell>

      {activeMedia && (
        <MediaViewerModal
          media={activeMedia}
          onClose={() => setActiveMediaId(null)}
          onProgressUpdate={handleProgressUpdate}
        />
      )}
    </div>
  );
}
