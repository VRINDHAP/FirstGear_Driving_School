import { apiRequest } from "@/lib/api-client";
import type {
  AvailabilityUpdateRequest,
  AvailabilityUpdateResponse,
  InstructorDashboardSummary,
  InstructorLessonItem,
  StartLessonResponse,
} from "@/features/instructor/types";

export const instructorApi = {
  getDashboard: () =>
    apiRequest<InstructorDashboardSummary>("/instructor/dashboard"),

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
    return apiRequest<InstructorLessonItem[]>(
      `/instructor/timetable${qs ? `?${qs}` : ""}`
    );
  },

  startLesson: (lessonId: string) =>
    apiRequest<StartLessonResponse>(`/instructor/lessons/${lessonId}/start`, {
      method: "POST",
    }),
};
