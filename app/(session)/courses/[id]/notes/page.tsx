"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";
import { toast } from "react-hot-toast";

import CourseSectionShell from "@/components/courses/CourseSectionShell";
import MediaViewerModal from "@/components/courses/MediaViewerModal";
import {
  fetchCourseBundle,
  formatDurationCompact,
  getAssetUrl,
  isNoteMedia,
  updateMediaProgressInTopics,
  type CourseMedia,
  type CourseSummary,
  type CourseTopic,
  type MaterialProgress,
} from "@/lib/course-content";
import { toggleMaterialCompleted, trackMaterialDownload } from "@/services/api";

export default function CourseNotesPage() {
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
        toast.error("Failed to load notes");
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
        items: (topic.media || []).filter((m) => isNoteMedia(m.type)),
      }))
      .filter((group) => group.items.length > 0);
  }, [topics]);

  const allNotes = useMemo(() => grouped.flatMap((g) => g.items), [grouped]);
  const totalNotes = allNotes.length;
  const readCount = allNotes.filter(
    (m) => m.progress?.hasRead || m.progress?.completed,
  ).length;
  const completedCount = allNotes.filter((m) => m.progress?.completed).length;
  const downloadedCount = allNotes.filter((m) => m.progress?.downloaded).length;
  const totalSeconds = allNotes.reduce(
    (sum, m) => sum + (m.progress?.timeSpentSeconds ?? 0),
    0,
  );
  const readPct =
    totalNotes > 0 ? Math.round((readCount / totalNotes) * 100) : 0;

  const activeMedia = useMemo(
    () => allNotes.find((m) => m._id === activeMediaId) ?? null,
    [allNotes, activeMediaId],
  );

  const handleDownload = async (item: CourseMedia) => {
    try {
      const res = await trackMaterialDownload(item._id);
      if (res.progress) {
        handleProgressUpdate(item._id, res.progress);
      }
    } catch {
      /* still open/download file */
    }
    const url = getAssetUrl(item.url);
    const a = document.createElement("a");
    a.href = url;
    a.download = item.title || "material";
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleToggleCompleted = async (item: CourseMedia) => {
    const nextCompleted = !item.progress?.completed;
    try {
      const res = await toggleMaterialCompleted(item._id, nextCompleted);
      if (res.progress) {
        handleProgressUpdate(item._id, res.progress);
      }
      toast.success(
        nextCompleted ? "Marked as read" : "Marked as in progress",
      );
    } catch {
      toast.error("Failed to update reading progress");
    }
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
        Module not found.
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <CourseSectionShell
        course={course}
        title="Notes & readings"
        locked={locked}
        lockReason={lockReason}
        description="Download and review PDFs, documents, and reference images organised by topic."
      >
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <span className="font-semibold text-slate-800">
                {readCount}/{totalNotes} read
              </span>
              <span className="text-slate-500">
                {completedCount} completed
              </span>
              <span className="text-slate-500">
                {downloadedCount} downloaded
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-primary">
                <Clock size={14} />
                Time spent: {formatDurationCompact(totalSeconds)}
              </span>
            </div>
            <span className="text-xs font-bold text-slate-600">{readPct}%</span>
          </div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${readPct}%` }}
            />
          </div>
        </div>

        {grouped.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <FileText className="mx-auto mb-3 text-slate-300" size={40} />
            <h2 className="text-lg font-bold text-slate-700">No notes yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
              Your lecturer has not published reading materials for this course.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {grouped.map(({ topic, items }) => (
              <section key={topic._id}>
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-primary">
                  {topic.title}
                </h2>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {items.map((item) => {
                    const p = item.progress;
                    const isCompleted = Boolean(p?.completed);
                    const hasRead = Boolean(p?.hasRead || p?.completed);
                    const downloaded = Boolean(p?.downloaded);
                    const timeSpent = p?.timeSpentSeconds ?? 0;

                    return (
                      <article
                        key={item._id}
                        className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                              {item.type === "image" ? (
                                <ImageIcon size={20} />
                              ) : (
                                <FileText size={20} />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-800">
                                {item.title}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className="font-semibold uppercase tracking-wide text-slate-400">
                                  {item.type}
                                </span>
                                {isCompleted ? (
                                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700">
                                    Completed
                                  </span>
                                ) : hasRead ? (
                                  <span className="rounded-full bg-primary/10 px-2 py-0.5 font-bold text-primary">
                                    In progress
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-500">
                                    Not started
                                  </span>
                                )}
                                {downloaded && (
                                  <span className="rounded-full bg-sky-50 px-2 py-0.5 font-semibold text-sky-700">
                                    Downloaded {p?.downloadCount ? `(${p.downloadCount}×)` : ""}
                                  </span>
                                )}
                                {timeSpent > 0 && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                                    <Clock size={11} />
                                    {formatDurationCompact(timeSpent)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                          <button
                            type="button"
                            onClick={() => void handleToggleCompleted(item)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                              isCompleted
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                : "border-slate-200 text-slate-600 hover:border-emerald-300 hover:text-emerald-700"
                            }`}
                          >
                            <CheckCircle2 size={14} />
                            {isCompleted ? "Read" : "Mark read"}
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleDownload(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-primary/30 hover:text-primary"
                          >
                            <Download size={14} />
                            Download
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveMediaId(item._id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white hover:bg-primary/90"
                          >
                            <ExternalLink size={13} />
                            Open & read
                          </button>
                        </div>
                      </article>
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
