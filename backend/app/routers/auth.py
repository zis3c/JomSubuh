from datetime import datetime, timedelta, timezone
import math
import secrets

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import delete, desc, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..auth import (
    clear_session_cookie,
    create_session_token,
    get_current_user,
    parse_device_label,
    set_session_cookie,
    verify_google_credential,
)
from ..config import settings
from ..database import get_db
from ..helpers import format_attendance, handoff_hash, log_audit, to_user_out
from ..models import (
    AttendanceRecord,
    CaptureSession,
    LoginHandoff,
    Mosque,
    PushSubscription,
    SupportRequest,
    User,
    UserSession,
    new_uuid,
)
from ..rate_limit import limit_requests, limit_user_requests
from ..schemas import (
    AuthResponse,
    GoogleAuthRequest,
    HandoffRedeemRequest,
    SessionOut,
    UserOut,
    UserUpdateRequest,
)
from ..storage import storage

router = APIRouter(tags=["auth"])

HANDOFF_TTL_SECONDS = 5 * 60
HANDOFF_COOLDOWN_SECONDS = 30


@router.post(
    "/v1/auth/google",
    response_model=AuthResponse,
    dependencies=[Depends(limit_requests("auth_google", max_requests=120, window_seconds=60))],
)
def auth_google(
    body: GoogleAuthRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    info = verify_google_credential(body.credential)
    user = db.scalar(select(User).where(User.google_sub == info["sub"]))
    if user is None:
        user = User(
            google_sub=info["sub"],
            email=info["email"],
            display_name=info.get("name") or info["email"].split("@")[0],
            avatar_url=info.get("picture"),
        )
        db.add(user)
        db.flush()
        log_audit(db, user.id, "user", user.id, "user_registered_google_sso")
    else:
        user.display_name = info.get("name") or user.display_name
        user.avatar_url = info.get("picture") or user.avatar_url
        log_audit(db, user.id, "user", user.id, "user_logged_in_google_sso")

    now = datetime.now(timezone.utc)
    ua = request.headers.get("user-agent", "")[:255]
    session_row = UserSession(
        id=new_uuid(),
        user_id=user.id,
        device_label=parse_device_label(ua),
        user_agent=ua,
        created_at=now,
        last_seen_at=now,
        expires_at=now + timedelta(minutes=settings.jwt_expire_minutes),
    )
    db.add(session_row)
    db.execute(
        delete(UserSession).where(
            UserSession.user_id == user.id,
            UserSession.expires_at <= now,
        )
    )
    db.commit()
    db.refresh(user)

    token = create_session_token(user, session_id=session_row.id)
    set_session_cookie(response, token)
    return AuthResponse(access_token=token, user=to_user_out(user))


@router.get("/v1/auth/me", response_model=UserOut)
def auth_me(
    request: Request,
    response: Response,
    current_user: User = Depends(get_current_user),
):
    bearer_token = getattr(request.state, "session_token", None)
    if bearer_token:
        set_session_cookie(response, bearer_token)
    return to_user_out(current_user)


@router.patch("/v1/auth/me", response_model=UserOut)
def update_me(
    body: UserUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current_user.display_name = body.display_name.strip()
    current_user.occupation = body.occupation.strip()
    log_audit(db, current_user.id, "user", current_user.id, "user_profile_updated")
    db.commit()
    db.refresh(current_user)
    return to_user_out(current_user)


@router.post("/v1/auth/logout")
def auth_logout(
    request: Request,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session_id = getattr(request.state, "session_id", None)
    if session_id:
        user_session = db.get(UserSession, session_id)
        if user_session is not None and user_session.user_id == current_user.id:
            user_session.revoked_at = datetime.now(timezone.utc)
    else:
        current_user.token_version += 1
    log_audit(db, current_user.id, "user", current_user.id, "user_logged_out")
    db.commit()
    clear_session_cookie(response)
    return {"ok": True}


@router.post(
    "/v1/auth/handoff",
    dependencies=[Depends(limit_user_requests("auth_handoff", max_requests=5, window_seconds=60))],
)
def create_login_handoff(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    latest = db.scalar(
        select(LoginHandoff)
        .where(LoginHandoff.user_id == current_user.id)
        .order_by(desc(LoginHandoff.created_at))
        .limit(1)
    )
    if latest is not None:
        created_at = latest.created_at
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)
        remaining = HANDOFF_COOLDOWN_SECONDS - (now - created_at).total_seconds()
        if remaining > 0:
            retry_after = max(1, math.ceil(remaining))
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Please wait {retry_after} seconds before generating another login code.",
                headers={"Retry-After": str(retry_after)},
            )

    expires_at = now + timedelta(seconds=HANDOFF_TTL_SECONDS)
    db.execute(
        delete(LoginHandoff).where(
            LoginHandoff.user_id == current_user.id,
            LoginHandoff.used_at.is_(None),
        )
    )
    db.execute(
        delete(LoginHandoff).where(
            LoginHandoff.user_id == current_user.id,
            LoginHandoff.expires_at <= now,
        )
    )

    for _ in range(5):
        code = f"{secrets.randbelow(100_000_000):08d}"
        db.add(
            LoginHandoff(
                code_hash=handoff_hash(code),
                user_id=current_user.id,
                created_at=now,
                expires_at=expires_at,
            )
        )
        log_audit(db, current_user.id, "user", current_user.id, "login_handoff_created")
        try:
            db.commit()
            return {"code": code, "expires_at": expires_at.isoformat()}
        except IntegrityError:
            db.rollback()

    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Could not create a login code. Please try again.",
    )


@router.post(
    "/v1/auth/handoff/redeem",
    response_model=AuthResponse,
    dependencies=[
        Depends(limit_requests("auth_handoff_redeem", max_requests=30, window_seconds=60))
    ],
)
def redeem_login_handoff(
    body: HandoffRedeemRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    code_hash = handoff_hash(body.code)
    row = db.get(LoginHandoff, code_hash)
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired login code.",
        )

    expires_at = row.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if row.used_at is not None or expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired login code.",
        )

    consumed = db.execute(
        update(LoginHandoff)
        .where(
            LoginHandoff.code_hash == code_hash,
            LoginHandoff.used_at.is_(None),
        )
        .values(used_at=now)
    )
    if consumed.rowcount != 1:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired login code.",
        )

    user = db.get(User, row.user_id)
    if user is None or user.account_status != "active":
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found or inactive.",
        )

    ua = request.headers.get("user-agent", "")[:255]
    session_row = UserSession(
        id=new_uuid(),
        user_id=user.id,
        device_label=f"PWA · {parse_device_label(ua)}",
        user_agent=ua,
        created_at=now,
        last_seen_at=now,
        expires_at=now + timedelta(minutes=settings.jwt_expire_minutes),
    )
    db.add(session_row)
    db.execute(
        delete(UserSession).where(
            UserSession.user_id == user.id,
            UserSession.expires_at <= now,
        )
    )
    log_audit(db, user.id, "user", user.id, "login_handoff_redeemed")
    db.commit()

    token = create_session_token(user, session_id=session_row.id)
    set_session_cookie(response, token)
    return AuthResponse(access_token=token, user=to_user_out(user))


