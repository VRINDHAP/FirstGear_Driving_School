"""Nandhana (Admin Portal) — Business logic & database queries."""

from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from modules.admin.schemas import AdminDashboardSummary
from shared.models import (
    Enrollment,
    EnrollmentStatus,
    Invoice,
    LicenceApplication,
    Vehicle,
    VehicleStatus,
)


def get_dashboard_summary(db: Session, period: str = "month") -> AdminDashboardSummary:
    total_revenue = db.execute(select(func.coalesce(func.sum(Invoice.amount_paid), 0))).scalar_one()
    outstanding_dues = db.execute(select(func.coalesce(func.sum(Invoice.balance_due), 0))).scalar_one()
    active_learners = db.execute(
        select(func.count(Enrollment.id)).where(Enrollment.status == EnrollmentStatus.ACTIVE)
    ).scalar_one()
    available_vehicles = db.execute(
        select(func.count(Vehicle.id)).where(Vehicle.status == VehicleStatus.AVAILABLE)
    ).scalar_one()
    breakdown_vehicles = db.execute(
        select(func.count(Vehicle.id)).where(Vehicle.status == VehicleStatus.BREAKDOWN)
    ).scalar_one()

    warning_cutoff = date.today() + timedelta(days=30)
    expiring_licences = db.execute(
        select(func.count(LicenceApplication.id)).where(
            LicenceApplication.ll_expiry_date.is_not(None),
            LicenceApplication.ll_expiry_date <= warning_cutoff,
        )
    ).scalar_one()

    return AdminDashboardSummary(
        period=period,
        total_revenue_inr=Decimal(str(total_revenue)),
        outstanding_dues_inr=Decimal(str(outstanding_dues)),
        active_learners=int(active_learners),
        available_vehicles=int(available_vehicles),
        breakdown_vehicles=int(breakdown_vehicles),
        expiring_licences_count=int(expiring_licences),
    )
