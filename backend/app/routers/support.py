from fastapi import APIRouter, Depends
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..helpers import log_audit
from ..models import SupportRequest, User, new_uuid
from ..rate_limit import limit_user_requests
from ..schemas import SupportRequestCreate

router = APIRouter(tags=["support"])


def _serialize_support(row: SupportRequest) -> dict:
    return {
        "id": row.id,
        "category": row.category,
        "subject": row.subject,
        "message": row.message,
        "status": row.status,
        "created_at": row.created_at.isoformat(),
        "resolved_at": row.resolved_at.isoformat() if row.resolved_at else None,
    }


@router.get("/v1/support")
def list_my_support_requests(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(SupportRequest)
        .where(SupportRequest.user_id == current_user.id)
        .order_by(desc(SupportRequest.created_at))
        .limit(20)
    ).all()
    return [_serialize_support(r) for r in rows]


@router.post(
    "/v1/support",
    dependencies=[Depends(limit_user_requests("support_submit", max_requests=5, window_seconds=60))],
)
def create_support_request(
    body: SupportRequestCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = SupportRequest(
        id=new_uuid(),
        user_id=current_user.id,
        category=body.category,
        subject=body.subject.strip(),
        message=body.message.strip(),
        status="open",
    )
    db.add(row)
    log_audit(
        db,
        current_user.id,
        "support_request",
        row.id,
        "support_request_created",
        {"category": row.category},
    )
    db.commit()
    db.refresh(row)
    return _serialize_support(row)
