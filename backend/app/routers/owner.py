from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session, selectinload

from ..auth import get_current_user
from ..config import settings
from ..database import get_db
from ..helpers import has_verified_record_for_day, log_audit
from ..models import AttendanceRecord, Mosque, SupportRequest, User
from ..schemas import OwnerReviewRequest
from ..storage import storage

router = APIRouter(tags=["owner"])


@router.post("/v1/owner/attendance/{record_id}/review")
def owner_review_attendance(
    record_id: str,
    body: OwnerReviewRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.email.lower() not in settings.owner_email_list:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Owner access required.",
        )

    record = db.get(AttendanceRecord, record_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attendance record not found.")

    approved = body.action == "approve"
    if approved and record.status != "verified":
        if db.get_bind().dialect.name == "postgresql":
            db.execute(select(User.id).where(User.id == record.user_id).with_for_update())
        if has_verified_record_for_day(
            db,
            record.user_id,
            record.server_received_at,
            exclude_id=record.id,
        ):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Another verified Subuh record already exists for that date.",
            )

    record.status = "verified" if approved else "rejected"
    record.reason_summary = (
        "Owner approved after manual review"
        if approved
        else "Owner rejected after manual review"
    )
    log_audit(
        db,
        current_user.id,
        "attendance_record",
        record.id,
        "attendance_owner_reviewed",
        {"action": body.action},
    )
    db.commit()
    return {"ok": True, "status": record.status}


@router.get("/v1/owner/overview")
def owner_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.email.lower() not in settings.owner_email_list:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Owner access required.",
        )

    users = db.scalars(select(User).order_by(desc(User.created_at))).all()
    stat_rows = db.execute(select(AttendanceRecord.user_id, AttendanceRecord.status)).all()
    recent_records = db.scalars(
        select(AttendanceRecord)
        .options(selectinload(AttendanceRecord.checks))
        .order_by(desc(AttendanceRecord.created_at))
        .limit(200)
    ).all()
    mosques = db.scalars(select(Mosque)).all()
    support_rows = db.scalars(
        select(SupportRequest).order_by(desc(SupportRequest.created_at)).limit(100)
    ).all()

    user_by_id = {u.id: u for u in users}
    user_email_by_id = {u.id: u.email for u in users}
    mosque_name_by_id = {m.id: m.name for m in mosques}
    verified_by_user: dict[str, int] = {}
    total_by_user: dict[str, int] = {}
    verified_count = 0
    pending_count = 0
    rejected_count = 0
    for uid, rec_status in stat_rows:
        total_by_user[uid] = total_by_user.get(uid, 0) + 1
        if rec_status == "verified":
            verified_count += 1
            verified_by_user[uid] = verified_by_user.get(uid, 0) + 1
        elif rec_status == "pending_review":
            pending_count += 1
        elif rec_status == "rejected":
            rejected_count += 1

    return {
        "total_users": len(users),
        "total_records": len(stat_rows),
        "verified_records": verified_count,
        "pending_records": pending_count,
        "rejected_records": rejected_count,
        "storage_backend": "zero_retention" if not settings.store_raw_evidence else storage.backend_mode,
        "enforce_subuh_window": settings.enforce_subuh_window,
        "users": [
            {
                "id": u.id,
                "email": u.email,
                "display_name": u.display_name,
                "occupation": u.occupation,
                "created_at": u.created_at.isoformat(),
                "total_records": total_by_user.get(u.id, 0),
                "verified_records": verified_by_user.get(u.id, 0),
            }
            for u in users
        ],
        "recent_records": [
            {
                "id": r.id,
                "user_email": user_email_by_id.get(r.user_id, "-"),
                "mosque_name": mosque_name_by_id.get(r.mosque_id, "-"),
                "status": r.status,
                "reason_summary": r.reason_summary,
                "checks": [
                    {
                        "check_name": c.check_name,
                        "result": c.result,
                        "reason_code": c.reason_code,
                    }
                    for c in r.checks
                ],
                "created_at": r.created_at.isoformat(),
            }
            for r in recent_records
        ],
        "support_requests": [
            {
                "id": s.id,
                "user_id": s.user_id,
                "user_email": user_email_by_id.get(s.user_id, "-"),
                "user_name": user_by_id[s.user_id].display_name if s.user_id in user_by_id else "-",
                "category": s.category,
                "subject": s.subject,
                "message": s.message,
                "status": s.status,
                "created_at": s.created_at.isoformat(),
                "resolved_at": s.resolved_at.isoformat() if s.resolved_at else None,
            }
            for s in support_rows
        ],
    }


@router.post("/v1/owner/support/{request_id}/resolve")
def owner_resolve_support_request(
    request_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.email.lower() not in settings.owner_email_list:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Owner access required.",
        )

    row = db.get(SupportRequest, request_id)
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Support request not found.")

    if row.status == "resolved":
        row.status = "open"
        row.resolved_at = None
    else:
        row.status = "resolved"
        row.resolved_at = datetime.now(timezone.utc)

    log_audit(
        db,
        current_user.id,
        "support_request",
        row.id,
        "support_request_status_updated",
        {"status": row.status},
    )
    db.commit()
    return {"ok": True, "status": row.status}
