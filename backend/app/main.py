import asyncio
import hashlib
import hmac
import json
import logging
import math
import secrets
import time
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse, RedirectResponse
from pydantic import BaseModel, Field
from sqlalchemy import delete, desc, inspect, select, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload
from starlette.concurrency import run_in_threadpool

from .auth import (
    clear_session_cookie,
    create_session_token,
    get_current_user,
    parse_device_label,
    set_session_cookie,
    verify_google_credential,
)
from .config import settings, validate_production_settings
from .database import Base, engine, get_db
from .jakim import fetch_jakim_subuh_window
from .mosque_registry import verify_mosque_coordinates
from .models import (
    AttendanceRecord,
    AuditEvent,
    CaptureSession,
    LoginHandoff,
    Mosque,
    User,
    UserSession,
    VerificationCheck,
    new_uuid,
)
from .rate_limit import extract_client_ip, limit_requests
from .storage import make_evidence_key, storage
from .streak import compute_subuh_summary, to_malaysia_date
from .verification import (
    VERIFICATION_VERSION,
    CheckOutcome,
    compute_ahash_hex,
    decide_attendance_status,
    evaluate_geofence,
    evaluate_subuh_window,
    hamming_distance_hex,
    serialize_details,
    validate_image_bytes,
)

validate_production_settings(settings)


def _ensure_schema_columns() -> None:
    insp = inspect(engine)
    tables = set(insp.get_table_names())
    with engine.begin() as conn:
        if "users" in tables:
            user_cols = {c["name"] for c in insp.get_columns("users")}
            if "token_version" not in user_cols:
                conn.execute(
                    text("ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0")
                )
        if "mosques" in tables:
            mosque_cols = {c["name"] for c in insp.get_columns("mosques")}
            if "registry_status" not in mosque_cols:
                conn.execute(
                    text(
                        "ALTER TABLE mosques ADD COLUMN registry_status VARCHAR(32) NOT NULL DEFAULT 'unknown'"
                    )
                )
            if "registry_checked_at" not in mosque_cols:
                conn.execute(text("ALTER TABLE mosques ADD COLUMN registry_checked_at DATETIME"))


if settings.environment != "production":
    Base.metadata.create_all(bind=engine)
    _ensure_schema_columns()

logger = logging.getLogger("jomsubuh.api")
logger.setLevel(logging.INFO)
if not logger.handlers:
    _handler = logging.StreamHandler()
    _handler.setFormatter(logging.Formatter("%(message)s"))
    logger.addHandler(_handler)
logging.getLogger("uvicorn.access").setLevel(logging.WARNING)

app = FastAPI(title=settings.app_name, version="0.1.0")

if settings.trusted_host_list != ["*"]:
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.trusted_host_list)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers_and_request_log(request: Request, call_next):
    request_id = request.headers.get("x-request-id", "").strip()[:64] or uuid.uuid4().hex
    request.state.request_id = request_id
    started = time.perf_counter()

    response: Response | None = None
    content_length = request.headers.get("content-length")
    if content_length and request.url.path.startswith("/v1/"):
        try:
            body_size = int(content_length)
        except ValueError:
            body_size = 0
        is_upload = request.url.path in {
            "/v1/attendance/finalise",
            "/v1/attendance/check-in",
        }
        limit = settings.max_upload_bytes + 64 * 1024 if is_upload else settings.max_json_body_bytes
        if body_size > limit:
            response = JSONResponse(status_code=413, content={"detail": "Payload too large."})
            response.headers["Cache-Control"] = "no-store"

    if response is None:
        try:
            response = await call_next(request)
        except Exception:
            logger.exception(
                json.dumps(
                    {
                        "event": "request_failed",
                        "request_id": request_id,
                        "method": request.method,
                        "path": request.url.path,
                    },
                    separators=(",", ":"),
                )
            )
            raise

    duration_ms = round((time.perf_counter() - started) * 1000, 1)

    if settings.security_headers_enabled:
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(self), geolocation=(self), microphone=()"
        response.headers["Cross-Origin-Opener-Policy"] = "same-origin-allow-popups"
        response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"

    forwarded_proto = request.headers.get("x-forwarded-proto", "").split(",")[0].strip()
    if settings.hsts and (request.url.scheme == "https" or forwarded_proto == "https"):
        response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains; preload"

    if request.url.path.startswith("/v1/"):
        response.headers.setdefault("Cache-Control", "no-store")

    response.headers["X-Request-ID"] = request_id

    logger.info(
        json.dumps(
            {
                "event": "request",
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status": response.status_code,
                "duration_ms": duration_ms,
                "client_ip": extract_client_ip(request),
            },
            separators=(",", ":"),
        )
    )
    return response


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




