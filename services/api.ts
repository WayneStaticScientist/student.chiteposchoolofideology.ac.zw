import axios from "axios";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 401 &&
      !originalRequest?._retry &&
      !originalRequest?.url?.includes("/auth/login") &&
      !originalRequest?.url?.includes("/auth/refresh")
    ) {
      originalRequest._retry = true;
      try {
        const base =
          process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "/api/v1";
        await axios.post(`${base}/auth/refresh`, {}, { withCredentials: true });

        return api(originalRequest);
      } catch (err) {
        if (typeof window !== "undefined") {
          document.cookie =
            "accessToken=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
          document.cookie =
            "refreshToken=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
          window.location.href = "/login";
        }

        return Promise.reject(err);
      }
    }

    return Promise.reject(error);
  },
);

export type CourseDocumentCategory =
  | "government_id"
  | "zanupf_card"
  | "certificate"
  | "academic_results"
  | "other";

export type CourseDocumentRequirement = {
  key: string;
  label: string;
  category: CourseDocumentCategory;
  required: boolean;
  maxFiles: number;
};

export type PublicAcademicCourse = {
  _id: string;
  code: string;
  title: string;
  description: string;
  moduleCount: number;
  prerequisites: Array<{ _id: string; code: string; title: string }>;
  requiredDocuments?: CourseDocumentRequirement[];
};

export const getPublicAcademicCourses = async () => {
  const response = await api.get<{ courses: PublicAcademicCourse[] }>(
    "/academic-courses/public",
  );
  return response.data;
};

export const submitEnrollment = async (data: FormData | Record<string, unknown>) => {
  const response = await api.post(
    "/enrollments",
    data,
    data instanceof FormData
      ? { headers: { "Content-Type": "multipart/form-data" } }
      : undefined,
  );

  return response.data;
};

export const registerUser = async (data: any) => {
  const response = await api.post("/users/register", data);

  return response.data;
};

export const loginUser = async (data: any) => {
  const response = await api.post("/auth/login", data);

  return response.data;
};

export const checkEnrollmentStatus = async (data: {
  firstName: string;
  lastName: string;
  nationalId: string;
}) => {
  const response = await api.post("/enrollments/status", data);

  return response.data;
};

export const getEnrollmentByNationalId = async (nationalId: string) => {
  const response = await api.get(`/enrollments/${nationalId}`);

  return response.data;
};

export const getRegistrationRequirements = async (nationalId: string) => {
  const response = await api.get(
    `/enrollments/${nationalId}/registration-requirements`,
  );

  return response.data;
};

export const initiateRegistrationPayment = async (data: {
  nationalId: string;
  method: "ecocash" | "onemoney" | "paynow";
  phone?: string;
}) => {
  const response = await api.post("/payments/initiate-registration", data);

  return response.data;
};

export const checkRegistrationPaymentStatus = async (
  paymentId: string,
  nationalId: string,
) => {
  const response = await api.get(`/payments/registration/status/${paymentId}`, {
    params: { nationalId },
  });

  return response.data;
};

export const getStudentDashboard = async () => {
  const response = await api.get("/users/me/dashboard");

  return response.data;
};

export type StudentCourse = {
  _id: string;
  code: string;
  title: string;
  description?: string;
  credits?: number;
  weight?: number;
  attendanceWeight?: number;
  requireAllQuizzes?: boolean;
  programCourseId?: string | null;
  programCourseCode?: string | null;
  programCourseTitle?: string | null;
  isLocked?: boolean;
  lockReason?: string | null;
  isCompleted?: boolean;
  quizzesMet?: boolean;
  materialsMet?: boolean;
  materialProgressPercent?: number;
  instructor: string;
  progress: number;
  lastAccessedAt: string | null;
  theme: string;
  updates: { notes: number; tutorials: number; quizzes: number };
  counts: { notes: number; tutorials: number; quizzes: number };
  materialStats?: {
    total: number;
    read: number;
    downloaded: number;
    timeSpentSeconds: number;
  };
};

