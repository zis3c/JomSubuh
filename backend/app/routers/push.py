from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..config import settings
from ..database import get_db
from ..models import PushSubscription, User
from ..rate_limit import limit_user_requests
from ..schemas import PushSubscribeRequest, PushUnsubscribeRequest

router = APIRouter(tags=["push"])


@router.get("/v1/push/key")
def get_push_key(current_user: User = Depends(get_current_user)):
    if not settings.push_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Push reminders are not configured on the server.",
        )
    return {"public_key": settings.vapid_public_key}


@router.post(
    "/v1/push/subscribe",
    dependencies=[Depends(limit_user_requests("push_subscribe", max_requests=20, window_seconds=60))],
)
def subscribe_push(
    body: PushSubscribeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    subscription = db.scalar(
        select(PushSubscription).where(PushSubscription.endpoint == body.endpoint)
    )
    if subscription is None:
        subscription = PushSubscription(endpoint=body.endpoint)
        db.add(subscription)
    subscription.user_id = current_user.id
    subscription.p256dh = body.keys.p256dh
    subscription.auth = body.keys.auth
    subscription.latitude = body.latitude
    subscription.longitude = body.longitude
    db.commit()
    return {"ok": True}


@router.delete("/v1/push/subscribe")
def unsubscribe_push(
    body: PushUnsubscribeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.execute(
        delete(PushSubscription).where(
            PushSubscription.endpoint == body.endpoint,
            PushSubscription.user_id == current_user.id,
        )
    )
    db.commit()
    return {"ok": True}