class GoogleAuthRequest(BaseModel):
    credential: str = Field(..., min_length=4)


class UserOut(BaseModel):
    id: str
    email: str
    display_name: str
    occupation: str = ""
    avatar_url: str | None = None
    is_owner: bool = False


def _to_user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        display_name=user.display_name,
        occupation=user.occupation,
        avatar_url=user.avatar_url,
        is_owner=user.email.lower() in settings.owner_email_list,
    )


class UserUpdateRequest(BaseModel):
    display_name: str = Field(..., min_length=1, max_length=120)
    occupation: str = Field(default="", max_length=120)


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class SessionOut(BaseModel):
    id: str
    device_label: str
    is_current: bool
    created_at: str
    last_seen_at: str
    expires_at: str


class MosqueCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    mosque_type: str = Field(default="masjid", pattern="^(masjid|surau)$")
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    geofence_radius_m: int = Field(default=150, ge=50, le=500)
    location_source: str = Field(default="place_search", pattern="^(place_search|user_pin)$")


class MosqueOut(BaseModel):
    id: str
    name: str
    mosque_type: str
    latitude: float
    longitude: float
    geofence_radius_m: int
    location_source: str


class CaptureSessionRequest(BaseModel):
    mosque_id: str


class CaptureSessionOut(BaseModel):
    session_id: str
    nonce: str
    expires_at: str


class VerificationCheckOut(BaseModel):
    check_name: str
    result: str
    reason_code: str | None
    details: dict


class AttendanceRecordOut(BaseModel):
    id: str
    mosque_id: str
    mosque_name: str
    status: str
    reason_summary: str
    server_sha256: str
    server_received_at: str
    verification_version: str
    checks: list[VerificationCheckOut]




@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": app.version,
        "storage_backend": storage.backend_mode,
        "google_sso_configured": bool(settings.google_client_id),
        "enforce_subuh_window": settings.enforce_subuh_window,
    }


@app.get("/readyz")
def readyz(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database unavailable.",
        ) from exc
    return {"status": "ready"}


class ClientErrorReport(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    stack: str = Field(default="", max_length=8000)
    url: str = Field(default="", max_length=500)
    app_version: str = Field(default="", max_length=100)


def _sanitize_log_text(value: str, max_len: int) -> str:
    cleaned = value.replace("\r", " ").replace("\n", " ").replace("\t", " ")
    cleaned = "".join(" " if ord(ch) < 32 else ch for ch in cleaned)
    return cleaned[:max_len]


@app.post(
    "/v1/client-errors",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(limit_requests("client_errors", max_requests=30, window_seconds=60))],
)
def report_client_error(body: ClientErrorReport, request: Request):
    payload = json.dumps(
        {
            "event": "client_error",
            "message": _sanitize_log_text(body.message, 2000),
            "stack": _sanitize_log_text(body.stack, 8000),
            "url": _sanitize_log_text(body.url, 500),
            "app_version": _sanitize_log_text(body.app_version, 100),
            "user_agent": _sanitize_log_text(request.headers.get("user-agent", ""), 300),
            "request_id": _sanitize_log_text(str(getattr(request.state, "request_id", "")), 64),
        },
        separators=(",", ":"),
    )
    safe_payload = payload.replace("\r", " ").replace("\n", " ")
    logger.warning(safe_payload)
    return Response(status_code=status.HTTP_204_NO_CONTENT)




