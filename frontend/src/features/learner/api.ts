import { apiRequest } from "@/lib/api-client";
import { getAccessToken } from "@/lib/auth";
import type {
  AvailableSlot,
  BookLessonPayload,
  CancelLessonResponse,
  LearnerDashboardSummary,
  LearnerDocumentsPayload,
  LearnerInvoice,
  LearnerLesson,
  LearnerLicence,
  LearnerProfile,
  LearnerProfileUpdate,
  LearnerProgressLog,
  QuizAttemptsResponse,
  QuizQuestion,
  QuizSubmitResponse,
} from "@/features/learner/types";

export const learnerApi = {
  getDashboard: () => apiRequest<LearnerDashboardSummary>("/learner/dashboard"),
  getProfile: () => apiRequest<LearnerProfile>("/learner/profile"),
  updateProfile: (payload: LearnerProfileUpdate) =>
    apiRequest<LearnerProfile>("/learner/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  saveDocuments: (payload: LearnerDocumentsPayload) =>
    apiRequest<LearnerProfile>("/learner/profile/documents", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  uploadDocumentFile: async (
    docType: "id_proof_url" | "address_proof_url" | "photo_url",
    file: File
  ): Promise<{ data: LearnerProfile }> => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
    const token = getAccessToken();
    const formData = new FormData();
    formData.append("doc_type", docType);
    formData.append("file", file);

    const response = await fetch(`${baseUrl}/learner/profile/documents/upload`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: formData,
    });

    const json = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(json?.detail || json?.error?.detail || `Upload failed (${response.status})`);
    }
    return json;
  },
  saveSignature: (digital_signature_url: string) =>
    apiRequest<LearnerProfile>("/learner/profile/signature", {
      method: "POST",
      body: JSON.stringify({ digital_signature_url }),
    }),
  getSlots: (date: string, vehicleType: "CAR" | "SCOOTER", femaleOnly: boolean) =>
    apiRequest<AvailableSlot[]>(
      `/learner/slots?date=${encodeURIComponent(date)}&vehicle_type=${vehicleType}&female_only=${femaleOnly}`
    ),
  bookLesson: (payload: BookLessonPayload) =>
    apiRequest<LearnerLesson>("/learner/lessons/book", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  rescheduleLesson: (id: string, start_time: string, duration_mins?: number) =>
    apiRequest<LearnerLesson>(`/learner/lessons/${id}/reschedule`, {
      method: "PATCH",
      body: JSON.stringify({ start_time, duration_mins }),
    }),
  cancelLesson: (id: string, reason?: string) =>
    apiRequest<CancelLessonResponse>(`/learner/lessons/${id}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason: reason || null }),
    }),
  getLessons: () => apiRequest<LearnerLesson[]>("/learner/lessons"),
  getProgress: () => apiRequest<LearnerProgressLog[]>("/learner/progress"),
  getQuizQuestions: (category?: string) =>
    apiRequest<QuizQuestion[]>(
      category
        ? `/learner/quiz/questions?category=${encodeURIComponent(category)}`
        : "/learner/quiz/questions"
    ),
  submitQuiz: (
    answers: { question_id: string; selected_option: string }[],
    duration_seconds: number
  ) =>
    apiRequest<QuizSubmitResponse>("/learner/quiz/submit", {
      method: "POST",
      body: JSON.stringify({ answers, duration_seconds }),
    }),
  getQuizAttempts: () =>
    apiRequest<QuizAttemptsResponse>("/learner/quiz/attempts"),
  getLicence: () => apiRequest<LearnerLicence | null>("/learner/licence"),
  submitLicenceReview: (review_rating: number, review_text?: string) =>
    apiRequest<LearnerLicence>("/learner/licence/review", {
      method: "POST",
      body: JSON.stringify({ review_rating, review_text }),
    }),
  getPayments: () => apiRequest<LearnerInvoice[]>("/learner/payments"),
  getInvoiceById: (id: string) =>
    apiRequest<LearnerInvoice>(`/learner/invoices/${id}`),
  enrollCourse: (course_id: string) =>
    apiRequest<{
      enrollment: {
        id: string;
        course_id: string;
        status: string;
        total_lessons: number;
        lessons_completed: number;
        lessons_remaining: number;
      };
      invoice: LearnerInvoice;
    }>("/learner/enroll", {
      method: "POST",
      body: JSON.stringify({ course_id }),
    }),
  cancelEnrollment: (enrollmentId: string, reason?: string) =>
    apiRequest<{
      cancelled: boolean;
      enrollment_id: string;
      refund_review_amount: number;
      message: string;
    }>(`/learner/enrollments/${enrollmentId}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason: reason || null }),
    }),
  getQuotaLedger: () =>
    apiRequest<{
      total_consumed: number;
      total_freed: number;
      entries: {
        lesson_id: string;
        enrollment_id: string | null;
        start_time: string;
        status: string;
        lesson_kind: string;
        is_extra_lesson: boolean;
        consumes_quota: boolean;
        quota_impact: string;
        instructor_name: string;
        vehicle_code: string;
        reason: string | null;
      }[];
    }>("/learner/quota-ledger"),
  payInvoice: (payload: {
    invoice_id?: string;
    mode: "PARTIAL" | "FULL";
    amount?: number;
    method: "UPI" | "CARD" | "CASH";
    reference_no?: string;
  }) =>
    apiRequest<{
      payment: {
        id: string;
        invoice_id: string;
        amount: number;
        method: string;
        reference_no: string;
        paid_at: string;
      };
      invoice: {
        id: string;
        invoice_number: string;
        total_amount: number;
        amount_paid: number;
        balance_due: number;
        status: string;
      };
    }>("/learner/payments/pay", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
