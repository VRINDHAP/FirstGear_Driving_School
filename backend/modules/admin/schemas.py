"""Nandhana (Admin Portal) — Pydantic request/response schemas."""

from decimal import Decimal
from pydantic import BaseModel


class AdminDashboardSummary(BaseModel):
    period: str
    total_revenue_inr: Decimal
    outstanding_dues_inr: Decimal
    active_learners: int
    available_vehicles: int
    breakdown_vehicles: int
    expiring_licences_count: int
