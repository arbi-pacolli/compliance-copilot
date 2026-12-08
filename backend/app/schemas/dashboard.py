from datetime import datetime

from pydantic import BaseModel, ConfigDict


class RecentCaseSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    client_name: str
    account_purpose: str | None
    status: str
    updated_at: datetime
    missing_information: list[str]


class DashboardSummary(BaseModel):
    total_cases: int
    pending_reviews: int
    missing_information: int
    completed: int
    recent_cases: list[RecentCaseSummary]
