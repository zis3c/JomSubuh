import ipaddress
import time

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import delete, select, text
from sqlalchemy.orm import Session

from .auth import get_current_user
from .config import settings
from .database import get_db
from .models import RateLimitHit, User

GLOBAL_CLEANUP_INTERVAL_SECONDS = 300
GLOBAL_RETENTION_SECONDS = 60 * 60
GLOBAL_CLEANUP_LOCK_KEY = "rate_limit_cleanup"
_last_global_cleanup = 0.0


class SlidingWindowRateLimiter:
    """Database-backed sliding-window limiter shared across app instances."""

    def check(self, db: Session, key: str, max_requests: int, window_seconds: int) -> None:
        now = time.time()
        if db.get_bind().dialect.name == "postgresql":
            # shortcut: SQLite dev has no advisory locks; Postgres production serializes each bucket.
            db.execute(
                text("SELECT pg_advisory_xact_lock(hashtext(:key))"),
                {"key": key},
            )

        global _last_global_cleanup
        if now - _last_global_cleanup >= GLOBAL_CLEANUP_INTERVAL_SECONDS:
            can_cleanup = True
            if db.get_bind().dialect.name == "postgresql":
                can_cleanup = bool(
                    db.execute(
                        text("SELECT pg_try_advisory_xact_lock(hashtext(:key))"),
                        {"key": GLOBAL_CLEANUP_LOCK_KEY},
                    ).scalar()
                )
            if can_cleanup:
                db.execute(
                    delete(RateLimitHit).where(
                        RateLimitHit.created_at < now - GLOBAL_RETENTION_SECONDS
                    )
                )
                _last_global_cleanup = now

        cutoff = now - window_seconds
        db.execute(
            delete(RateLimitHit).where(
                RateLimitHit.bucket_key == key,
                RateLimitHit.created_at < cutoff,
            )
        )
        timestamps = (
            db.execute(
                select(RateLimitHit.created_at)
                .where(RateLimitHit.bucket_key == key)
                .order_by(RateLimitHit.created_at.asc())
                .limit(max_requests)
            )
            .scalars()
            .all()
        )
        if len(timestamps) >= max_requests:
            retry_after = max(1, int(window_seconds - (now - timestamps[0])))
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Please wait before trying again.",
                headers={"Retry-After": str(retry_after)},
            )
        db.add(RateLimitHit(bucket_key=key, created_at=now))
        db.commit()

    def reset(self, db: Session) -> None:
        db.execute(delete(RateLimitHit))
        db.commit()


rate_limiter = SlidingWindowRateLimiter()


def _valid_ip(value: str) -> bool:
    try:
        ipaddress.ip_address(value)
        return True
    except ValueError:
        return False


def extract_client_ip(request: Request) -> str:
    peer = request.client.host if request.client else "unknown"
    if settings.trust_proxy_headers:
        # When proxied through Cloudflare, CF-Ray + CF-Connecting-IP are set by Cloudflare edge.
        cf_ray = request.headers.get("cf-ray", "").strip()
        cf_ip = request.headers.get("cf-connecting-ip", "").strip()
        if cf_ray and cf_ip and _valid_ip(cf_ip):
            return cf_ip
        # Behind Caddy, the rightmost X-Forwarded-For entry is appended by the trusted proxy;
        # never trust leftmost XFF entries which can be spoofed by clients.
        xff = request.headers.get("x-forwarded-for", "").strip()
        if xff:
            rightmost = xff.split(",")[-1].strip()
            if rightmost and _valid_ip(rightmost):
                return rightmost
    return peer


def limit_requests(bucket: str, max_requests: int, window_seconds: int):
    def _dependency(request: Request, db: Session = Depends(get_db)) -> None:
        if not settings.rate_limit_enabled:
            return
        client_ip = extract_client_ip(request)
        rate_limiter.check(db, f"{bucket}:{client_ip}", max_requests, window_seconds)

    return _dependency


def limit_user_requests(bucket: str, max_requests: int, window_seconds: int):
    def _dependency(
        db: Session = Depends(get_db),
        current_user: User = Depends(get_current_user),
    ) -> None:
        if not settings.rate_limit_enabled:
            return
        rate_limiter.check(
            db,
            f"{bucket}:user:{current_user.id}",
            max_requests,
            window_seconds,
        )

    return _dependency