@app.post(
    "/v1/auth/google",
    response_model=AuthResponse,
    dependencies=[Depends(limit_requests("auth_google", max_requests=20, window_seconds=60))],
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

    # Prune expired sessions for this user so the table stays lean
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
    return AuthResponse(
        access_token=token,
        user=_to_user_out(user),
    )


@app.get("/v1/auth/me", response_model=UserOut)
def auth_me(
    request: Request,
    response: Response,
    current_user: User = Depends(get_current_user),
):
    bearer_token = getattr(request.state, "session_token", None)
    if bearer_token:
        set_session_cookie(response, bearer_token)
    return _to_user_out(current_user)


@app.patch("/v1/auth/me", response_model=UserOut)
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
    return _to_user_out(current_user)


@app.post("/v1/auth/logout")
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


HANDOFF_TTL_SECONDS = 5 * 60
HANDOFF_COOLDOWN_SECONDS = 30


class HandoffRedeemRequest(BaseModel):
    code: str = Field(..., pattern=r"^\d{8}$")


def _handoff_hash(code: str) -> str:
    return hmac.new(
        settings.jwt_secret_key.encode(),
        code.encode(),
        hashlib.sha256,
    ).hexdigest()


@app.post(
    "/v1/auth/handoff",
    dependencies=[Depends(limit_requests("auth_handoff", max_requests=5, window_seconds=60))],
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
                code_hash=_handoff_hash(code),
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


@app.post(
    "/v1/auth/handoff/redeem",
    response_model=AuthResponse,
    dependencies=[
        Depends(limit_requests("auth_handoff_redeem", max_requests=10, window_seconds=60))
    ],
)
def redeem_login_handoff(
    body: HandoffRedeemRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    code_hash = _handoff_hash(body.code)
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
    log_audit(db, user.id, "user", user.id, "login_handoff_redeemed")
    db.commit()
    db.refresh(user)

    token = create_session_token(user, session_id=session_row.id)
    set_session_cookie(response, token)
    return AuthResponse(
        access_token=token,
        user=_to_user_out(user),
    )


@app.get("/v1/auth/sessions", response_model=list[SessionOut])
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


@app.delete("/v1/auth/sessions/{session_id}")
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


@app.delete("/v1/auth/sessions")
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




@app.post(
    "/v1/mosques",
    response_model=MosqueOut,
    dependencies=[Depends(limit_requests("mosques_create", max_requests=20, window_seconds=60))],
)
def create_or_get_mosque(
    body: MosqueCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    name = body.name.strip()
    existing = db.scalar(
        select(Mosque).where(
            Mosque.created_by_user_id == current_user.id,
            Mosque.name == name,
            Mosque.latitude == body.latitude,
            Mosque.longitude == body.longitude,
        )
    )
    if existing is not None:
        return MosqueOut(
            id=existing.id,
            name=existing.name,
            mosque_type=existing.mosque_type,
            latitude=existing.latitude,
            longitude=existing.longitude,
            geofence_radius_m=existing.geofence_radius_m,
            location_source=existing.location_source,
        )

    registry_status: str | None = None
    registry_checked_at: datetime | None = None
    if settings.require_mosque_registry_verification:
        result = verify_mosque_coordinates(body.latitude, body.longitude)
        registry_status = "unknown" if result is None else ("verified" if result else "unverified")
        registry_checked_at = datetime.now(timezone.utc)

    mosque = Mosque(
        created_by_user_id=current_user.id,
        name=name,
        mosque_type=body.mosque_type,
        latitude=body.latitude,
        longitude=body.longitude,
        geofence_radius_m=body.geofence_radius_m,
        location_source=body.location_source,
        registry_status=registry_status,
        registry_checked_at=registry_checked_at,
    )
    db.add(mosque)
    db.flush()
    log_audit(db, current_user.id, "mosque", mosque.id, "mosque_saved")
    db.commit()
    db.refresh(mosque)
    return MosqueOut(
        id=mosque.id,
        name=mosque.name,
        mosque_type=mosque.mosque_type,
        latitude=mosque.latitude,
        longitude=mosque.longitude,
        geofence_radius_m=mosque.geofence_radius_m,
        location_source=mosque.location_source,
    )


@app.get("/v1/mosques", response_model=list[MosqueOut])
def list_my_mosques(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(Mosque)
        .where(Mosque.created_by_user_id == current_user.id)
        .order_by(desc(Mosque.created_at))
        .limit(20)
    ).all()
    return [
        MosqueOut(
            id=m.id,
            name=m.name,
            mosque_type=m.mosque_type,
            latitude=m.latitude,
            longitude=m.longitude,
            geofence_radius_m=m.geofence_radius_m,
            location_source=m.location_source,
        )
        for m in rows
    ]




@app.post(
    "/v1/capture-sessions",
    response_model=CaptureSessionOut,
    dependencies=[Depends(limit_requests("capture_sessions", max_requests=20, window_seconds=60))],
)
def create_capture_session(
    body: CaptureSessionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    mosque = db.get(Mosque, body.mosque_id)
    if mosque is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mosque not found.")

    raw_nonce = secrets.token_urlsafe(32)
    nonce_hash = hashlib.sha256(raw_nonce.encode("utf-8")).hexdigest()
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(seconds=settings.challenge_ttl_seconds)

    session = CaptureSession(
        user_id=current_user.id,
        mosque_id=mosque.id,
        nonce_hash=nonce_hash,
        issued_at=now,
        expires_at=expires_at,
        status="issued",
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    return CaptureSessionOut(
        session_id=session.id,
        nonce=raw_nonce,
        expires_at=expires_at.isoformat(),
    )




def _format_attendance(record: AttendanceRecord) -> AttendanceRecordOut:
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


def _has_verified_record_for_day(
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


async def _mosque_registry_check(mosque: Mosque, now: datetime) -> CheckOutcome:
    if not settings.require_mosque_registry_verification:
        return CheckOutcome("mosque_registry", "pass", None, {"enforced": False})

    checked_at = mosque.registry_checked_at
    if checked_at is not None and checked_at.tzinfo is None:
        checked_at = checked_at.replace(tzinfo=timezone.utc)
    stale = (
        mosque.registry_status not in {"verified", "unverified"}
        or checked_at is None
        or (now - checked_at).total_seconds() > settings.mosque_registry_ttl_seconds
    )
    if stale:
        result = await run_in_threadpool(
            verify_mosque_coordinates,
            mosque.latitude,
            mosque.longitude,
        )
        mosque.registry_status = "unknown" if result is None else ("verified" if result else "unverified")
        mosque.registry_checked_at = now

    if mosque.registry_status == "verified":
        return CheckOutcome("mosque_registry", "pass", None, {"enforced": True})

    return CheckOutcome(
        "mosque_registry",
        "warn",
        "MOSQUE_NOT_VERIFIED",
        {"enforced": True, "status": mosque.registry_status},
    )


@app.post(
    "/v1/attendance/check-in",
    response_model=AttendanceRecordOut,
    dependencies=[Depends(limit_requests("attendance_finalise", max_requests=15, window_seconds=60))],
)
@app.post(
    "/v1/attendance/finalise",
    response_model=AttendanceRecordOut,
    include_in_schema=False,
    dependencies=[Depends(limit_requests("attendance_finalise", max_requests=15, window_seconds=60))],
)
async def check_in_attendance(
    session_id: str = Form(...),
    nonce: str = Form(...),
    image: UploadFile = File(...),
    client_sha256: str | None = Form(default=None),
    latitude: float | None = Form(default=None),
    longitude: float | None = Form(default=None),
    location_accuracy_m: float | None = Form(default=None),
    subuh_ts: int | None = Form(default=None),
    syuruk_ts: int | None = Form(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)

    cap = db.get(CaptureSession, session_id)
    if cap is None or cap.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Capture session not found.")

    if cap.used_at is not None or cap.status != "issued":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Capture session nonce already used (replay blocked).",
        )

    exp = cap.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if now > exp:
        cap.status = "expired"
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Capture session expired. Please capture a fresh photo.",
        )

    expected_hash = hashlib.sha256(nonce.encode("utf-8")).hexdigest()
    if not secrets.compare_digest(expected_hash, cap.nonce_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid capture challenge nonce.",
        )

    # Consume the nonce atomically so two concurrent requests cannot both use it.
    consumed = db.execute(
        update(CaptureSession)
        .where(
            CaptureSession.id == cap.id,
            CaptureSession.user_id == current_user.id,
            CaptureSession.used_at.is_(None),
            CaptureSession.status == "issued",
        )
        .values(used_at=now, status="consumed")
    )
    if consumed.rowcount != 1:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Capture session nonce already used (replay blocked).",
        )
    db.commit()

    mosque = db.get(Mosque, cap.mosque_id)
    if mosque is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mosque not found.")

    # Bound the upload before decoding to avoid memory exhaustion.
    raw_bytes = await image.read(settings.max_upload_bytes + 1)
    if len(raw_bytes) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image upload: FILE_TOO_LARGE",
        )
    image_check, server_sha = await run_in_threadpool(
        validate_image_bytes,
        raw_bytes,
        settings.max_upload_bytes,
        settings.max_image_pixels,
    )
    if image_check.result == "fail":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid image upload: {image_check.reason_code}",
        )

    existing_dup = db.scalar(
        select(AttendanceRecord.id).where(AttendanceRecord.server_sha256 == server_sha).limit(1)
    )
    dup_check = (
        CheckOutcome("duplicate_hash", "fail", "EXACT_DUPLICATE_IMAGE", {"duplicate": True})
        if existing_dup
        else CheckOutcome("duplicate_hash", "pass", None, {"duplicate": False})
    )

    ahash = await run_in_threadpool(compute_ahash_hex, raw_bytes)
    similar_found = False
    if ahash and not existing_dup:
        recent_hashes = db.scalars(
            select(AttendanceRecord.perceptual_hash)
            .where(
                AttendanceRecord.user_id == current_user.id,
                AttendanceRecord.perceptual_hash.is_not(None),
            )
            .order_by(desc(AttendanceRecord.created_at))
            .limit(30)
        ).all()
        similar_found = any(
            h is not None and hamming_distance_hex(ahash, h) <= 3 for h in recent_hashes
        )

    perceptual_check = (
        CheckOutcome(
            "perceptual_similarity",
            "warn",
            "SIMILAR_IMAGE_DETECTED",
            {"similar": True},
        )
        if similar_found
        else CheckOutcome("perceptual_similarity", "pass", None, {"similar": False})
    )

    geo_check = evaluate_geofence(
        user_lat=latitude,
        user_lon=longitude,
        accuracy_m=location_accuracy_m,
        mosque_lat=mosque.latitude,
        mosque_lon=mosque.longitude,
        geofence_radius_m=mosque.geofence_radius_m,
    )

    async def _eval_window() -> CheckOutcome:
        if not settings.enforce_subuh_window:
            return evaluate_subuh_window(
                received_at=now,
                subuh_ts=subuh_ts,
                syuruk_ts=syuruk_ts,
                enforce=False,
            )
        jakim_window = await run_in_threadpool(
            fetch_jakim_subuh_window,
            mosque.latitude,
            mosque.longitude,
            now,
        )
        if jakim_window is None:
            return CheckOutcome(
                "subuh_window",
                "warn",
                "WINDOW_NOT_VERIFIED",
                {"enforced": True, "source": "jakim-unavailable"},
            )
        return evaluate_subuh_window(
            received_at=now,
            subuh_ts=jakim_window[0],
            syuruk_ts=jakim_window[1],
            enforce=True,
        )

    window_check, registry_check = await asyncio.gather(
        _eval_window(),
        _mosque_registry_check(mosque, now),
    )

    checks = [
        CheckOutcome("challenge_nonce", "pass", None, {"session_id": cap.id}),
        image_check,
        dup_check,
        perceptual_check,
        geo_check,
        registry_check,
        window_check,
    ]
    final_status, reason_summary = decide_attendance_status(checks)

    if final_status == "verified" and _has_verified_record_for_day(db, current_user.id, now):
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A verified Subuh record already exists for today.",
        )

    evidence_format = str(image_check.details.get("format", "JPEG")).upper()
    evidence_ext = {"PNG": "png", "WEBP": "webp"}.get(evidence_format, "jpg")
    evidence_mime = {"png": "image/png", "webp": "image/webp"}.get(evidence_ext, "image/jpeg")

    # Zero-retention: discard raw bytes unless explicitly enabled.
    attendance_id = new_uuid()
    if settings.store_raw_evidence:
        object_key = make_evidence_key(current_user.id, attendance_id, ext=evidence_ext)
        await run_in_threadpool(storage.save_bytes, object_key, raw_bytes, evidence_mime)
    else:
        object_key = f"ephemeral://{server_sha[:16]}"

    record = AttendanceRecord(
        id=attendance_id,
        user_id=current_user.id,
        mosque_id=mosque.id,
        capture_session_id=cap.id,
        object_key=object_key,
        server_sha256=server_sha,
        perceptual_hash=ahash,
        client_sha256=client_sha256,
        server_received_at=now,
        latitude=latitude,
        longitude=longitude,
        location_accuracy_m=location_accuracy_m,
        status=final_status,
        reason_summary=reason_summary,
        verification_version=VERIFICATION_VERSION,
    )
    db.add(record)
    db.flush()

    for chk in checks:
        db.add(
            VerificationCheck(
                attendance_record_id=record.id,
                check_name=chk.check_name,
                result=chk.result,
                reason_code=chk.reason_code,
                details_json=serialize_details(chk.details),
            )
        )

    log_audit(
        db,
        current_user.id,
        "attendance_record",
        record.id,
        "attendance_finalised",
        {"status": final_status, "storage": storage.backend_mode},
    )
    db.commit()
    db.refresh(record)

    return _format_attendance(record)


@app.get("/v1/attendance", response_model=list[AttendanceRecordOut])
def list_attendance(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(AttendanceRecord)
        .options(selectinload(AttendanceRecord.checks), selectinload(AttendanceRecord.mosque))
        .where(AttendanceRecord.user_id == current_user.id)
        .order_by(desc(AttendanceRecord.created_at))
        .limit(50)
    ).all()
    return [_format_attendance(r) for r in rows]


@app.get("/v1/attendance/summary")
def get_attendance_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        select(AttendanceRecord.server_received_at, AttendanceRecord.status).where(
            AttendanceRecord.user_id == current_user.id
        )
    ).all()
    return compute_subuh_summary([(r[0], r[1]) for r in rows])


@app.get("/v1/attendance/{record_id}", response_model=AttendanceRecordOut)
def get_attendance_detail(
    record_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.get(AttendanceRecord, record_id)
    # Enforce strict ownership (anti-IDOR: do not leak existence of another user's record)
    if record is None or record.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attendance record not found.")
    return _format_attendance(record)


@app.get("/v1/attendance/{record_id}/image")
def get_attendance_image(
    record_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.get(AttendanceRecord, record_id)
    if record is None or record.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attendance record not found.")

    if record.object_key.startswith("ephemeral://"):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Raw photo not retained (zero-retention privacy mode).",
        )

    presigned = storage.create_presigned_get_url(record.object_key, expires_in=120)
    if presigned:
        return RedirectResponse(url=presigned, status_code=status.HTTP_307_TEMPORARY_REDIRECT)

    try:
        data = storage.read_bytes(record.object_key)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence image missing.") from exc

    media_type = (
        "image/png"
        if record.object_key.endswith(".png")
        else "image/webp"
        if record.object_key.endswith(".webp")
        else "image/jpeg"
    )
    return Response(content=data, media_type=media_type)




@app.get("/v1/account/export")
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
        "attendance_records": [_format_attendance(r).model_dump() for r in records],
    }


@app.delete("/v1/account")
def delete_my_account(
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    records = db.scalars(
        select(AttendanceRecord).where(AttendanceRecord.user_id == current_user.id)
    ).all()

    # Delete stored private evidence objects first
    for rec in records:
        if not rec.object_key.startswith("ephemeral://"):
            storage.delete_object(rec.object_key)
        db.delete(rec)

    db.execute(delete(LoginHandoff).where(LoginHandoff.user_id == current_user.id))
    db.execute(delete(CaptureSession).where(CaptureSession.user_id == current_user.id))
    db.execute(delete(UserSession).where(UserSession.user_id == current_user.id))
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




class OwnerReviewRequest(BaseModel):
    action: str = Field(..., pattern="^(approve|reject)$")


@app.post("/v1/owner/attendance/{record_id}/review")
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
    if (
        approved
        and record.status != "verified"
        and _has_verified_record_for_day(
            db,
            record.user_id,
            record.server_received_at,
            exclude_id=record.id,
        )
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


@app.get("/v1/owner/overview")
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
    }
