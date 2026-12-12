import io
import os
import tempfile

import pytest
from fastapi.testclient import TestClient
from PIL import Image

# Isolate test DB and evidence storage before importing app
_tmp_dir = tempfile.mkdtemp(prefix="jomsubuh_test_")
os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(_tmp_dir, 'test.db')}"
os.environ["LOCAL_EVIDENCE_DIR"] = os.path.join(_tmp_dir, "evidence")
os.environ["ALLOW_DEV_GOOGLE_MOCK"] = "true"
os.environ["GOOGLE_CLIENT_ID"] = ""
os.environ["R2_ENDPOINT_URL"] = ""
os.environ["R2_ACCESS_KEY_ID"] = ""
os.environ["R2_SECRET_ACCESS_KEY"] = ""
os.environ["R2_BUCKET_NAME"] = ""
os.environ["ENFORCE_SUBUH_WINDOW"] = "false"
os.environ["REQUIRE_MOSQUE_REGISTRY_VERIFICATION"] = "false"
os.environ["RATE_LIMIT_ENABLED"] = "false"
os.environ["MAX_JSON_BODY_BYTES"] = "4096"
os.environ["MAX_UPLOAD_BYTES"] = "65536"
os.environ["SESSION_COOKIE_SECURE"] = "false"
os.environ["TRUST_PROXY_HEADERS"] = "false"
os.environ["OWNER_EMAILS"] = "owner@example.com"

from app.main import app  # noqa: E402

client = TestClient(app)


