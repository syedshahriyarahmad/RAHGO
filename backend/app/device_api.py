"""Native device registration for RAHGO push notifications."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .auth_api import get_current_user
from .database import get_db
from .models import DeviceRegistration, User
from .device_schemas import PushTokenRegister

router = APIRouter(prefix="/api/v1/devices", tags=["mobile-devices"])


@router.post("/push-token", status_code=201)
def register_push_token(
    payload: PushTokenRegister,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    token = payload.expo_push_token.strip()
    if not (token.startswith("ExponentPushToken[") or token.startswith("ExpoPushToken[")) or not token.endswith("]"):
        raise HTTPException(status_code=422, detail="Expo push token format is invalid.")
    record = db.scalar(select(DeviceRegistration).where(DeviceRegistration.expo_push_token == token))
    if record is not None and record.user_id != user.id:
        raise HTTPException(status_code=409, detail="This push token is registered to another account.")
    if record is None:
        record = DeviceRegistration(
            user_id=user.id,
            expo_push_token=token,
            platform=payload.platform,
            device_id=payload.device_id,
            is_active=True,
            last_seen_at=datetime.now(timezone.utc),
        )
        db.add(record)
    else:
        record.platform = payload.platform
        record.device_id = payload.device_id
        record.is_active = True
        record.last_seen_at = datetime.now(timezone.utc)
    db.commit()
    return {"registered": True, "platform": record.platform}


@router.delete("/push-token")
def unregister_push_token(
    payload: PushTokenRegister,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.scalar(select(DeviceRegistration).where(
        DeviceRegistration.user_id == user.id,
        DeviceRegistration.expo_push_token == payload.expo_push_token.strip(),
    ))
    if record is None:
        raise HTTPException(status_code=404, detail="Push token registration not found.")
    record.is_active = False
    db.commit()
    return {"registered": False}
