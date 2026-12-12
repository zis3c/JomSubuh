import asyncio
import json
import logging
from datetime import datetime, timezone

from pywebpush import WebPushException, webpush
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from .config import settings
from .database import SessionLocal
from .jakim import MYT, fetch_jakim_subuh_window
from .models import PushSubscription

logger = logging.getLogger("jomsubuh.push")

TICK_SECONDS = 30
OPEN_NOTICE_SECONDS = 15 * 60
REMINDER_LOCK_KEY = 0x4A534252  # "JSBR"


def _acquire_tick_lock(db: Session) -> bool:
    if db.get_bind().dialect.name != "postgresql":
        return True
    return bool(
        db.execute(
            text("SELECT pg_try_advisory_lock(:key)"),
            {"key": REMINDER_LOCK_KEY},
        ).scalar()
    )


def _release_tick_lock(db: Session) -> None:
    if db.get_bind().dialect.name != "postgresql":
        return
    db.execute(text("SELECT pg_advisory_unlock(:key)"), {"key": REMINDER_LOCK_KEY})


def send_web_push(subscription: PushSubscription, title: str, body: str) -> str:
    try:
        webpush(
            subscription_info={
                "endpoint": subscription.endpoint,
                "keys": {"p256dh": subscription.p256dh, "auth": subscription.auth},
            },
            data=json.dumps({"title": title, "body": body, "url": "/"}),
            vapid_private_key=settings.vapid_private_key.strip(),
            vapid_claims={"sub": settings.vapid_subject},
            timeout=10,
        )
        return "sent"
    except WebPushException as exc:
        status_code = getattr(exc.response, "status_code", None)
        logger.warning(
            json.dumps(
                {
                    "event": "push_failed",
                    "subscription_id": subscription.id,
                    "status_code": status_code,
                }
            )
        )
        return "gone" if status_code in {404, 410} else "error"
    except Exception:
        logger.exception("push_failed")
        return "error"


def run_reminder_tick(now_utc: datetime | None = None) -> None:
    now = now_utc or datetime.now(timezone.utc)
    now_ts = int(now.timestamp())
    today = now.astimezone(MYT).date()

    with SessionLocal() as db:
        if not _acquire_tick_lock(db):
            return
        try:
            subscriptions = db.scalars(select(PushSubscription)).all()
            for subscription in subscriptions:
                if subscription.latitude is None or subscription.longitude is None:
                    continue
                window = fetch_jakim_subuh_window(
                    subscription.latitude,
                    subscription.longitude,
                    now,
                )
                if window is None:
                    continue
                subuh_ts, _ = window

                if (
                    subuh_ts - settings.push_reminder_lead_seconds <= now_ts < subuh_ts
                    and subscription.last_pre_sent_on != today
                ):
                    result = send_web_push(
                        subscription,
                        "JomSubuh",
                        "15 minit lagi ke waktu Subuh. Bersiap sedia ke masjid.",
                    )
                    if result == "sent":
                        subscription.last_pre_sent_on = today
                    elif result == "gone":
                        db.delete(subscription)
                        continue

                if (
                    subuh_ts <= now_ts < subuh_ts + OPEN_NOTICE_SECONDS
                    and subscription.last_open_sent_on != today
                ):
                    result = send_web_push(
                        subscription,
                        "JomSubuh",
                        "Waktu Subuh telah masuk! Rekod dibuka selama 15 minit.",
                    )
                    if result == "sent":
                        subscription.last_open_sent_on = today
                    elif result == "gone":
                        db.delete(subscription)
                        continue

            db.commit()
        finally:
            try:
                db.rollback()
                _release_tick_lock(db)
                db.commit()
            except Exception:
                logger.exception("reminder_lock_release_failed")


async def subuh_reminder_loop() -> None:
    # Every API worker runs this loop; the Postgres advisory lock lets only one tick run at a time.
    while True:
        try:
            await asyncio.to_thread(run_reminder_tick)
        except Exception:
            logger.exception("reminder_tick_failed")
        await asyncio.sleep(TICK_SECONDS)
