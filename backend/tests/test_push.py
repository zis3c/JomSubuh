import os
import tempfile
import time
from datetime import datetime, timezone

from fastapi.testclient import TestClient

_tmp_dir = tempfile.mkdtemp(prefix="jomsubuh_push_test_")
os.environ.setdefault("DATABASE_URL", f"sqlite:///{os.path.join(_tmp_dir, 'test.db')}")
os.environ.setdefault("LOCAL_EVIDENCE_DIR", os.path.join(_tmp_dir, "evidence"))
os.environ.setdefault("ALLOW_DEV_GOOGLE_MOCK", "true")
os.environ.setdefault("GOOGLE_CLIENT_ID", "")
os.environ.setdefault("RATE_LIMIT_ENABLED", "false")
os.environ.setdefault("SESSION_COOKIE_SECURE", "false")

from app import push as push_module  # noqa: E402
from app.config import settings  # noqa: E402
from app.database import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.models import PushSubscription  # noqa: E402

client = TestClient(app)


def login_dev_google(email: str) -> dict[str, str]:
    res = client.post("/v1/auth/google", json={"credential": f"dev:{email}"})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def subscribe(headers: dict[str, str], endpoint: str, latitude: float, longitude: float):
    return client.post(
        "/v1/push/subscribe",
        headers=headers,
        json={
            "endpoint": endpoint,
            "keys": {"p256dh": "p" * 32, "auth": "a" * 16},
            "latitude": latitude,
            "longitude": longitude,
        },
    )


def test_push_key_endpoint_reflects_server_config(monkeypatch):
    headers = login_dev_google("pushkey@example.com")

    monkeypatch.setattr(settings, "vapid_public_key", "")
    monkeypatch.setattr(settings, "vapid_private_key", "")
    assert client.get("/v1/push/key", headers=headers).status_code == 503

    monkeypatch.setattr(settings, "vapid_public_key", "test-public-key")
    monkeypatch.setattr(settings, "vapid_private_key", "test-private-key")
    res = client.get("/v1/push/key", headers=headers)
    assert res.status_code == 200
    assert res.json()["public_key"] == "test-public-key"


def test_push_subscribe_upserts_one_device_and_unsubscribes():
    headers = login_dev_google("pushdevice@example.com")
    endpoint = "https://push.example.test/device-1"

    assert subscribe(headers, endpoint, 3.14, 101.69).status_code == 200
    assert subscribe(headers, endpoint, 3.15, 101.70).status_code == 200

    with SessionLocal() as db:
        rows = db.query(PushSubscription).filter(PushSubscription.endpoint == endpoint).all()
        assert len(rows) == 1
        assert rows[0].latitude == 3.15
        assert rows[0].longitude == 101.70

    res = client.request(
        "DELETE",
        "/v1/push/subscribe",
        headers=headers,
        json={"endpoint": endpoint},
    )
    assert res.status_code == 200
    with SessionLocal() as db:
        assert (
            db.query(PushSubscription).filter(PushSubscription.endpoint == endpoint).count() == 0
        )


def test_reminder_tick_sends_once_per_window(monkeypatch):
    headers = login_dev_google("pushreminder@example.com")
    endpoint = "https://push.example.test/reminder-device"

    with SessionLocal() as db:
        db.query(PushSubscription).delete()
        db.commit()

    assert subscribe(headers, endpoint, 3.14, 101.69).status_code == 200

    now = int(time.time())
    subuh_ts = now + 600
    monkeypatch.setattr(
        push_module,
        "fetch_jakim_subuh_window",
        lambda *args: (subuh_ts, subuh_ts + 7200),
    )
    sent: list[str] = []

    def fake_send(subscription, title, body):
        sent.append(title)
        return "sent"

    monkeypatch.setattr(push_module, "send_web_push", fake_send)

    now_utc = datetime.fromtimestamp(now, tz=timezone.utc)
    push_module.run_reminder_tick(now_utc)
    push_module.run_reminder_tick(now_utc)
    assert len(sent) == 1

    later = datetime.fromtimestamp(subuh_ts + 10, tz=timezone.utc)
    push_module.run_reminder_tick(later)
    push_module.run_reminder_tick(later)
    assert len(sent) == 2

    with SessionLocal() as db:
        row = db.query(PushSubscription).filter(PushSubscription.endpoint == endpoint).one()
        assert row.last_pre_sent_on is not None
        assert row.last_open_sent_on is not None
