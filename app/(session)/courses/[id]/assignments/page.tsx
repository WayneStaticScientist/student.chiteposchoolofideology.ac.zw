"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Loader2,
  Send,
  Upload,
} from "lucide-react";
import { toast } from "react-hot-toast";

import CourseSectionShell from "@/components/courses/CourseSectionShell";
import { getAssetUrl, type CourseSummary } from "@/lib/course-content";
import api, {
  getStudentCourseAssignments,
  submitCourseAssignment,
} from "@/services/api";

interface StudentAssignmentItem {
  _id: string;
  title: string;
  description?: string;
  dueDate: string;
  maxScore: number;
  allowFileSubmission: boolean;
  mySubmission?: {
    _id: string;
    textResponse?: string;
    fileUrl?: string;
    fileName?: string;
    submittedAt: string;
    status: "submitted" | "graded";
    score?: number;
    feedback?: string;
  } | null;
}

export default function StudentCourseAssignmentsPage() {
  const { id: courseId } = useParams<{ id: string }>();
  const [course, setCourse] = useState<CourseSummary | null>(null);
  const [assignments, setAssignments] = useState<StudentAssignmentItem[]>([]);
  const [locked, setLocked] = useState(false);
  const [lockReason, setLockReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [draftText, setDraftText] = useState<Record<string, string>>({});
  const [draftFile, setDraftFile] = useState<Record<string, File | null>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      const [courseRes, assignRes] = await Promise.all([
        api.get(`/courses/${courseId}`),
        getStudentCourseAssignments(courseId),
      ]);
      setCourse(courseRes.data.course);
      setLocked(Boolean(courseRes.data.moduleStatus?.isLocked));
      setLockReason(courseRes.data.moduleStatus?.lockReason ?? null);
      const items = (assignRes.assignments || []) as StudentAssignmentItem[];
      setAssignments(items);
      const initialTexts: Record<string, string> = {};
      for (const a of items) {
        if (a.mySubmission?.textResponse) {
          initialTexts[a._id] = a.mySubmission.textResponse;
        }
      }
      setDraftText(initialTexts);
    } catch {
      toast.error("Failed to load assignments");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (courseId) void load();
  }, [courseId]);

  const handleSubmit = async (a: StudentAssignmentItem) => {
    const text = draftText[a._id] ?? "";
    const file = draftFile[a._id] ?? null;
    if (!text.trim() && !file) {
      toast.error("Write a response or attach a file");
      return;
    }
    setSubmittingId(a._id);
    try {
      await submitCourseAssignment(a._id, { textResponse: text, file });
      toast.success("Assignment submitted");
      setDraftFile((prev) => ({ ...prev, [a._id]: null }));
      await load();
    } catch {
      toast.error("Failed to submit assignment");
    } finally {
      setSubmittingId(null);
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
        title="Assignments"
        locked={locked}
        lockReason={lockReason}
        description="View coursework deadlines, upload submissions, and check lecturer feedback."
      >
        {assignments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <ClipboardList className="mx-auto mb-3 text-slate-300" size={40} />
            <h2 className="text-lg font-bold text-slate-700">No assignments yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
              Your lecturer has not posted assignments for this module.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {assignments.map((a) => {
              const sub = a.mySubmission;
              const isGraded = sub?.status === "graded";
              return (
                <article
                  key={a._id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-bold text-amber-700">
                          <Clock size={12} />
                          Due {new Date(a.dueDate).toLocaleString()}
                        </span>
                        <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-bold text-primary">
                          Max {a.maxScore} pts
                        </span>
                      </div>
                      <h2 className="mt-2 text-lg font-bold text-slate-800">
                        {a.title}
                      </h2>
                      {a.description && (
                        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                          {a.description}
                        </p>
                      )}
                    </div>

                    {isGraded ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                        <CheckCircle2 size={14} />
                        Graded: {sub?.score}/{a.maxScore}
                      </span>
                    ) : sub ? (
                      <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-700">
                        Submitted
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500">
                        Not submitted
                      </span>
                    )}
                  </div>

                  {isGraded && sub?.feedback && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-sm text-emerald-900">
                      <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                        Lecturer feedback
                      </p>
                      <p className="mt-1">{sub.feedback}</p>
                    </div>
                  )}

                  {sub?.fileUrl && (
                    <a
                      href={getAssetUrl(sub.fileUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                    >
                      <ExternalLink size={13} />
                      Current file: {sub.fileName || "Submitted file"}
                    </a>
                  )}

                  {!isGraded && (
                    <div className="space-y-3 border-t border-slate-100 pt-4">
                      <textarea
                        rows={3}
                        value={draftText[a._id] ?? ""}
                        onChange={(e) =>
                          setDraftText((prev) => ({
                            ...prev,
                            [a._id]: e.target.value,
                          }))
                        }
                        placeholder="Write your submission response or notes..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-primary focus:bg-white"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        {a.allowFileSubmission ? (
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-primary/40">
                            <Upload size={14} />
                            {draftFile[a._id]?.name || "Attach file (PDF/DOCX)"}
                            <input
                              type="file"
                              onChange={(e) =>
                                setDraftFile((prev) => ({
                                  ...prev,
                                  [a._id]: e.target.files?.[0] || null,
                                }))
                              }
                              className="hidden"
                            />
                          </label>
                        ) : (
                          <span />
                        )}

                        <button
                          type="button"
                          disabled={submittingId === a._id}
                          onClick={() => void handleSubmit(a)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary/90 disabled:opacity-50"
                        >
                          {submittingId === a._id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Send size={14} />
                          )}
                          {sub ? "Update submission" : "Submit assignment"}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </CourseSectionShell>
    </div>
  );
}
