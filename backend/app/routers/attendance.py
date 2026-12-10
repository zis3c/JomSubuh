import asyncio
import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from fastapi.responses import RedirectResponse
from sqlalchemy import desc, func, select, update
from sqlalchemy.orm import Session, selectinload
from starlette.concurrency import run_in_threadpool

from ..auth import get_current_user
from ..config import settings
from ..database import get_db
from ..helpers import format_attendance, has_verified_record_for_day, log_audit
from ..jakim import fetch_jakim_subuh_window
from ..models import (
    AttendanceRecord,
    CaptureSession,
    Mosque,
    User,
    VerificationCheck,
    new_uuid,
)
from ..mosque_registry import verify_mosque_coordinates
from ..rate_limit import limit_user_requests
from ..schemas import (
    AttendanceRecordOut,
    CaptureSessionOut,
    CaptureSessionRequest,
    MosqueCreateRequest,
    MosqueOut,
)
from ..storage import make_evidence_key, storage
from ..streak import compute_subuh_summary
from ..verification import (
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

router = APIRouter(tags=["attendance"])


@router.post(
    "/v1/mosques",
    response_model=MosqueOut,
    dependencies=[Depends(limit_user_requests("mosques_create", max_requests=20, window_seconds=60))],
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

    mosque_count = db.scalar(
        select(func.count()).select_from(Mosque).where(Mosque.created_by_user_id == current_user.id)
    )
    if (mosque_count or 0) >= settings.max_mosques_per_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Mosque limit reached. Reuse a saved mosque instead.",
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
        geofence_radius_m=settings.default_geofence_radius_m,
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


@router.get("/v1/mosques", response_model=list[MosqueOut])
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


@router.post(
    "/v1/capture-sessions",
    response_model=CaptureSessionOut,
    dependencies=[Depends(limit_user_requests("capture_sessions", max_requests=20, window_seconds=60))],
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


@router.post(
    "/v1/attendance/check-in",
    response_model=AttendanceRecordOut,
    dependencies=[Depends(limit_user_requests("attendance_finalise", max_requests=15, window_seconds=60))],
)
@router.post(
    "/v1/attendance/finalise",
    response_model=AttendanceRecordOut,
    include_in_schema=False,
    dependencies=[Depends(limit_user_requests("attendance_finalise", max_requests=15, window_seconds=60))],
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
        geofence_radius_m=min(mosque.geofence_radius_m, settings.default_geofence_radius_m),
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

    if db.get_bind().dialect.name == "postgresql":
        # shortcut: SQLite dev ignores FOR UPDATE; Postgres production serializes the daily check.
        db.execute(select(User.id).where(User.id == current_user.id).with_for_update())

    if final_status == "verified" and has_verified_record_for_day(db, current_user.id, now):
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A verified Subuh record already exists for today.",
        )

    evidence_format = str(image_check.details.get("format", "JPEG")).upper()
    evidence_ext = {"PNG": "png", "WEBP": "webp"}.get(evidence_format, "jpg")
    evidence_mime = {"png": "image/png", "webp": "image/webp"}.get(evidence_ext, "image/jpeg")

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

    return format_attendance(record)


@router.get("/v1/attendance", response_model=list[AttendanceRecordOut])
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
    return [format_attendance(r) for r in rows]


@router.get("/v1/attendance/summary")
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


@router.get("/v1/attendance/{record_id}", response_model=AttendanceRecordOut)
def get_attendance_detail(
    record_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.get(AttendanceRecord, record_id)
    if record is None or record.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attendance record not found.")
    return format_attendance(record)


@router.get("/v1/attendance/{record_id}/image")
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