export type EnrolledCourseSummary = {
  _id: string;
  code: string;
  title: string;
  description?: string;
  moduleCount: number;
  completedModules: number;
  progress: number;
  certificate?: {
    certificateId: string;
    courseName?: string;
    certificateType?: string;
    heldAt?: string;
    issueDate: string;
  } | null;
};

export type StudentCertificate = {
  _id: string;
  certificateId: string;
  enrollmentId: string;
  studentName: string;
  nationalId: string;
  courseId: string | null;
  courseCode: string;
  courseTitle: string;
  courseName: string;
  certificateType: string;
  heldAt: string;
  issueDate: string;
  performanceSummary: string;
};

export const getMyCertificates = async () => {
  const response = await api.get<{ data: StudentCertificate[] }>("/certificates/my");
  return response.data;
};

export type PendingQuiz = {
  quizId: string;
  courseId: string;
  courseTitle: string;
  title: string;
  durationMinutes: number;
  status: "not-started" | "in-progress";
};

export const getStudentCourses = async () => {
  const response = await api.get<{
    courses: StudentCourse[];
    enrolledCourses?: EnrolledCourseSummary[];
    pendingQuiz: PendingQuiz | null;
  }>("/courses/student");

  return response.data;
};

export const startQuizAttempt = async (quizId: string) => {
  const response = await api.get(`/topics/quiz/${quizId}/start`);

  return response.data;
};

export const getQuizReview = async (quizId: string) => {
  const response = await api.get<{
    quizTitle: string;
    score: number;
    totalQuestions: number;
    completedAt?: string;
    attemptId: string;
  }>(`/topics/quiz/${quizId}/review`);

  return response.data;
};

export const submitQuizAttempt = async (attemptId: string, answers: any[]) => {
  const response = await api.post(`/topics/quiz-attempt/${attemptId}/submit`, {
    answers,
  });

  return response.data;
};

export const getCourseSchedules = async (courseId: string) => {
  const response = await api.get(`/live/course/${courseId}`);

  return response.data;
};

export const getStudentSchedules = async () => {
  const response = await api.get("/live/student");

  return response.data;
};

export const generateLiveToken = async (scheduleId: string) => {
  const response = await api.post(`/live/token/${scheduleId}`);

  return response.data;
};

export const getPaymentHistory = async () => {
  const response = await api.get("/payments/history");

  return response.data;
};

export const initiatePayment = async (data: {
  amount: number;
  method: string;
  phone?: string;
}) => {
  const response = await api.post("/payments/initiate", data);

  return response.data;
};

export const checkPaymentStatus = async (paymentId: string) => {
  const response = await api.get(`/payments/status/${paymentId}`);

  return response.data;
};

export const getStudentGrades = async () => {
  const response = await api.get("/users/me/grades");

  return response.data;
};

export const logout = async () => {
  const response = await api.post("/auth/logout");

  return response.data;
};

export const sendLiveAttendanceHeartbeat = async (
  scheduleId: string,
  seconds = 30,
) => {
  const response = await api.post(`/attendance/live/${scheduleId}/heartbeat`, {
    seconds,
  });
  return response.data;
};

export const getMyAttendanceHeatmap = async (params?: {
  courseId?: string;
  from?: string;
  to?: string;
}) => {
  const response = await api.get("/attendance/me/heatmap", { params });
  return response.data;
};

export const trackMaterialDownload = async (mediaId: string) => {
  const response = await api.post(`/topics/media/${mediaId}/download`);
  return response.data;
};

export const sendMaterialHeartbeat = async (
  mediaId: string,
  payload: { seconds?: number; progressPercent?: number },
) => {
  const response = await api.post(`/topics/media/${mediaId}/heartbeat`, payload);
  return response.data;
};

export const toggleMaterialCompleted = async (
  mediaId: string,
  completed: boolean,
) => {
  const response = await api.post(`/topics/media/${mediaId}/complete`, {
    completed,
  });
  return response.data;
};

