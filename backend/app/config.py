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

    # Owner Inspector (comma-separated owner emails)
    owner_emails: str = "security@jomsubuh.invalid"

    # Cloudflare R2 (leave empty for private local dev storage)
    r2_endpoint_url: str = ""
    r2_access_key_id: str = ""
    r2_secret_access_key: str = ""
    r2_bucket_name: str = ""
    local_evidence_dir: str = str(Path(__file__).resolve().parent.parent / "local_evidence")

    # Verification policy defaults
    default_geofence_radius_m: int = 150
    max_upload_bytes: int = 8 * 1024 * 1024  # 8 MB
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


settings = Settings()
