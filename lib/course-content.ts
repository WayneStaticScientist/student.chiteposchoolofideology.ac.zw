import api from "@/services/api";

export interface MaterialProgress {
  downloaded: boolean;
  downloadCount: number;
  lastDownloadedAt?: string | null;
  hasRead: boolean;
  completed: boolean;
  completedAt?: string | null;
  timeSpentSeconds: number;
  progressPercent: number;
  firstOpenedAt?: string | null;
  lastAccessedAt?: string | null;
}

export interface CourseMedia {
  _id: string;
  title: string;
  url: string;
  type: string;
  progress?: MaterialProgress | null;
}

export function formatDurationCompact(seconds?: number | null): string {
  const s = Math.max(0, Math.floor(seconds ?? 0));
  if (s === 0) return "0s";
  const hours = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  return `${secs}s`;
}

export function updateMediaProgressInTopics<
  T extends { media?: CourseMedia[] },
>(topics: T[], mediaId: string, progress: MaterialProgress): T[] {
  return topics.map((topic) => ({
    ...topic,
    media: (topic.media ?? []).map((item) =>
      item._id === mediaId ? { ...item, progress } : item,
    ),
  }));
}

export interface CourseQuiz {
  _id: string;
  title: string;
  durationMinutes: number;
  questions: unknown[];
  totalQuestions?: number;
  attemptStatus?: string;
  score?: number;
}

export interface CourseTopic {
  _id: string;
  title: string;
  description: string;
  media: CourseMedia[];
  quizzes: CourseQuiz[];
}

export interface CourseSummary {
  _id: string;
  code: string;
  title: string;
  description?: string;
}

export function getAssetBaseUrl() {
  return (process.env.NEXT_PUBLIC_API_URL || "http://localhost:9991/api/v1").replace(
    "/api/v1",
    "",
  );
}

export function getAssetUrl(path: string) {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${getAssetBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

export function isNoteMedia(type: string) {
  return type === "pdf" || type === "image";
}

export function isTutorialMedia(type: string) {
  return type === "video" || type === "voice";
}

export async function fetchCourseBundle(courseId: string) {
  const [courseRes, topicsRes] = await Promise.all([
    api.get(`/courses/${courseId}`),
    api.get(`/topics/course/${courseId}`),
  ]);

  return {
    course: courseRes.data.course as CourseSummary,
    topics: topicsRes.data.topics as CourseTopic[],
  };
}
