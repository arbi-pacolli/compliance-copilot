from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.missing_information import get_missing_information
from app.models import Case
from app.schemas.dashboard import DashboardSummary


router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=DashboardSummary)
def get_dashboard_summary(db: Session = Depends(get_db)):
    cases = db.query(Case).all()

    recent_cases = (
        db.query(Case)
        .order_by(Case.updated_at.desc(), Case.id.asc())
        .limit(5)
        .all()
    )

    return {
        "total_cases": len(cases),
        "pending_reviews": sum(case.status == "pending" for case in cases),
        "missing_information": sum(
            bool(get_missing_information(
                case,
                include_transaction_context=False,
            ))
            for case in cases
        ),
        "completed": sum(case.status == "completed" for case in cases),
        "recent_cases": [
            {
                "id": case.id,
                "client_name": case.client_name,
                "account_purpose": case.account_purpose,
                "status": case.status,
                "updated_at": case.updated_at,
                "missing_information": get_missing_information(
                    case,
                    include_transaction_context=False,
                ),
            }
            for case in recent_cases
        ],
    }
