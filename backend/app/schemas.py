from pydantic import BaseModel, Field


class GoogleAuthRequest(BaseModel):
    credential: str = Field(..., min_length=4)


class UserOut(BaseModel):
    id: str
    email: str
    display_name: str
    occupation: str = ""
    avatar_url: str | None = None
    is_owner: bool = False


class UserUpdateRequest(BaseModel):
    display_name: str = Field(..., min_length=1, max_length=120)
    occupation: str = Field(default="", max_length=120)


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class SessionOut(BaseModel):
    id: str
    device_label: str
    is_current: bool
    created_at: str
    last_seen_at: str
    expires_at: str


class HandoffRedeemRequest(BaseModel):
    code: str = Field(..., pattern=r"^\d{8}$")


class MosqueCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    mosque_type: str = Field(default="masjid", pattern="^(masjid|surau)$")
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    location_source: str = Field(default="place_search", pattern="^(place_search|user_pin)$")


class MosqueOut(BaseModel):
    id: str
    name: str
    mosque_type: str
    latitude: float
    longitude: float
    geofence_radius_m: int
    location_source: str


class CaptureSessionRequest(BaseModel):
    mosque_id: str


class CaptureSessionOut(BaseModel):
    session_id: str
    nonce: str
    expires_at: str


class VerificationCheckOut(BaseModel):
    check_name: str
    result: str
    reason_code: str | None
    details: dict


class AttendanceRecordOut(BaseModel):
    id: str
    mosque_id: str
    mosque_name: str
    status: str
    reason_summary: str
    server_sha256: str
    server_received_at: str
    verification_version: str
    checks: list[VerificationCheckOut]


class ClientErrorReport(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    stack: str = Field(default="", max_length=8000)
    url: str = Field(default="", max_length=500)
    app_version: str = Field(default="", max_length=100)


class OwnerReviewRequest(BaseModel):
    action: str = Field(..., pattern="^(approve|reject)$")


class PushSubscriptionKeys(BaseModel):
    p256dh: str = Field(..., min_length=8, max_length=200)
    auth: str = Field(..., min_length=4, max_length=100)


class PushSubscribeRequest(BaseModel):
    endpoint: str = Field(..., min_length=10, max_length=1000)
    keys: PushSubscriptionKeys
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)


class PushUnsubscribeRequest(BaseModel):
    endpoint: str = Field(..., min_length=10, max_length=1000)


class SupportRequestCreate(BaseModel):
    category: str = Field(..., pattern="^(issue|attendance|question|suggestion)$")
    subject: str = Field(..., min_length=2, max_length=120)
    message: str = Field(..., min_length=5, max_length=1500)
