import pytest

from app.config import Settings, validate_production_settings


def production_settings(**overrides) -> Settings:
    values = {
        "environment": "production",
        "jwt_secret_key": "x" * 40,
        "google_client_id": "client-id",
        "cors_origins": "https://app.example.com",
        "enforce_subuh_window": True,
        "session_cookie_secure": True,
        "session_cookie_samesite": "lax",
    }
    values.update(overrides)
    return Settings(**values)


def test_valid_production_settings_pass():
    validate_production_settings(production_settings())


def test_production_rejects_default_jwt_secret():
    with pytest.raises(RuntimeError, match="JWT_SECRET_KEY"):
        validate_production_settings(
            production_settings(jwt_secret_key="dev-only-change-me-in-production-32bytes")
        )


def test_production_rejects_insecure_cookie_and_localhost_origin():
    with pytest.raises(RuntimeError, match="SESSION_COOKIE_SECURE"):
        validate_production_settings(production_settings(session_cookie_secure=False))
    with pytest.raises(RuntimeError, match="CORS_ORIGINS"):
        validate_production_settings(
            production_settings(cors_origins="http://localhost:5173")
        )


def test_production_rejects_disabled_subuh_enforcement():
    with pytest.raises(RuntimeError, match="ENFORCE_SUBUH_WINDOW"):
        validate_production_settings(production_settings(enforce_subuh_window=False))