@router.get("/v1/auth/sessions", response_model=list[SessionOut])
def list_my_sessions(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    current_session_id = getattr(request.state, "session_id", None)
    rows = db.scalars(
        select(UserSession)
        .where(
            UserSession.user_id == current_user.id,
            UserSession.revoked_at.is_(None),
            UserSession.expires_at > now,
        )
        .order_by(desc(UserSession.last_seen_at))
    ).all()
    return [
        SessionOut(
            id=row.id,
            device_label=row.device_label,
            is_current=row.id == current_session_id,
            created_at=row.created_at.isoformat(),
            last_seen_at=row.last_seen_at.isoformat(),
            expires_at=row.expires_at.isoformat(),
        )
        for row in rows
    ]


@router.delete("/v1/auth/sessions/{session_id}")
def revoke_my_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.get(UserSession, session_id)
    if row is None or row.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")
    if row.revoked_at is None:
        row.revoked_at = datetime.now(timezone.utc)
        log_audit(db, current_user.id, "user_session", row.id, "session_revoked")
        db.commit()
    return {"ok": True}


@router.delete("/v1/auth/sessions")
def revoke_other_sessions(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    current_session_id = getattr(request.state, "session_id", None)
    rows = db.scalars(
        select(UserSession).where(
            UserSession.user_id == current_user.id,
            UserSession.revoked_at.is_(None),
        )
    ).all()
    revoked_count = 0
    for row in rows:
        if row.id != current_session_id:
            row.revoked_at = now
            revoked_count += 1
    if revoked_count:
        log_audit(
            db,
            current_user.id,
            "user",
            current_user.id,
            "other_sessions_revoked",
            {"revoked_count": revoked_count},
        )
        db.commit()
    return {"ok": True, "revoked_count": revoked_count}


@router.get("/v1/account/export")
def export_my_data(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    records = db.scalars(
        select(AttendanceRecord)
        .where(AttendanceRecord.user_id == current_user.id)
        .order_by(desc(AttendanceRecord.created_at))
    ).all()
    log_audit(db, current_user.id, "user", current_user.id, "account_data_exported")
    db.commit()
    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "user": {
            "id": current_user.id,
            "email": current_user.email,
            "display_name": current_user.display_name,
            "created_at": current_user.created_at.isoformat(),
        },
        "attendance_records": [format_attendance(r).model_dump() for r in records],
    }


@router.delete("/v1/account")
def delete_my_account(
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    records = db.scalars(
        select(AttendanceRecord).where(AttendanceRecord.user_id == current_user.id)
    ).all()

    for rec in records:
        if not rec.object_key.startswith("ephemeral://"):
            storage.delete_object(rec.object_key)
        db.delete(rec)

    db.execute(delete(LoginHandoff).where(LoginHandoff.user_id == current_user.id))
    db.execute(delete(CaptureSession).where(CaptureSession.user_id == current_user.id))
    db.execute(delete(UserSession).where(UserSession.user_id == current_user.id))
    db.execute(delete(PushSubscription).where(PushSubscription.user_id == current_user.id))
    db.execute(delete(SupportRequest).where(SupportRequest.user_id == current_user.id))
    db.execute(
        update(Mosque)
        .where(Mosque.created_by_user_id == current_user.id)
        .values(created_by_user_id=None)
    )
    log_audit(db, None, "user", current_user.id, "account_deleted_by_user")
    db.delete(current_user)
    db.commit()
    clear_session_cookie(response)
    return {"deleted": True}
