// Surya (Instructor Portal) — thin API client. One method per backend endpoint.
import { apiRequest } from "@/lib/api-client";
import type {
  AvailabilityUpdateRequest,
  AvailabilityUpdateResponse,
  InstructorDashboardSummary,
  InstructorLearnerListItem,
  InstructorLessonItem,
  InstructorPayrollResponse,
  InstructorVehicleItem,
  LearnerHistoryDetail,
  LessonProgressPayload,
  LessonProgressResponse,
  ReportBreakdownPayload,
  ReportBreakdownResponse,
  StartLessonResponse,
} from "@/features/instructor/types";

export const instructorApi = {
  getDashboard: () => apiRequest<InstructorDashboardSummary>("/instructor/dashboard"),

  updateAvailability: (payload: AvailabilityUpdateRequest) =>
    apiRequest<AvailabilityUpdateResponse>("/instructor/availability", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  getTimetable: (params?: { start?: string; end?: string }) => {
    const query = new URLSearchParams();
    if (params?.start) query.set("start", params.start);
    if (params?.end) query.set("end", params.end);
    const qs = query.toString();
    return apiRequest<InstructorLessonItem[]>(`/instructor/timetable${qs ? `?${qs}` : ""}`);
  },

  startLesson: (lessonId: string) =>
    apiRequest<StartLessonResponse>(`/instructor/lessons/${lessonId}/start`, { method: "POST" }),

  getPendingNotes: () => apiRequest<InstructorLessonItem[]>("/instructor/lessons/pending-notes"),

  submitProgress: (lessonId: string, payload: LessonProgressPayload) =>
    apiRequest<LessonProgressResponse>(`/instructor/lessons/${lessonId}/progress`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  searchLearners: (q = "") => {
    const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
    return apiRequest<InstructorLearnerListItem[]>(`/instructor/learners${qs}`);
  },

  getLearnerHistory: (learnerId: string) =>
    apiRequest<LearnerHistoryDetail>(`/instructor/learners/${learnerId}/history`),

  getVehicles: () => apiRequest<InstructorVehicleItem[]>("/instructor/vehicles"),

  reportBreakdown: (vehicleId: string, payload: ReportBreakdownPayload) =>
    apiRequest<ReportBreakdownResponse>(`/instructor/vehicles/${vehicleId}/breakdown`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getPayroll: () => apiRequest<InstructorPayrollResponse>("/instructor/payroll"),
};
