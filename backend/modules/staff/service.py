"""Vrindha (Staff / Tutor Desk) — Business logic & database queries."""

from datetime import date, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from modules.staff.schemas import StaffDashboardSummary
from shared.models import (
    Enquiry,
    EnquiryStatus,
    Invoice,
    InvoiceStatus,
    Learner,
    LicenceApplication,
)


def get_staff_dashboard(db: Session) -> StaffDashboardSummary:
    pending_enquiries = db.execute(
        select(func.count(Enquiry.id)).where(
            Enquiry.status.in_([EnquiryStatus.NEW, EnquiryStatus.FOLLOW_UP, EnquiryStatus.TRIAL_BOOKED])
        )
    ).scalar_one()

    pending_kyc = db.execute(
        select(func.count(Learner.id)).where(Learner.kyc_verified.is_(False))
    ).scalar_one()

    cutoff = date.today() + timedelta(days=30)
    expiring_licences = db.execute(
        select(func.count(LicenceApplication.id)).where(
            LicenceApplication.ll_expiry_date.is_not(None),
            LicenceApplication.ll_expiry_date <= cutoff,
        )
    ).scalar_one()

    unpaid_invoices = db.execute(
        select(func.count(Invoice.id)).where(
            Invoice.status.in_([InvoiceStatus.UNPAID, InvoiceStatus.PARTIAL])
        )
    ).scalar_one()

    return StaffDashboardSummary(
        pending_enquiries_count=int(pending_enquiries),
        pending_kyc_count=int(pending_kyc),
        expiring_licences_count=int(expiring_licences),
        unpaid_invoices_count=int(unpaid_invoices),
    )
