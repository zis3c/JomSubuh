import hashlib
import hmac
import json
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .models import AttendanceRecord, AuditEvent, User
from .schemas import AttendanceRecordOut, UserOut, VerificationCheckOut
from .streak import to_malaysia_date


def log_audit(
    db: Session,
    actor_user_id: str | None,
    entity_type: str,
    entity_id: str,
    event_type: str,
    metadata: dict | None = None,
) -> None:
    db.add(
        AuditEvent(
            actor_user_id=actor_user_id,
            entity_type=entity_type,
            entity_id=entity_id,
            event_type=event_type,
            event_metadata=json.dumps(metadata or {}),
        )
    )


def to_user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        display_name=user.display_name,
        occupation=user.occupation,
        avatar_url=user.avatar_url,
        is_owner=user.email.lower() in settings.owner_email_list,
    )


def format_attendance(record: AttendanceRecord) -> AttendanceRecordOut:
    return AttendanceRecordOut(
        id=record.id,
        mosque_id=record.mosque_id,
        mosque_name=record.mosque.name if record.mosque else "Mosque",
        status=record.status,
        reason_summary=record.reason_summary,
        server_sha256=record.server_sha256,
        server_received_at=record.server_received_at.isoformat(),
        verification_version=record.verification_version,
        checks=[
            VerificationCheckOut(
                check_name=c.check_name,
                result=c.result,
                reason_code=c.reason_code,
                details=json.loads(c.details_json or "{}"),
            )
            for c in record.checks
        ],
    )


def has_verified_record_for_day(
    db: Session,
    user_id: str,
    received_at: datetime,
    exclude_id: str | None = None,
) -> bool:
    day = to_malaysia_date(received_at)
    rows = db.execute(
        select(AttendanceRecord.id, AttendanceRecord.server_received_at).where(
            AttendanceRecord.user_id == user_id,
            AttendanceRecord.status == "verified",
        )
    ).all()
    return any(
        record_id != exclude_id and to_malaysia_date(record_time) == day
        for record_id, record_time in rows
    )


def handoff_hash(code: str) -> str:
    return hmac.new(
        settings.jwt_secret_key.encode(),
        code.encode(),
        hashlib.sha256,
    ).hexdigest()


def sanitize_log_text(value: str, max_len: int) -> str:
    cleaned = value.replace("\r", " ").replace("\n", " ").replace("\t", " ")
    cleaned = "".join(" " if ord(ch) < 32 else ch for ch in cleaned)
    return cleaned[:max_len]
