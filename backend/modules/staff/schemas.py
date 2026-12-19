"""Vrindha (Staff / Tutor Desk) — Pydantic request/response schemas."""

from pydantic import BaseModel


class StaffDashboardSummary(BaseModel):
    pending_enquiries_count: int
    pending_kyc_count: int
    expiring_licences_count: int
    unpaid_invoices_count: int
