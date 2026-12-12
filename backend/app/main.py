import asyncio
import json
import logging
import time
import uuid
from contextlib import asynccontextmanager, suppress

from fastapi import Depends, FastAPI, HTTPException, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import inspect, text
from sqlalchemy.orm import Session

from .config import settings, validate_production_settings
from .database import Base, engine, get_db
from .helpers import handoff_hash as _handoff_hash  # noqa: F401
from .helpers import sanitize_log_text
from .push import subuh_reminder_loop
from .rate_limit import extract_client_ip, limit_requests
from .routers import attendance, auth, owner, push, support
from .schemas import ClientErrorReport
from .storage import storage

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

@asynccontextmanager
async def lifespan(_app: FastAPI):
    reminder_task = (
        asyncio.create_task(subuh_reminder_loop()) if settings.push_enabled else None
    )
    yield
    if reminder_task is not None:
        reminder_task.cancel()
        with suppress(asyncio.CancelledError):
            await reminder_task


app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)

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


@app.post(
    "/v1/client-errors",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(limit_requests("client_errors", max_requests=30, window_seconds=60))],
)
def report_client_error(body: ClientErrorReport, request: Request):
    payload = json.dumps(
        {
            "event": "client_error",
            "message": sanitize_log_text(body.message, 2000),
            "stack": sanitize_log_text(body.stack, 8000),
            "url": sanitize_log_text(body.url, 500),
            "app_version": sanitize_log_text(body.app_version, 100),
            "user_agent": sanitize_log_text(request.headers.get("user-agent", ""), 300),
            "request_id": sanitize_log_text(str(getattr(request.state, "request_id", "")), 64),
        },
        separators=(",", ":"),
    )
    safe_payload = payload.replace("\r", " ").replace("\n", " ")
    logger.warning(safe_payload)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


app.include_router(auth.router)
app.include_router(attendance.router)
app.include_router(owner.router)
app.include_router(push.router)
app.include_router(support.router)
