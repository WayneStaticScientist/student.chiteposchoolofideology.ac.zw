"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Loader2,
  PlayCircle,
  Radio,
  Search,
  Sparkles,
  UserCheck,
  UserX,
} from "lucide-react";

import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { getStudentSchedules } from "@/services/api";

interface StudentScheduleItem {
  _id: string;
  title: string;
  summary?: string;
  startTime: string;
  endedAt?: string;
  status: "scheduled" | "live" | "completed";
  attendanceThresholdPercent?: number;
  sessionDurationSeconds?: number;
  courseId?: {
    _id: string;
    title: string;
    code: string;
  } | null;
  lecturerId?: {
    firstName?: string;
    lastName?: string;
    email?: string;
  } | null;
  myAttendance?: {
    status: "Present" | "Absent" | "Late" | "Pending";
    watchedSeconds: number;
    watchPercent: number;
    attendanceCredited: boolean;
  };
}

interface StudentSchedulesSummary {
  totalSchedules: number;
  liveCount: number;
  upcomingCount: number;
  pastCount: number;
  attendedPastCount: number;
  attendanceRate: number;
  totalWatchedSeconds: number;
}

type StatusTab = "all" | "live" | "upcoming" | "past";

function formatDuration(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function formatSessionDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function bucketOf(s: StudentScheduleItem): "live" | "upcoming" | "past" {
  if (s.status === "live") return "live";
  if (s.status === "completed") return "past";
  return new Date(s.startTime).getTime() < Date.now() ? "past" : "upcoming";
}

const ATTENDANCE_BADGE: Record<
  "Present" | "Late" | "Absent" | "Pending",
  string
> = {
  Present: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Late: "bg-amber-50 text-amber-700 border-amber-200",
  Absent: "bg-rose-50 text-rose-700 border-rose-200",
  Pending: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function StudentSchedulesPage() {
  const [schedules, setSchedules] = useState<StudentScheduleItem[]>([]);
  const [summary, setSummary] = useState<StudentSchedulesSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebouncedValue(searchQuery, 200);
  const [courseFilter, setCourseFilter] = useState("all");
  const [statusTab, setStatusTab] = useState<StatusTab>("all");

  useEffect(() => {
    const fetchSchedules = async () => {
      try {
        const res = await getStudentSchedules();
        setSchedules(res.schedules ?? []);
        setSummary(res.summary ?? null);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    void fetchSchedules();
  }, []);

  const courseOptions = useMemo(() => {
    const map = new Map<string, { _id: string; code: string; title: string }>();
    for (const s of schedules) {
      if (s.courseId?._id) {
        map.set(s.courseId._id, s.courseId);
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.code.localeCompare(b.code),
    );
  }, [schedules]);

  const counts = useMemo(() => {
    let live = 0;
    let upcoming = 0;
    let past = 0;
    for (const s of schedules) {
      const b = bucketOf(s);
      if (b === "live") live += 1;
      else if (b === "upcoming") upcoming += 1;
      else past += 1;
    }
    return { all: schedules.length, live, upcoming, past };
  }, [schedules]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return schedules.filter((s) => {
      if (courseFilter !== "all" && s.courseId?._id !== courseFilter) {
        return false;
      }
      if (statusTab !== "all" && bucketOf(s) !== statusTab) {
        return false;
      }
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        (s.summary ?? "").toLowerCase().includes(q) ||
        (s.courseId?.title ?? "").toLowerCase().includes(q) ||
        (s.courseId?.code ?? "").toLowerCase().includes(q)
      );
    });
  }, [schedules, courseFilter, statusTab, debouncedSearch]);

  const liveSessions = filtered.filter((s) => bucketOf(s) === "live");
  const upcomingSessions = filtered
    .filter((s) => bucketOf(s) === "upcoming")
    .sort(
      (a, b) =>
        new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
    );
  const pastSessions = filtered
    .filter((s) => bucketOf(s) === "past")
    .sort(
      (a, b) =>
        new Date(b.startTime).getTime() - new Date(a.startTime).getTime(),
    );

  if (loading) {
    return (
      <div className="flex h-full flex-1 items-center justify-center bg-slate-50">
        <Loader2 className="h-9 w-9 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="h-full flex-1 overflow-y-auto bg-slate-50 p-6 lg:p-10">
      <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary">
            <Sparkles size={13} />
            Live Classes & Attendance
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Broadcast Schedules
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Join live interactive lectures, prepare for upcoming sessions, and
            track your personal attendance history.
          </p>
        </div>
      </div>

      {/* Summary Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div
          className={`rounded-2xl border p-5 shadow-sm ${
            counts.live > 0
              ? "border-rose-200 bg-rose-50/70"
              : "border-slate-200 bg-white"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
            <span>Live Now</span>
            <Radio
              size={16}
              className={
                counts.live > 0 ? "text-rose-600 animate-pulse" : "text-slate-400"
              }
            />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {counts.live}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {counts.live > 0 ? "Streaming right now" : "No live class right now"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Upcoming</span>
            <CalendarClock size={16} className="text-sky-500" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {counts.upcoming}
          </p>
          <p className="mt-1 text-xs text-slate-500">Scheduled broadcasts</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Completed Lectures</span>
            <Calendar size={16} className="text-primary" />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {summary?.pastCount ?? counts.past}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Total watch time:{" "}
            {formatDuration(summary?.totalWatchedSeconds ?? 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-emerald-700">
            <span>My Attendance</span>
            <UserCheck size={16} className="text-emerald-600" />
          </div>
          <p className="mt-3 text-3xl font-bold text-emerald-800">
            {summary?.attendanceRate ?? 0}%
          </p>
          <p className="mt-1 text-xs text-emerald-700/80">
            {summary?.attendedPastCount ?? 0} of {summary?.pastCount ?? 0}{" "}
            completed attended
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search live or past classes by title, topic, or module code..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-800 outline-none focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/15"
            />
          </div>

          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 outline-none focus:border-primary"
          >
            <option value="all">All Modules</option>
            {courseOptions.map((c) => (
              <option key={c._id} value={c._id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          {(
            [
              { id: "all", label: "All", count: counts.all },
              { id: "live", label: "Live now", count: counts.live },
              { id: "upcoming", label: "Upcoming", count: counts.upcoming },
              { id: "past", label: "Past Lectures", count: counts.past },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                statusTab === tab.id
                  ? "bg-primary text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              {tab.id === "live" && tab.count > 0 && (
                <span className="h-2 w-2 rounded-full bg-rose-500 animate-pulse" />
              )}
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  statusTab === tab.id
                    ? "bg-white/20 text-white"
                    : "bg-slate-200/80 text-slate-600"
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Calendar className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="font-semibold text-slate-700">
            No matching classes found
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Try resetting your search or switching to another status tab.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* LIVE NOW */}
          {liveSessions.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-600 animate-pulse" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-rose-600">
                  Happening Live Now
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {liveSessions.map((s) => {
                  const threshold = s.attendanceThresholdPercent ?? 50;
                  const lecturerName = s.lecturerId
                    ? `${s.lecturerId.firstName ?? ""} ${s.lecturerId.lastName ?? ""}`.trim()
                    : "";
                  return (
                    <div
                      key={s._id}
                      className="flex flex-col justify-between rounded-2xl border border-rose-200 bg-white p-6 shadow-sm ring-1 ring-rose-100"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded-md bg-primary/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                            {s.courseId?.code ?? "LIVE"}{" "}
                            {s.courseId?.title ? `— ${s.courseId.title}` : ""}
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1 text-xs font-bold text-white">
                            <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                            LIVE
                          </span>
                        </div>

                        <h3 className="text-xl font-bold text-slate-900">
                          {s.title}
                        </h3>
                        {s.summary && (
                          <p className="text-sm text-slate-600">{s.summary}</p>
                        )}
                      </div>

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                        <div className="space-y-0.5 text-xs text-slate-500">
                          <p>Started {formatSessionDate(s.startTime)}</p>
                          <p className="font-medium text-slate-600">
                            {lecturerName ? `${lecturerName} · ` : ""}
                            Watch ≥{threshold}% for attendance credit
                          </p>
                        </div>

                        {s.courseId?._id && (
                          <Link
                            href={`/courses/${s.courseId._id}/live/${s._id}`}
                            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-rose-700"
                          >
                            <PlayCircle size={17} />
                            Join Live Class
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* UPCOMING */}
          {upcomingSessions.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2 text-slate-700">
                <CalendarClock size={18} className="text-sky-600" />
                <h2 className="text-base font-bold">Upcoming Broadcasts</h2>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {upcomingSessions.map((s) => {
                  const threshold = s.attendanceThresholdPercent ?? 50;
                  return (
                    <div
                      key={s._id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:border-primary/30 hover:shadow-md"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-primary">
                            {s.courseId?.code ?? "COURSE"}
                          </span>
                          <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                            Scheduled
                          </span>
                        </div>

                        <h3 className="text-base font-bold leading-snug text-slate-900">
                          {s.title}
                        </h3>
                        {s.courseId?.title && (
                          <p className="text-xs font-medium text-slate-500">
                            {s.courseId.title}
                          </p>
                        )}
                        {s.summary && (
                          <p className="text-xs text-slate-500 line-clamp-2">
                            {s.summary}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 space-y-3 border-t border-slate-100 pt-3.5">
                        <div className="flex items-center justify-between text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <Clock size={13} className="text-primary" />
                            {formatSessionDate(s.startTime)}
                          </span>
                          <span className="text-slate-400">
                            Req ≥{threshold}%
                          </span>
                        </div>

                        {s.courseId?._id && (
                          <Link
                            href={`/courses/${s.courseId._id}/live/${s._id}`}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2 text-xs font-bold text-primary transition-colors hover:bg-primary/20"
                          >
                            Enter Waiting Room
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* PAST LECTURES & MY ATTENDANCE */}
          {pastSessions.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2 text-slate-700">
                <CheckCircle2 size={18} className="text-emerald-600" />
                <h2 className="text-base font-bold">
                  Past Lectures & Attendance History
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-3.5">
                {pastSessions.map((s) => {
                  const att = s.myAttendance ?? {
                    status: s.status === "completed" ? "Absent" : "Pending",
                    watchedSeconds: 0,
                    watchPercent: 0,
                    attendanceCredited: false,
                  };
                  const threshold = s.attendanceThresholdPercent ?? 50;
                  const lecturerName = s.lecturerId
                    ? `${s.lecturerId.firstName ?? ""} ${s.lecturerId.lastName ?? ""}`.trim()
                    : "";

                  return (
                    <div
                      key={s._id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                    >
                      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            {s.courseId && (
                              <span className="rounded-md bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
                                {s.courseId.code} — {s.courseId.title}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                              <Clock size={12} />
                              {formatSessionDate(s.startTime)}
                            </span>
                            {(s.sessionDurationSeconds ?? 0) > 0 && (
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                                Duration{" "}
                                {formatDuration(s.sessionDurationSeconds ?? 0)}
                              </span>
                            )}
                            {lecturerName && (
                              <span className="text-xs text-slate-400">
                                · {lecturerName}
                              </span>
                            )}
                          </div>

                          <h3 className="text-base font-bold text-slate-900">
                            {s.title}
                          </h3>
                          {s.summary && (
                            <p className="text-xs text-slate-500 line-clamp-2">
                              {s.summary}
                            </p>
                          )}
                        </div>

                        {/* Personal Attendance Progress */}
                        <div className="flex shrink-0 flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-4">
                          <div className="w-48">
                            <div className="mb-1 flex items-center justify-between text-xs">
                              <span className="text-slate-500">
                                Watched {formatDuration(att.watchedSeconds)}
                              </span>
                              <span className="font-bold text-slate-800">
                                {att.watchPercent}%
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${
                                  att.watchPercent >= threshold
                                    ? "bg-emerald-500"
                                    : att.watchPercent > 0
                                      ? "bg-amber-400"
                                      : "bg-slate-300"
                                }`}
                                style={{
                                  width: `${Math.min(100, att.watchPercent)}%`,
                                }}
                              />
                            </div>
                            <p className="mt-1 text-[11px] text-slate-400">
                              Required threshold: {threshold}%
                            </p>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                              ATTENDANCE_BADGE[att.status]
                            }`}
                          >
                            {att.status === "Present" && (
                              <UserCheck size={13} />
                            )}
                            {att.status === "Absent" && <UserX size={13} />}
                            {att.status}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
      </div>
    </div>
  );
}
