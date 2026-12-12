from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(Path(__file__).resolve().parent.parent / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "JomSubuh API"
    environment: str = "development"
    database_url: str = "sqlite:///./jomsubuh.db"

    # Google SSO
    google_client_id: str = ""
    allow_dev_google_mock: bool = True

    # Session JWT
    jwt_secret_key: str = "dev-only-change-me-in-production-32bytes"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24 * 7  # 7 days

    # CORS
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # HTTP security
    trusted_hosts: str = "*"
    trust_proxy_headers: bool = False
    rate_limit_enabled: bool = True
    security_headers_enabled: bool = True
    hsts_enabled: bool | None = None
    session_cookie_name: str = "jomsubuh_session"
    session_cookie_secure: bool | None = None
    session_cookie_samesite: str = "lax"
    session_cookie_domain: str = ""

    # JAKIM server-side prayer window (authoritative for attendance checks)
    jakim_api_base: str = "https://api.waktusolat.app"
    jakim_timeout_seconds: float = 5.0

    # Mosque registry verification (OSM Overpass)
    require_mosque_registry_verification: bool = True
    mosque_registry_radius_m: int = 150
    mosque_registry_ttl_seconds: int = 30 * 24 * 60 * 60
    overpass_api_urls: str = (
        "https://overpass-api.de/api/interpreter,"
        "https://overpass.kumi.systems/api/interpreter"
    )
    overpass_timeout_seconds: float = 5.0

    @property
    def overpass_url_list(self) -> list[str]:
        return [u.strip() for u in self.overpass_api_urls.split(",") if u.strip()]

    # Web Push (VAPID). Leave empty to disable background Subuh reminders.
    vapid_public_key: str = ""
    vapid_private_key: str = ""
    vapid_subject: str = "mailto:admin@jomsubuh.tech"
    push_reminder_lead_seconds: int = 15 * 60

    @property
    def push_enabled(self) -> bool:
        return bool(self.vapid_public_key and self.vapid_private_key)

    # Owner Inspector (comma-separated owner emails)
    owner_emails: str = ""

    # Cloudflare R2 (leave empty for private local dev storage)
    r2_endpoint_url: str = ""
    r2_access_key_id: str = ""
    r2_secret_access_key: str = ""
    r2_bucket_name: str = ""
    local_evidence_dir: str = str(Path(__file__).resolve().parent.parent / "local_evidence")

    # Verification policy defaults
    default_geofence_radius_m: int = 150
    max_mosques_per_user: int = 100
    max_upload_bytes: int = 8 * 1024 * 1024  # 8 MB
    max_json_body_bytes: int = 512 * 1024
    max_image_pixels: int = 25_000_000
    challenge_ttl_seconds: int = 300  # 5 minutes
    enforce_subuh_window: bool = True
    store_raw_evidence: bool = False  # Zero-retention by default: verify hashes in RAM without storing user photos

    @property
    def effective_database_url(self) -> str:
        rel_prefix = "sqlite:///./"
        if self.database_url.startswith(rel_prefix):
            repo_root = Path(__file__).resolve().parent.parent.parent
            return f"sqlite:///{(repo_root / self.database_url.removeprefix(rel_prefix)).as_posix()}"
        return self.database_url

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def trusted_host_list(self) -> list[str]:
        return [h.strip() for h in self.trusted_hosts.split(",") if h.strip()]

    @property
    def cookie_secure(self) -> bool:
        if self.session_cookie_secure is not None:
            return self.session_cookie_secure
        return self.environment == "production"

    @property
    def hsts(self) -> bool:
        if self.hsts_enabled is not None:
            return self.hsts_enabled
        return self.environment == "production"

    @property
    def owner_email_list(self) -> set[str]:
        return {e.strip().lower() for e in self.owner_emails.split(",") if e.strip()}

    @property
    def r2_configured(self) -> bool:
        return bool(
            self.r2_endpoint_url
            and self.r2_access_key_id
            and self.r2_secret_access_key
            and self.r2_bucket_name
        )


def validate_production_settings(config: Settings) -> None:
    if config.environment != "production":
        return

    problems: list[str] = []
    if (
        config.jwt_secret_key == "dev-only-change-me-in-production-32bytes"
        or len(config.jwt_secret_key) < 32
    ):
        problems.append("JWT_SECRET_KEY must be unique and at least 32 characters")
    if config.jwt_algorithm not in {"HS256", "HS512"}:
        problems.append("JWT_ALGORITHM must be HS256 or HS512")
    if not config.cookie_secure:
        problems.append("SESSION_COOKIE_SECURE must be true in production")
    if config.session_cookie_samesite.lower() not in {"lax", "strict", "none"}:
        problems.append("SESSION_COOKIE_SAMESITE must be lax, strict, or none")
    if not config.google_client_id:
        problems.append("GOOGLE_CLIENT_ID must be set in production")
    origins = config.cors_origin_list
    if not origins or any(
        origin.startswith(("http://localhost", "http://127.0.0.1")) for origin in origins
    ):
        problems.append("CORS_ORIGINS must list production HTTPS origins")
    if not config.enforce_subuh_window:
        problems.append("ENFORCE_SUBUH_WINDOW must be true in production")

    if problems:
        raise RuntimeError("Invalid production configuration: " + "; ".join(problems))


settings = Settings()
