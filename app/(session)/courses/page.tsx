"use client";
import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Download,
  GraduationCap,
  Layers,
  Loader2,
  Lock,
  PlayCircle,
  Search,
} from "lucide-react";
import Link from "next/link";

import { StudentCertificateModal } from "@/components/certificates/StudentCertificateModal";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import {
  getMyCertificates,
  getStudentCourses,
  type EnrolledCourseSummary,
  type PendingQuiz,
  type StudentCertificate,
  type StudentCourse,
} from "@/services/api";

type FilterMode = "all" | "active" | "pending";

function formatLastAccessed(iso: string | null) {
  if (!iso) return "Not started";

  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function ModuleCard({ course }: { course: StudentCourse }) {
  const locked = Boolean(course.isLocked);
  const completed = Boolean(course.isCompleted);
  const materialHref = (section: "notes" | "tutorials" | "quizzes") =>
    `/courses/${course._id}/${section}`;

  return (
    <article
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition-all ${
        locked
          ? "border-slate-200 opacity-85"
          : "border-slate-200 hover:border-primary/30 hover:shadow-md"
      }`}
    >
      <div className="h-1.5 bg-primary/15">
        <div
          className={`h-full transition-all duration-700 ${
            locked ? "bg-slate-300" : completed ? "bg-emerald-500" : "bg-primary"
          }`}
          style={{ width: `${course.progress}%` }}
        />
      </div>

      <div className="flex flex-1 flex-col p-6">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-md bg-primary/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-primary">
                {course.code}
              </span>
              {course.weight !== undefined && (
                <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-700">
                  Module #{course.weight}
                </span>
              )}
              {completed ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                  <CheckCircle2 size={11} />
                  Completed
                </span>
              ) : locked ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                  <Lock size={11} />
                  Locked
                </span>
              ) : null}
            </div>
            {course.programCourseTitle && (
              <p className="mt-2 text-xs font-bold uppercase tracking-wide text-amber-700">
                {course.programCourseCode ? `${course.programCourseCode} · ` : ""}
                {course.programCourseTitle}
              </p>
            )}
            <h3
              className={`mt-2 text-lg font-bold leading-snug transition-colors ${
                locked
                  ? "text-slate-600"
                  : "text-slate-800 group-hover:text-primary"
              }`}
            >
              {course.title}
            </h3>
          </div>
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              locked
                ? "bg-amber-50 text-amber-600"
                : "bg-primary/10 text-primary"
            }`}
          >
            {locked ? <Lock size={20} /> : <Layers size={22} />}
          </div>
        </div>

        <div className="mb-4 space-y-1 text-sm text-slate-500">
          <p className="font-medium text-slate-600">{course.instructor}</p>
          <p className="flex items-center gap-1.5">
            <Clock size={14} className="text-slate-400" />
            Last activity: {formatLastAccessed(course.lastAccessedAt)}
          </p>
        </div>

        {locked && course.lockReason && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-900">
            {course.lockReason}
          </div>
        )}

        <div className="mb-5">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-medium text-slate-500">Quiz completion</span>
            <span className="font-bold text-slate-800">{course.progress}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                locked ? "bg-slate-300" : "bg-primary"
              }`}
              style={{ width: `${course.progress}%` }}
            />
          </div>
          {(course.attendanceWeight ?? 0) > 0 && (
            <p className="mt-2 text-xs font-medium text-slate-600">
              Resources progress:{" "}
              <span className="font-bold">
                {course.materialProgressPercent ?? 0}%
              </span>{" "}
              / {course.attendanceWeight}% required
            </p>
          )}
          {course.materialStats && course.materialStats.total > 0 && (
            <p className="mt-1 text-xs text-slate-500">
              Materials: {course.materialStats.read}/{course.materialStats.total} read
              {course.materialStats.timeSpentSeconds > 0
                ? ` · ${Math.max(1, Math.round(course.materialStats.timeSpentSeconds / 60))}m spent`
                : ""}
            </p>
          )}
        </div>

        <div className="mt-auto grid grid-cols-3 gap-2">
          {locked ? (
            <>
              <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-2.5 text-slate-400">
                <Download size={18} />
                <span className="text-[11px] font-semibold">Notes</span>
              </div>
              <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-2.5 text-slate-400">
                <PlayCircle size={18} />
                <span className="text-[11px] font-semibold">Tutorials</span>
              </div>
              <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2 py-2.5 text-slate-400">
                <BrainCircuit size={18} />
                <span className="text-[11px] font-semibold">Quizzes</span>
              </div>
            </>
          ) : (
            <>
              <Link
                href={materialHref("notes")}
                className="relative flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50/80 px-2 py-2.5 text-slate-600 transition-colors hover:border-primary/30 hover:bg-primary/5 hover:text-primary"
              >
                {course.counts.notes > 0 && (
                  <span className="absolute -top-1.5 right-1 min-w-[1.125rem] rounded-full bg-primary px-1 text-[10px] font-bold leading-4 text-white">
                    {course.counts.notes}
                  </span>
                )}
                <Download size={18} />
                <span className="text-[11px] font-semibold">Notes</span>
              </Link>

              <Link
                href={materialHref("tutorials")}
                className="relative flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50/80 px-2 py-2.5 text-slate-600 transition-colors hover:border-primary/30 hover:bg-primary/5 hover:text-primary"
              >
                {course.counts.tutorials > 0 && (
                  <span className="absolute -top-1.5 right-1 min-w-[1.125rem] rounded-full bg-primary px-1 text-[10px] font-bold leading-4 text-white">
                    {course.counts.tutorials}
                  </span>
                )}
                <PlayCircle size={18} />
                <span className="text-[11px] font-semibold">Tutorials</span>
              </Link>

              <Link
                href={materialHref("quizzes")}
                className="relative flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50/80 px-2 py-2.5 text-slate-600 transition-colors hover:border-primary/30 hover:bg-primary/5 hover:text-primary"
              >
                {course.updates.quizzes > 0 && (
                  <span className="absolute -top-1.5 right-1 h-2.5 w-2.5 rounded-full bg-secondary ring-2 ring-white" />
                )}
                <BrainCircuit size={18} />
                <span className="text-[11px] font-semibold">Quizzes</span>
              </Link>
            </>
          )}
        </div>

        {locked ? (
          <div className="mt-4 inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm font-bold text-slate-500">
            <Lock size={15} />
            Locked — Finish previous module
          </div>
        ) : (
          <Link
            href={`/courses/${course._id}`}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-primary/90"
          >
            Open module
            <ArrowRight size={16} />
          </Link>
        )}
      </div>
    </article>
  );
}

export default function CourseView() {
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedQuery = useDebouncedValue(searchQuery, 350);
  const [filter, setFilter] = useState<FilterMode>("all");
  const [courses, setCourses] = useState<StudentCourse[]>([]);
  const [enrolledCourses, setEnrolledCourses] = useState<EnrolledCourseSummary[]>([]);
  const [certificates, setCertificates] = useState<StudentCertificate[]>([]);
  const [activeCert, setActiveCert] = useState<StudentCertificate | null>(null);
  const [pendingQuiz, setPendingQuiz] = useState<PendingQuiz | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const [data, certsRes] = await Promise.all([
          getStudentCourses(),
          getMyCertificates().catch(() => ({ data: [] })),
        ]);
        setCourses(data.courses || []);
        setEnrolledCourses(data.enrolledCourses || []);
        setCertificates(certsRes.data ?? []);
        setPendingQuiz(data.pendingQuiz ?? null);
      } catch (err) {
        console.error("Failed to fetch courses", err);
        setError("Could not load your modules. Please try again.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchCourses();
  }, []);

  const summary = useMemo(() => {
    const total = courses.length;
    const avgProgress =
      total === 0
        ? 0
        : Math.round(
            courses.reduce((sum, c) => sum + c.progress, 0) / total,
          );
    const pendingAssessments = courses
      .filter((c) => !c.isLocked)
      .reduce((sum, c) => sum + c.updates.quizzes, 0);

    return { total, avgProgress, pendingAssessments };
  }, [courses]);

  const filteredCourses = useMemo(() => {
    const needle = debouncedQuery.trim().toLowerCase();

    return courses.filter((c) => {
      const matchesSearch =
        !needle ||
        c.title?.toLowerCase().includes(needle) ||
        c.code?.toLowerCase().includes(needle) ||
        (c.programCourseTitle ?? "").toLowerCase().includes(needle);

      if (!matchesSearch) return false;

      if (filter === "active") return !c.isLocked && !c.isCompleted;
      if (filter === "pending") return !c.isLocked && c.updates.quizzes > 0;

      return true;
    });
  }, [courses, debouncedQuery, filter]);

  if (isLoading) {
    return (
      <div className="flex h-full flex-1 items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="animate-spin text-primary" size={40} />
          <p className="text-sm font-medium text-slate-500">Loading modules…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex-1 overflow-y-auto bg-slate-50 pb-16">
      <div className="print:hidden">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-8 lg:px-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                Learning
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-800">
                My Modules
              </h1>
              <p className="mt-2 max-w-2xl text-slate-500">
                Complete modules in order. Finish quizzes and required resources
                in each module to unlock the next.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center lg:w-auto">
              <div className="relative flex-1 sm:w-72">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={18}
                />
                <input
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/15"
                  placeholder="Search by title or code…"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl space-y-8 px-6 py-8 lg:px-10">
        {error && (
          <div className="rounded-xl border border-secondary/25 bg-secondary/5 px-4 py-3 text-sm text-secondary">
            {error}
          </div>
        )}

        {enrolledCourses.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Enrolled Course{enrolledCourses.length === 1 ? "" : "s"}
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {enrolledCourses.map((ec) => (
                <div
                  key={ec._id}
                  className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex rounded-md bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold uppercase text-primary">
                        {ec.code}
                      </span>
                      <h3 className="mt-2 text-lg font-bold text-slate-900">
                        {ec.title}
                      </h3>
                      {ec.description && (
                        <p className="mt-1 text-xs text-slate-500">
                          {ec.description}
                        </p>
                      )}
                    </div>
                    {ec.certificate && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
                          <Award size={13} />
                          Certified ({ec.certificate.certificateId})
                        </span>
                        {(() => {
                          const matchedCert =
                            certificates.find(
                              (c) =>
                                c.certificateId === ec.certificate?.certificateId ||
                                c.courseId === ec._id,
                            ) ?? null;
                          if (!matchedCert) return null;
                          return (
                            <button
                              type="button"
                              onClick={() => setActiveCert(matchedCert)}
                              className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-xs font-bold text-white hover:bg-primary/90"
                            >
                              View certificate
                            </button>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                  <div className="mt-4">
                    <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-600">
                      <span>
                        {ec.completedModules}/{ec.moduleCount} modules completed
                      </span>
                      <span>{ec.progress}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${ec.progress}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Layers size={22} />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">Modules</p>
                <p className="text-2xl font-bold text-slate-800">
                  {summary.total}
                </p>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <GraduationCap size={22} />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Average progress
                </p>
                <p className="text-2xl font-bold text-slate-800">
                  {summary.avgProgress}%
                </p>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <BrainCircuit size={22} />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Pending quizzes
                </p>
                <p className="text-2xl font-bold text-slate-800">
                  {summary.pendingAssessments}
                </p>
              </div>
            </div>
          </div>
        </div>

        {pendingQuiz && (
          <div className="overflow-hidden rounded-2xl border border-primary/20 bg-primary text-white shadow-sm">
            <div className="flex flex-col gap-5 p-6 md:flex-row md:items-center md:justify-between md:p-8">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide">
                  <BrainCircuit size={14} />
                  {pendingQuiz.status === "in-progress"
                    ? "Continue assessment"
                    : "Action required"}
                </span>
                <h2 className="mt-3 text-xl font-bold md:text-2xl">
                  {pendingQuiz.title}
                </h2>
                <p className="mt-2 text-sm text-white/85">
                  {pendingQuiz.courseTitle}
                  {pendingQuiz.durationMinutes > 0
                    ? ` · ${pendingQuiz.durationMinutes} min`
                    : ""}
                </p>
              </div>
              <Link
                href={`/courses/${pendingQuiz.courseId}/quiz/${pendingQuiz.quizId}`}
                className="inline-flex shrink-0 items-center justify-center rounded-xl bg-white px-6 py-3 text-sm font-bold text-primary transition-colors hover:bg-slate-50"
              >
                {pendingQuiz.status === "in-progress"
                  ? "Continue quiz"
                  : "Start quiz"}
              </Link>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: "All modules" },
              { id: "active", label: "Unlocked & in progress" },
              { id: "pending", label: "Pending quizzes" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                filter === item.id
                  ? "bg-primary text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-primary/30 hover:text-primary"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {filteredCourses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <BookOpen className="mx-auto mb-4 text-slate-300" size={44} />
            <h2 className="text-lg font-bold text-slate-700">No modules found</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
              {debouncedQuery.trim() || filter !== "all"
                ? "Try a different search term or filter."
                : "Modules for your enrolled course will appear here once your lecturers publish them."}
            </p>
            {(debouncedQuery.trim() || filter !== "all") && (
              <button
                type="button"
                className="mt-5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:border-primary/30 hover:text-primary"
                onClick={() => {
                  setSearchQuery("");
                  setFilter("all");
                }}
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {filteredCourses.map((course) => (
              <ModuleCard key={course._id} course={course} />
            ))}
          </div>
        )}
      </div>
      </div>

      <StudentCertificateModal
        certificate={activeCert}
        onClose={() => setActiveCert(null)}
      />
    </div>
  );
}
