"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Loader2, Megaphone, Pin } from "lucide-react";
import { toast } from "react-hot-toast";

import CourseSectionShell from "@/components/courses/CourseSectionShell";
import type { CourseSummary } from "@/lib/course-content";
import api, { getStudentCourseAnnouncements } from "@/services/api";

interface AnnouncementItem {
  _id: string;
  title: string;
  message: string;
  pinned: boolean;
  createdAt: string;
  lecturerId?: { firstName?: string; lastName?: string; email?: string } | null;
}

export default function StudentCourseAnnouncementsPage() {
  const { id: courseId } = useParams<{ id: string }>();
  const [course, setCourse] = useState<CourseSummary | null>(null);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [locked, setLocked] = useState(false);
  const [lockReason, setLockReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const [courseRes, annRes] = await Promise.all([
          api.get(`/courses/${courseId}`),
          getStudentCourseAnnouncements(courseId),
        ]);
        setCourse(courseRes.data.course);
        setLocked(Boolean(courseRes.data.moduleStatus?.isLocked));
        setLockReason(courseRes.data.moduleStatus?.lockReason ?? null);
        setAnnouncements(annRes.announcements || []);
      } catch {
        toast.error("Failed to load announcements");
      } finally {
        setLoading(false);
      }
    };
    if (courseId) void load();
  }, [courseId]);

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
        title="Announcements"
        locked={locked}
        lockReason={lockReason}
        description="Module notices and updates from your lecturer."
      >
        {announcements.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <Megaphone className="mx-auto mb-3 text-slate-300" size={40} />
            <h2 className="text-lg font-bold text-slate-700">
              No announcements yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
              Notices from your lecturer will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {announcements.map((a) => (
              <article
                key={a._id}
                className={`rounded-2xl border p-6 shadow-sm ${
                  a.pinned
                    ? "border-primary/30 bg-primary/5"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  {a.pinned && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                      <Pin size={10} />
                      Pinned
                    </span>
                  )}
                  <span>{new Date(a.createdAt).toLocaleString()}</span>
                </div>
                <h2 className="mt-2 text-lg font-bold text-slate-800">
                  {a.title}
                </h2>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                  {a.message}
                </p>
              </article>
            ))}
          </div>
        )}
      </CourseSectionShell>
    </div>
  );
}