def make_jpeg_bytes(color: tuple[int, int, int] = (16, 185, 129)) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (120, 90))
    for x in range(120):
        for y in range(90):
            img.putpixel(
                (x, y),
                (
                    min(255, color[0] + x),
                    min(255, color[1] + y),
                    min(255, color[2] + (x + y) // 2),
                ),
            )
    img.save(buf, format="JPEG", quality=95)
    return buf.getvalue()


def login_dev_google(email: str) -> dict[str, str]:
    res = client.post("/v1/auth/google", json={"credential": f"dev:{email}"})
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_full_verified_subuh_flow_and_replay_protection():
    headers = login_dev_google("ahmad@example.com")

    me = client.get("/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "ahmad@example.com"

    # Save mosque
    mosque_res = client.post(
        "/v1/mosques",
        headers=headers,
        json={
            "name": "Masjid Negara",
            "mosque_type": "masjid",
            "latitude": 3.1419,
            "longitude": 101.6917,
            "geofence_radius_m": 150,
            "location_source": "place_search",
        },
    )
    assert mosque_res.status_code == 200
    mosque_id = mosque_res.json()["id"]

    # Create capture session
    cap_res = client.post(
        "/v1/capture-sessions",
        headers=headers,
        json={"mosque_id": mosque_id},
    )
    assert cap_res.status_code == 200
    cap = cap_res.json()

    # Submit valid fresh photo within geofence
    img_bytes = make_jpeg_bytes((10, 160, 100))
    fin_res = client.post(
        "/v1/attendance/check-in",
        headers=headers,
        data={
            "session_id": cap["session_id"],
            "nonce": cap["nonce"],
            "latitude": "3.1420",
            "longitude": "101.6918",
            "location_accuracy_m": "15",
        },
        files={"image": ("subuh.jpg", img_bytes, "image/jpeg")},
    )
    assert fin_res.status_code == 200, fin_res.text
    record = fin_res.json()
    assert record["status"] == "verified"
    assert record["reason_summary"] == "Evidence checks passed"

    # Replay attempt with the same nonce must be rejected (409)
    replay_res = client.post(
        "/v1/attendance/check-in",
        headers=headers,
        data={
            "session_id": cap["session_id"],
            "nonce": cap["nonce"],
            "latitude": "3.1420",
            "longitude": "101.6918",
        },
        files={"image": ("subuh.jpg", img_bytes, "image/jpeg")},
    )
    assert replay_res.status_code == 409

    # Duplicate image hash in a brand new session must be flagged as rejected
    cap2 = client.post(
        "/v1/capture-sessions",
        headers=headers,
        json={"mosque_id": mosque_id},
    ).json()
    dup_res = client.post(
        "/v1/attendance/check-in",
        headers=headers,
        data={
            "session_id": cap2["session_id"],
            "nonce": cap2["nonce"],
            "latitude": "3.1420",
            "longitude": "101.6918",
        },
        files={"image": ("subuh.jpg", img_bytes, "image/jpeg")},
    )
    assert dup_res.status_code == 200
    assert dup_res.json()["status"] == "rejected"
    assert "EXACT_DUPLICATE_IMAGE" in dup_res.json()["reason_summary"]

    # Anti-IDOR: another user cannot access Ahmad's attendance record or image
    other_headers = login_dev_google("badrul@example.com")
    idor_res = client.get(f"/v1/attendance/{record['id']}", headers=other_headers)
    assert idor_res.status_code == 404
    idor_img = client.get(f"/v1/attendance/{record['id']}/image", headers=other_headers)
    assert idor_img.status_code == 404

    # Zero-retention privacy: raw photo is discarded after verification, even for the record owner
    owner_img = client.get(f"/v1/attendance/{record['id']}/image", headers=headers)
    assert owner_img.status_code == 404
    assert "zero-retention" in owner_img.json()["detail"]

    summary = client.get("/v1/attendance/summary", headers=headers)
    assert summary.status_code == 200
    sdata = summary.json()
    assert sdata["current_streak"] == 1
    assert sdata["total_verified"] == 1
    assert len(sdata["last_14_days"]) == 14


def test_account_export_and_deletion():
    from app.database import SessionLocal
    from app.models import LoginHandoff, Mosque

    headers = login_dev_google("zainab@example.com")
    exp = client.get("/v1/account/export", headers=headers)
    assert exp.status_code == 200
    user_id = exp.json()["user"]["id"]
    assert exp.json()["user"]["email"] == "zainab@example.com"

    mosque = client.post(
        "/v1/mosques",
        headers=headers,
        json={
            "name": "Masjid Sebelum Padam",
            "mosque_type": "masjid",
            "latitude": 3.1390,
            "longitude": 101.6869,
        },
    )
    assert mosque.status_code == 200
    mosque_id = mosque.json()["id"]

    handoff = client.post("/v1/auth/handoff", headers=headers)
    assert handoff.status_code == 200

    deleted = client.delete("/v1/account", headers=headers)
    assert deleted.status_code == 200
    assert deleted.json()["deleted"] is True

    with SessionLocal() as db:
        retained = db.get(Mosque, mosque_id)
        assert retained is not None
        assert retained.created_by_user_id is None
        assert db.query(LoginHandoff).filter(LoginHandoff.user_id == user_id).count() == 0

    # Old token must no longer authenticate
    me_after = client.get("/v1/auth/me", headers=headers)
    assert me_after.status_code == 401


def test_streak_calculation_multi_day():
    from datetime import date, datetime, timedelta, timezone
    from app.streak import compute_subuh_summary

    myt = timezone(timedelta(hours=8))
    today = date(2026, 12, 4)
    recs = [
        (datetime(2026, 12, 4, 6, 5, tzinfo=myt), "verified"),
        (datetime(2026, 12, 3, 6, 10, tzinfo=myt), "verified"),
        (datetime(2026, 12, 2, 6, 15, tzinfo=myt), "verified"),
        (datetime(2026, 11, 29, 6, 15, tzinfo=myt), "verified"),
    ]
    res = compute_subuh_summary(recs, today_myt=today)
    assert res["current_streak"] == 3
    assert res["longest_streak"] == 3
    assert res["total_verified"] == 4


def test_invalid_file_upload_rejected():
    headers = login_dev_google("farah@example.com")
    mosque_id = client.post(
        "/v1/mosques",
        headers=headers,
        json={
            "name": "Surau Al-Ikhlas",
            "mosque_type": "surau",
            "latitude": 3.15,
            "longitude": 101.70,
        },
    ).json()["id"]
    cap = client.post(
        "/v1/capture-sessions",
        headers=headers,
        json={"mosque_id": mosque_id},
    ).json()

    res = client.post(
        "/v1/attendance/check-in",
        headers=headers,
        data={"session_id": cap["session_id"], "nonce": cap["nonce"]},
        files={"image": ("fake.jpg", b"not-a-real-image", "image/jpeg")},
    )
    assert res.status_code == 400


def test_blank_photo_is_rejected_instead_of_flagged_as_duplicate():
    headers = login_dev_google("blankphoto@example.com")
    mosque_id = client.post(
        "/v1/mosques",
        headers=headers,
        json={
            "name": "Masjid Gelap",
            "mosque_type": "masjid",
            "latitude": 3.15,
            "longitude": 101.70,
        },
    ).json()["id"]

    black = io.BytesIO()
    Image.new("RGB", (120, 90), color=(0, 0, 0)).save(black, format="JPEG", quality=82)

    for attempt in range(2):
        cap = client.post(
            "/v1/capture-sessions",
            headers=headers,
            json={"mosque_id": mosque_id},
        ).json()
        res = client.post(
            "/v1/attendance/check-in",
            headers=headers,
            data={
                "session_id": cap["session_id"],
                "nonce": cap["nonce"],
                "latitude": "3.15",
                "longitude": "101.70",
            },
            files={"image": (f"black-{attempt}.jpg", black.getvalue(), "image/jpeg")},
        )
        assert res.status_code == 400
        assert "BLANK_IMAGE" in res.json()["detail"]


def test_perceptual_similarity_routes_to_pending_review():
    headers = login_dev_google("luqman@example.com")
    mosque_id = client.post(
        "/v1/mosques",
        headers=headers,
        json={
            "name": "Masjid Al-Falah",
            "mosque_type": "masjid",
            "latitude": 3.10,
            "longitude": 101.60,
        },
    ).json()["id"]

    # First image with gradient pattern (non-uniform so aHash is distinct)
    img = Image.new("RGB", (120, 90))
    for x in range(120):
        for y in range(90):
            img.putpixel((x, y), (x * 2, y * 2, 120))
    buf1 = io.BytesIO()
    img.save(buf1, format="JPEG", quality=95)

    cap1 = client.post("/v1/capture-sessions", headers=headers, json={"mosque_id": mosque_id}).json()
    res1 = client.post(
        "/v1/attendance/check-in",
        headers=headers,
        data={
            "session_id": cap1["session_id"],
            "nonce": cap1["nonce"],
            "latitude": "3.10",
            "longitude": "101.60",
        },
        files={"image": ("first.jpg", buf1.getvalue(), "image/jpeg")},
    )
    assert res1.status_code == 200
    assert res1.json()["status"] == "verified"

    # Recompressed / resized version -> different SHA-256, same perceptual hash -> pending_review
    buf2 = io.BytesIO()
    img.resize((100, 75)).save(buf2, format="JPEG", quality=70)
    cap2 = client.post("/v1/capture-sessions", headers=headers, json={"mosque_id": mosque_id}).json()
    res2 = client.post(
        "/v1/attendance/check-in",
        headers=headers,
        data={
            "session_id": cap2["session_id"],
            "nonce": cap2["nonce"],
            "latitude": "3.10",
            "longitude": "101.60",
        },
        files={"image": ("recompressed.jpg", buf2.getvalue(), "image/jpeg")},
    )
    assert res2.status_code == 200
    assert res2.json()["status"] == "pending_review"
    assert "SIMILAR_IMAGE_DETECTED" in res2.json()["reason_summary"]


def test_rate_limiter_blocks_excess_requests():
    from app.database import SessionLocal
    from app.rate_limit import SlidingWindowRateLimiter

    db = SessionLocal()
    try:
        limiter = SlidingWindowRateLimiter()
        limiter.reset(db)
        limiter.check(db, "test:127.0.0.1", max_requests=2, window_seconds=60)
        limiter.check(db, "test:127.0.0.1", max_requests=2, window_seconds=60)
        with pytest.raises(Exception) as exc_info:
            limiter.check(db, "test:127.0.0.1", max_requests=2, window_seconds=60)
        assert getattr(exc_info.value, "status_code", None) == 429
        limiter.reset(db)
    finally:
        db.close()


def test_security_headers_and_readiness():
    health = client.get("/health")
    assert health.status_code == 200
    assert health.headers["x-content-type-options"] == "nosniff"
    assert health.headers["x-frame-options"] == "DENY"
    assert "content-security-policy" in health.headers
    assert health.headers["x-request-id"]
    assert health.json()["status"] == "ok"

    ready = client.get("/readyz")
    assert ready.status_code == 200
    assert ready.json()["status"] == "ready"


def test_cookie_session_csrf_and_logout_revocation():
    email = "cookieuser@example.com"
    login = client.post("/v1/auth/google", json={"credential": f"dev:{email}"})
    assert login.status_code == 200
    set_cookie = login.headers.get("set-cookie", "").lower()
    assert "jomsubuh_session=" in set_cookie
    assert "httponly" in set_cookie
    assert "samesite=lax" in set_cookie

    token_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    migrated = client.get("/v1/auth/me", headers=token_headers)
    assert "jomsubuh_session=" in migrated.headers.get("set-cookie", "")

    cookie_me = client.get("/v1/auth/me")
    assert cookie_me.status_code == 200
    assert cookie_me.json()["email"] == email

    csrf_blocked = client.post("/v1/auth/logout")
    assert csrf_blocked.status_code == 403

    logout = client.post(
        "/v1/auth/logout",
        headers={"Origin": "http://localhost:5173"},
    )
    assert logout.status_code == 200
    assert "jomsubuh_session=" in logout.headers.get("set-cookie", "")

    revoked_bearer = client.get("/v1/auth/me", headers=token_headers)
    assert revoked_bearer.status_code == 401


def test_client_error_reporting_endpoint():
    res = client.post(
        "/v1/client-errors",
        json={
            "message": "Example render failure",
            "stack": "Error: Example render failure\n    at App",
            "url": "http://localhost:5173/dashboard",
            "app_version": "test",
        },
    )
    assert res.status_code == 204

    invalid = client.post("/v1/client-errors", json={"message": ""})
    assert invalid.status_code == 422


def _submit_with_enforced_window(monkeypatch, email: str, jakim_window, color):
    import app.routers.attendance as attendance_module
    from app.config import settings

    monkeypatch.setattr(settings, "enforce_subuh_window", True)
    monkeypatch.setattr(attendance_module, "fetch_jakim_subuh_window", lambda *args: jakim_window)

    headers = login_dev_google(email)
    mosque_id = client.post(
        "/v1/mosques",
        headers=headers,
        json={
            "name": "Masjid Enforcement Test",
            "mosque_type": "masjid",
            "latitude": 3.1419,
            "longitude": 101.6917,
        },
    ).json()["id"]
    cap = client.post(
        "/v1/capture-sessions",
        headers=headers,
        json={"mosque_id": mosque_id},
    ).json()

    image = make_jpeg_bytes(color)
    return client.post(
        "/v1/attendance/check-in",
        headers=headers,
        data={
            "session_id": cap["session_id"],
            "nonce": cap["nonce"],
            "latitude": "3.1420",
            "longitude": "101.6918",
            "location_accuracy_m": "10",
        },
        files={"image": ("subuh.jpg", image, "image/jpeg")},
    )


def test_subuh_window_enforced_with_server_jakim_times(monkeypatch):
    import time

    now = int(time.time())
    inside = _submit_with_enforced_window(
        monkeypatch,
        "windowinside@example.com",
        (now - 60, now + 3600),
        (200, 40, 40),
    )
    assert inside.status_code == 200
    assert inside.json()["status"] == "verified"

    outside = _submit_with_enforced_window(
        monkeypatch,
        "windowoutside@example.com",
        (now - 7200, now - 3600),
        (40, 200, 40),
    )
    assert outside.status_code == 200
    assert outside.json()["status"] == "rejected"
    assert "OUTSIDE_SUBUH_WINDOW" in outside.json()["reason_summary"]


def test_subuh_window_enforcement_fails_closed_when_jakim_unavailable(monkeypatch):
    pending = _submit_with_enforced_window(
        monkeypatch,
        "windowoffline@example.com",
        None,
        (40, 40, 200),
    )
    assert pending.status_code == 200
    assert pending.json()["status"] == "pending_review"
    assert "WINDOW_NOT_VERIFIED" in pending.json()["reason_summary"]


def _submit_with_registry(monkeypatch, email: str, registry_result, color):
    import app.routers.attendance as attendance_module
    from app.config import settings

    monkeypatch.setattr(settings, "require_mosque_registry_verification", True)
    monkeypatch.setattr(
        attendance_module,
        "verify_mosque_coordinates",
        lambda *args: registry_result,
    )

    headers = login_dev_google(email)
    mosque_id = client.post(
        "/v1/mosques",
        headers=headers,
        json={
            "name": "Masjid Registry Test",
            "mosque_type": "masjid",
            "latitude": 3.1419,
            "longitude": 101.6917,
        },
    ).json()["id"]
    cap = client.post(
        "/v1/capture-sessions",
        headers=headers,
        json={"mosque_id": mosque_id},
    ).json()

    return client.post(
        "/v1/attendance/check-in",
        headers=headers,
        data={
            "session_id": cap["session_id"],
            "nonce": cap["nonce"],
            "latitude": "3.1420",
            "longitude": "101.6918",
            "location_accuracy_m": "10",
        },
        files={"image": ("subuh.jpg", make_jpeg_bytes(color), "image/jpeg")},
    )


def test_mosque_registry_verified_passes(monkeypatch):
    res = _submit_with_registry(
        monkeypatch,
        "registryok@example.com",
        True,
        (90, 160, 90),
    )
    assert res.status_code == 200
    assert res.json()["status"] == "verified"
    registry_checks = [
        c for c in res.json()["checks"] if c["check_name"] == "mosque_registry"
    ]
    assert registry_checks and registry_checks[0]["result"] == "pass"


def test_mosque_registry_unverified_goes_to_pending(monkeypatch):
    res = _submit_with_registry(
        monkeypatch,
        "registrymissing@example.com",
        False,
        (160, 90, 90),
    )
    assert res.status_code == 200
    assert res.json()["status"] == "pending_review"
    assert "MOSQUE_NOT_VERIFIED" in res.json()["reason_summary"]


def test_mosque_registry_offline_fails_closed(monkeypatch):
    res = _submit_with_registry(
        monkeypatch,
        "registryoffline@example.com",
        None,
        (90, 90, 160),
    )
    assert res.status_code == 200
    assert res.json()["status"] == "pending_review"
    assert "MOSQUE_NOT_VERIFIED" in res.json()["reason_summary"]


def test_rejects_oversized_json_body():
    response = client.post(
        "/v1/auth/google",
        json={"credential": "x" * 5_000},
    )
    assert response.status_code == 413


def test_rejects_oversized_upload_after_bounded_read():
    headers = login_dev_google("oversizeupload@example.com")
    mosque_id = client.post(
        "/v1/mosques",
        headers=headers,
        json={
            "name": "Masjid Oversize Upload",
            "mosque_type": "masjid",
            "latitude": 3.1419,
            "longitude": 101.6917,
        },
    ).json()["id"]
    cap = client.post(
        "/v1/capture-sessions",
        headers=headers,
        json={"mosque_id": mosque_id},
    ).json()

    response = client.post(
        "/v1/attendance/finalise",
        headers=headers,
        data={"session_id": cap["session_id"], "nonce": cap["nonce"]},
        files={"image": ("big.jpg", b"x" * 70_000, "image/jpeg")},
    )
    assert response.status_code == 400
    assert "FILE_TOO_LARGE" in response.json()["detail"]


def test_one_verified_record_per_day():
    headers = login_dev_google("dailyrecord@example.com")
    mosque_id = client.post(
        "/v1/mosques",
        headers=headers,
        json={
            "name": "Masjid Daily Rule",
            "mosque_type": "masjid",
            "latitude": 3.1419,
            "longitude": 101.6917,
        },
    ).json()["id"]

    def pattern(horizontal: bool) -> bytes:
        image = Image.new("RGB", (120, 90))
        for x in range(120):
            for y in range(90):
                on = ((y if horizontal else x) // 10) % 2 == 0
                image.putpixel((x, y), (30, 200, 30) if on else (30, 30, 200))
        buffer = io.BytesIO()
        image.save(buffer, format="JPEG", quality=90)
        return buffer.getvalue()

    def attempt(image_bytes: bytes):
        cap = client.post(
            "/v1/capture-sessions",
            headers=headers,
            json={"mosque_id": mosque_id},
        ).json()
        return client.post(
            "/v1/attendance/finalise",
            headers=headers,
            data={
                "session_id": cap["session_id"],
                "nonce": cap["nonce"],
                "latitude": "3.1419",
                "longitude": "101.6917",
                "location_accuracy_m": "5",
            },
            files={"image": ("subuh.jpg", image_bytes, "image/jpeg")},
        )

    first = attempt(pattern(False))
    assert first.status_code == 200
    assert first.json()["status"] == "verified"

    second = attempt(pattern(True))
    assert second.status_code == 409
    assert "already exists" in second.json()["detail"].lower()


def test_pwa_login_handoff_is_one_time():
    headers = login_dev_google("handoff@example.com")
    created = client.post("/v1/auth/handoff", headers=headers)
    assert created.status_code == 200
    code = created.json()["code"]
    assert len(code) == 8
    assert code.isdigit()

    redeemed = client.post("/v1/auth/handoff/redeem", json={"code": code})
    assert redeemed.status_code == 200
    token = redeemed.json()["access_token"]

    me = client.get(
        "/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me.status_code == 200
    assert me.json()["email"] == "handoff@example.com"

    sessions = client.get(
        "/v1/auth/sessions",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert sessions.status_code == 200
    current = next(s for s in sessions.json() if s["is_current"])
    assert current["device_label"].startswith("PWA")

    replay = client.post("/v1/auth/handoff/redeem", json={"code": code})
    assert replay.status_code == 400

    invalid = client.post("/v1/auth/handoff/redeem", json={"code": "00000000"})
    assert invalid.status_code == 400


def test_pwa_login_handoff_has_cooldown():
    headers = login_dev_google("handoffcooldown@example.com")
    first = client.post("/v1/auth/handoff", headers=headers)
    assert first.status_code == 200
    second = client.post("/v1/auth/handoff", headers=headers)
    assert second.status_code == 429
    assert int(second.headers["retry-after"]) >= 1


def test_pwa_login_handoff_expires():
    from datetime import datetime, timedelta, timezone

    from app.database import SessionLocal
    from app.main import _handoff_hash
    from app.models import LoginHandoff

    headers = login_dev_google("handoffexpire@example.com")
    code = client.post("/v1/auth/handoff", headers=headers).json()["code"]

    with SessionLocal() as db:
        row = db.get(LoginHandoff, _handoff_hash(code))
        assert row is not None
        row.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        db.commit()

    expired = client.post("/v1/auth/handoff/redeem", json={"code": code})
    assert expired.status_code == 400


def test_owner_can_review_pending_attendance(monkeypatch):
    pending = _submit_with_registry(
        monkeypatch,
        "reviewpending@example.com",
        False,
        (70, 120, 180),
    )
    assert pending.json()["status"] == "pending_review"
    record_id = pending.json()["id"]

    user_headers = login_dev_google("reviewpending@example.com")
    forbidden = client.post(
        f"/v1/owner/attendance/{record_id}/review",
        headers=user_headers,
        json={"action": "approve"},
    )
    assert forbidden.status_code == 403

    owner_headers = login_dev_google("owner@example.com")
    approved = client.post(
        f"/v1/owner/attendance/{record_id}/review",
        headers=owner_headers,
        json={"action": "approve"},
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "verified"

    detail = client.get(f"/v1/attendance/{record_id}", headers=user_headers)
    assert detail.json()["status"] == "verified"


def test_owner_overview_requires_owner_email():
    non_owner_headers = login_dev_google("normaluser@example.com")
    forbidden = client.get("/v1/owner/overview", headers=non_owner_headers)
    assert forbidden.status_code == 403

    owner_headers = login_dev_google("owner@example.com")
    ok = client.get("/v1/owner/overview", headers=owner_headers)
    assert ok.status_code == 200
    body = ok.json()
    assert body["storage_backend"] == "zero_retention"
    assert isinstance(body["users"], list)
    assert isinstance(body["recent_records"], list)


def test_attendance_security_qa_vectors(monkeypatch):
    from datetime import datetime, timedelta, timezone
    from app.database import SessionLocal
    from app.models import CaptureSession
    from app.config import settings

    user_a = login_dev_google("qa_user_a@example.com")
    user_b = login_dev_google("qa_user_b@example.com")

    mosque_res = client.post(
        "/v1/mosques",
        headers=user_a,
        json={
            "name": "Masjid QA Security",
            "mosque_type": "masjid",
            "latitude": 3.1390,
            "longitude": 101.6869,
            "geofence_radius_m": 150,
            "location_source": "place_search",
        },
    )
    assert mosque_res.status_code == 200
    mosque_id = mosque_res.json()["id"]

    # Cross-user capture session hijack must be rejected (404)
    cap_a = client.post("/v1/capture-sessions", headers=user_a, json={"mosque_id": mosque_id}).json()
    hijack = client.post(
        "/v1/attendance/check-in",
        headers=user_b,
        data={"session_id": cap_a["session_id"], "nonce": cap_a["nonce"], "latitude": "3.1390", "longitude": "101.6869"},
        files={"image": ("qa1.jpg", make_jpeg_bytes((11, 22, 33)), "image/jpeg")},
    )
    assert hijack.status_code == 404

    # Wrong nonce must be rejected (400)
    wrong_nonce = client.post(
        "/v1/attendance/check-in",
        headers=user_a,
        data={"session_id": cap_a["session_id"], "nonce": "tampered-nonce", "latitude": "3.1390", "longitude": "101.6869"},
        files={"image": ("qa2.jpg", make_jpeg_bytes((22, 33, 44)), "image/jpeg")},
    )
    assert wrong_nonce.status_code == 400

    # Expired capture session must be rejected (400)
    with SessionLocal() as db:
        row = db.get(CaptureSession, cap_a["session_id"])
        assert row is not None
        row.expires_at = datetime.now(timezone.utc) - timedelta(seconds=5)
        db.commit()

    expired = client.post(
        "/v1/attendance/check-in",
        headers=user_a,
        data={"session_id": cap_a["session_id"], "nonce": cap_a["nonce"], "latitude": "3.1390", "longitude": "101.6869"},
        files={"image": ("qa3.jpg", make_jpeg_bytes((33, 44, 55)), "image/jpeg")},
    )
    assert expired.status_code == 400

    # Geofence boundary: ~220m away -> pending_review (warn); ~1km away -> rejected (fail)
    cap_warn = client.post("/v1/capture-sessions", headers=user_a, json={"mosque_id": mosque_id}).json()
    warn_res = client.post(
        "/v1/attendance/check-in",
        headers=user_a,
        data={"session_id": cap_warn["session_id"], "nonce": cap_warn["nonce"], "latitude": "3.1410", "longitude": "101.6869", "location_accuracy_m": "5"},
        files={"image": ("qa4.jpg", make_jpeg_bytes((44, 55, 66)), "image/jpeg")},
    )
    assert warn_res.status_code == 200
    assert warn_res.json()["status"] == "pending_review"

    cap_fail = client.post("/v1/capture-sessions", headers=user_a, json={"mosque_id": mosque_id}).json()
    fail_res = client.post(
        "/v1/attendance/check-in",
        headers=user_a,
        data={"session_id": cap_fail["session_id"], "nonce": cap_fail["nonce"], "latitude": "3.1490", "longitude": "101.6869", "location_accuracy_m": "5"},
        files={"image": ("qa5.jpg", make_jpeg_bytes((55, 66, 77)), "image/jpeg")},
    )
    assert fail_res.status_code == 200
    assert fail_res.json()["status"] == "rejected"

    # Zero-retention: raw image endpoint must return 404 when store_raw_evidence is False
    monkeypatch.setattr(settings, "store_raw_evidence", False)
    img_res = client.get(f"/v1/attendance/{warn_res.json()['id']}/image", headers=user_a)
    assert img_res.status_code == 404


def test_mosque_geofence_radius_is_server_controlled():
    from app.config import settings
    from app.database import SessionLocal
    from app.models import Mosque

    headers = login_dev_google("radius_user@example.com")
    mosque_res = client.post(
        "/v1/mosques",
        headers=headers,
        json={
            "name": "Masjid Radius Test",
            "mosque_type": "masjid",
            "latitude": 3.1419,
            "longitude": 101.6917,
            "geofence_radius_m": 500,
            "location_source": "place_search",
        },
    )
    assert mosque_res.status_code == 200, mosque_res.text
    mosque = mosque_res.json()
    assert mosque["geofence_radius_m"] == settings.default_geofence_radius_m
    mosque_id = mosque["id"]

    with SessionLocal() as db:
        row = db.get(Mosque, mosque_id)
        assert row is not None
        row.geofence_radius_m = 500
        db.commit()

    cap = client.post(
        "/v1/capture-sessions",
        headers=headers,
        json={"mosque_id": mosque_id},
    ).json()
    res = client.post(
        "/v1/attendance/check-in",
        headers=headers,
        data={
            "session_id": cap["session_id"],
            "nonce": cap["nonce"],
            "latitude": "3.1459",
            "longitude": "101.6917",
            "location_accuracy_m": "5",
        },
        files={"image": ("radius.jpg", make_jpeg_bytes((123, 45, 67)), "image/jpeg")},
    )
    assert res.status_code == 200, res.text
    assert res.json()["status"] == "rejected"


def test_mosque_limit_per_user(monkeypatch):
    from app.config import settings

    monkeypatch.setattr(settings, "max_mosques_per_user", 1)
    headers = login_dev_google("mosque_limit@example.com")
    first = client.post(
        "/v1/mosques",
        headers=headers,
        json={
            "name": "Masjid Had Satu",
            "mosque_type": "masjid",
            "latitude": 3.21,
            "longitude": 101.71,
            "location_source": "place_search",
        },
    )
    assert first.status_code == 200, first.text
    second = client.post(
        "/v1/mosques",
        headers=headers,
        json={
            "name": "Masjid Had Dua",
            "mosque_type": "masjid",
            "latitude": 3.22,
            "longitude": 101.72,
            "location_source": "place_search",
        },
    )
    assert second.status_code == 409