export const getStudentCourseAssignments = async (courseId: string) => {
  const response = await api.get(`/courses/${courseId}/assignments`);
  return response.data;
};

export const submitCourseAssignment = async (
  assignmentId: string,
  data: { textResponse?: string; file?: File | null },
) => {
  if (data.file) {
    const form = new FormData();
    if (data.textResponse?.trim()) {
      form.append("textResponse", data.textResponse.trim());
    }
    form.append("file", data.file);
    const response = await api.post(`/courses/assignments/${assignmentId}/submit`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  }
  const response = await api.post(`/courses/assignments/${assignmentId}/submit`, {
    textResponse: data.textResponse?.trim() ?? "",
  });
  return response.data;
};

export const getStudentCourseAnnouncements = async (courseId: string) => {
  const response = await api.get(`/courses/${courseId}/announcements`);
  return response.data;
};

export const getAuthMe = async () => {
  const response = await api.get("/auth/me");
  return response.data;
};

export const registerFcmToken = async (token: string) => {
  const response = await api.post("/notifications/fcm-token", {
    token,
    portal: "student",
  });
  return response.data;
};

export const getMyNotifications = async (params?: {
  page?: number;
  limit?: number;
  unreadOnly?: boolean;
  category?: string;
}) => {
  const response = await api.get("/notifications", { params });
  return response.data;
};

export const getNotificationDetail = async (id: string) => {
  const response = await api.get(`/notifications/${id}`);
  return response.data;
};

export const markNotificationRead = async (id: string) => {
  const response = await api.patch(`/notifications/${id}/read`);
  return response.data;
};

export const markAllNotificationsRead = async () => {
  const response = await api.patch("/notifications/read-all");
  return response.data;
};

export const getChatContacts = async () => {
  const response = await api.get("/chat/contacts");
  return response.data;
};

export const getMyChatRooms = async () => {
  const response = await api.get("/chat/rooms");
  return response.data;
};

export const createChatRoom = async (data: {
  name?: string;
  description?: string;
  type: "course" | "group" | "direct";
  courseId?: string;
  participantIds?: string[];
  isCourseWide?: boolean;
}) => {
  const response = await api.post("/chat/rooms", data);
  return response.data;
};

export const getRoomMessages = async (roomId: string) => {
  const response = await api.get(`/chat/rooms/${roomId}/messages`);
  return response.data;
};

export const sendRoomMessage = async (roomId: string, content: string) => {
  const response = await api.post(`/chat/rooms/${roomId}/messages`, { content });
  return response.data;
};

export interface LivePreferencesPayload {
  disableLiveChatPopupsInPresentation?: boolean;
  notifyOnLiveMentionDuringPresentation?: boolean;
}

export const updateLivePreferences = async (data: LivePreferencesPayload) => {
  const response = await api.patch("/auth/me/preferences", data);
  return response.data as { preferences: Required<LivePreferencesPayload> };
};

export const changeMyPassword = async (data: {
  currentPassword: string;
  newPassword: string;
  revokeOtherSessions?: boolean;
}) => {
  const response = await api.post("/auth/change-password", data);
  return response.data;
};

export const getMySessions = async () => {
  const response = await api.get("/auth/sessions");
  return response.data;
};

export const revokeMySession = async (sessionId: string) => {
  const response = await api.delete(`/auth/sessions/${sessionId}`);
  return response.data;
};

export const revokeOtherSessions = async () => {
  const response = await api.post("/auth/sessions/revoke-others");
  return response.data;
};

export const uploadLiveChatAttachment = async (scheduleId: string, file: File) => {
  const form = new FormData();
  form.append("file", file);
  const response = await api.post(`/live/schedule/${scheduleId}/chat-upload`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data as {
    attachment: {
      url: string;
      name: string;
      mimeType: string;
      size: number;
      kind: "image" | "pdf" | "doc" | "file";
    };
  };
};

export default api;
