export interface LearnerDashboardSummary {
  total_lessons: number;
  lessons_completed: number;
  lessons_remaining: number;
  kyc_verified: boolean;
  balance_due_inr: number;
  licence_stage: string | null;
}

export interface LearnerProfile {
  full_name: string;
  email: string;
  phone: string;
  date_of_birth: string | null;
  address: string | null;
  pickup_address: string | null;
  needs_pickup: boolean;
  prefers_female_instructor: boolean;
  has_existing_ll: boolean;
  id_proof_url: string | null;
  address_proof_url: string | null;
  photo_url: string | null;
  digital_signature_url: string | null;
  enrollment_signed_at: string | null;
  kyc_verified: boolean;
}

export interface LearnerProfileUpdate {
  date_of_birth?: string | null;
  address?: string | null;
  pickup_address?: string | null;
  needs_pickup?: boolean;
  prefers_female_instructor?: boolean;
  has_existing_ll?: boolean;
}

export interface LearnerLesson {
  id: string;
  lesson_kind: string;
  status: string;
  start_time: string;
  end_time: string;
  duration_mins: number;
  pickup_required: boolean;
  pickup_address: string | null;
  is_extra_lesson: boolean;
  extra_fee_charged: number;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  vehicles: {
    id: string;
    code: string;
    model_name: string;
    registration_no: string;
    vehicle_kind: string;
  } | null;
  instructors: {
    id: string;
    users: {
      full_name: string;
      phone: string;
      gender: string;
    } | null;
  } | null;
}

export interface LearnerPayment {
  id: string;
  amount: number;
  method: string;
  reference_no: string | null;
  paid_at: string;
}

export interface LearnerInvoice {
  id: string;
  invoice_number: string;
  school_fee: number;
  cgst_amount: number;
  sgst_amount: number;
  govt_rto_fee: number;
  total_amount: number;
  amount_paid: number;
  balance_due: number;
  status: string;
  due_date: string | null;
  created_at: string;
  payments: LearnerPayment[];
}
