from datetime import datetime, timedelta, timezone
from typing import Any

import jwt
from fastapi import Depends, HTTPException, Request, Response, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db
from .models import User, UserSession

bearer_scheme = HTTPBearer(auto_error=False)


def verify_google_credential(credential: str) -> dict[str, Any]:
    """
    Verifies a Google OIDC ID token using Google's public certs.
    In local development (when GOOGLE_CLIENT_ID is empty and allow_dev_google_mock=True),
    accepts `dev:<email>` tokens so the full flow can be tested without cloud setup.
    """
    if (
        settings.environment == "development"
        and settings.allow_dev_google_mock
        and not settings.google_client_id
        and credential.startswith("dev:")
    ):
        email = credential.removeprefix("dev:").strip().lower()
        if not email or "@" not in email:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid dev Google SSO email.",
            )
        name_part = email.split("@")[0].replace(".", " ").title()
        return {
            "sub": f"dev-google-{email}",
            "email": email,
            "name": name_part,
            "picture": None,
        }

    if not settings.google_client_id:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google SSO is not configured on the server (missing GOOGLE_CLIENT_ID).",
        )

    try:
        idinfo = google_id_token.verify_oauth2_token(
            credential,
            google_requests.Request(),
            settings.google_client_id,
            clock_skew_in_seconds=60,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid Google ID token: {exc}",
        ) from exc

    if not idinfo.get("email_verified", False):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google account email is not verified.",
        )

    return {
        "sub": idinfo["sub"],
        "email": idinfo["email"].lower(),
        "name": idinfo.get("name", ""),
        "picture": idinfo.get("picture"),
    }


def parse_device_label(user_agent: str) -> str:
    ua = user_agent or ""
    lower = ua.lower()

    if "iphone" in lower:
        os_name = "iPhone"
    elif "ipad" in lower:
        os_name = "iPad"
    elif "android" in lower:
        os_name = "Android"
    elif "windows" in lower:
        os_name = "Windows"
    elif "macintosh" in lower or "mac os" in lower:
        os_name = "macOS"
    elif "linux" in lower:
        os_name = "Linux"
    else:
        os_name = "Peranti Lain"

    if "edg/" in lower or "edgios" in lower or "edga" in lower:
        browser = "Edge"
    elif "firefox" in lower or "fxios" in lower:
        browser = "Firefox"
    elif "crios" in lower or ("chrome" in lower and "edg" not in lower):
        browser = "Chrome"
    elif "safari" in lower and "chrome" not in lower:
        browser = "Safari"
    else:
        browser = "Pelayar"

    return f"{browser} · {os_name}"


def create_session_token(user: User, session_id: str | None = None) -> str:
    now = datetime.now(timezone.utc)
    payload: dict[str, Any] = {
        "sub": user.id,
        "email": user.email,
        "ver": user.token_version,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=settings.jwt_expire_minutes)).timestamp()),
    }
    if session_id:
        payload["jti"] = session_id
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=settings.session_cookie_name,
        value=token,
        max_age=settings.jwt_expire_minutes * 60,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.session_cookie_samesite.lower(),
        path="/",
        domain=settings.session_cookie_domain or None,
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        key=settings.session_cookie_name,
        path="/",
        domain=settings.session_cookie_domain or None,
        secure=settings.cookie_secure,
        httponly=True,
        samesite=settings.session_cookie_samesite.lower(),
    )


SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def get_current_user(
    request: Request,
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    token: str | None = None
    auth_source: str | None = None
    if creds is not None and creds.credentials:
        token = creds.credentials
        auth_source = "bearer"
    else:
        token = request.cookies.get(settings.session_cookie_name)
        auth_source = "cookie"

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )

    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
        )
        user_id = payload.get("sub")
        token_version = int(payload.get("ver", 0))
        session_id = payload.get("jti")
    except (jwt.PyJWTError, TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token.",
        ) from exc

    user = db.get(User, user_id)
    if user is None or user.account_status != "active":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found or inactive.",
        )

    if user.token_version != token_version:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been revoked. Please sign in again.",
        )

    if session_id:
        user_session = db.get(UserSession, session_id)
        now = datetime.now(timezone.utc)
        if user_session is None or user_session.user_id != user.id or user_session.revoked_at is not None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session has been revoked. Please sign in again.",
            )
        exp = user_session.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp <= now:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session has expired. Please sign in again.",
            )
        last_seen = user_session.last_seen_at
        if last_seen.tzinfo is None:
            last_seen = last_seen.replace(tzinfo=timezone.utc)
        if (now - last_seen).total_seconds() >= 60:
            user_session.last_seen_at = now
            db.commit()

    request.state.session_id = session_id

    if auth_source == "bearer":
        request.state.session_token = token

    if auth_source == "cookie" and request.method not in SAFE_METHODS:
        origin = request.headers.get("origin", "")
        if not origin or origin not in settings.cors_origin_list:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cross-site request rejected.",
            )

    return user
