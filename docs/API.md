# API Reference

JomSubuh exposes a FastAPI backend under `/v1`. The frontend calls the configured API origin with the `HttpOnly` session cookie.

## Authentication

Two credentials are accepted:

- `Authorization: Bearer <jwt>` for legacy clients and CLI testing.
- The `jomsubuh_session` cookie, which is set on login and on `GET /v1/auth/me`.

Cookie-authenticated requests that change data (`POST`, `PATCH`, `DELETE`) must send an `Origin` header listed in `CORS_ORIGINS`. Bearer requests are not subject to the Origin check. When the frontend and API are on different sites, set `SESSION_COOKIE_SAMESITE=none` and keep both on HTTPS.

JWTs contain `sub`, `email`, `ver` (token version), `jti` (device session), `iat`, and `exp`. Logout revokes the current device session, or increments the token version for legacy tokens without `jti`.

## Rate limits

| Endpoint | Limit |
| :--- | :--- |
| `POST /v1/auth/google` | 120 requests per minute per IP |
| `POST /v1/auth/handoff` | 5 requests per minute per user |
| `POST /v1/auth/handoff/redeem` | 30 requests per minute per IP |
| `POST /v1/mosques` | 20 requests per minute per user |
| `POST /v1/capture-sessions` | 20 requests per minute per user |
| `POST /v1/attendance/finalise` | 15 requests per minute per user |
| `POST /v1/attendance/check-in` | 15 requests per minute per user |
| `POST /v1/support` | 5 requests per minute per user |
| `POST /v1/client-errors` | 30 requests per minute per IP |

Limits are stored in the database and shared across workers. Authenticated endpoints use a per-user bucket so a group sharing one mosque Wi-Fi does not exhaust the same limit. Login, handoff redemption, and client errors use the client IP. When behind Cloudflare or a reverse proxy, set `TRUST_PROXY_HEADERS=true` so the real client IP is used.

## Auth

### `POST /v1/auth/google`

Request:

```json
{ "credential": "<google-oidc-id-token>" }
```

Response `200`:

```json
{
  "access_token": "<jwt>",
  "token_type": "bearer",
  "user": {
    "id": "uuid",
    "email": "student@example.com",
    "display_name": "Student",
    "occupation": "",
    "avatar_url": "https://...",
    "is_owner": false
  }
}
```

The endpoint also sets the session cookie. It fails closed with `503` when Google SSO is not configured.

### `GET /v1/auth/me`

Returns the current `UserOut`. If the request used a Bearer token, the response also sets the session cookie.

### `PATCH /v1/auth/me`

```json
{ "display_name": "New Name", "occupation": "Student" }
```

### `POST /v1/auth/logout`

Revokes the current device session and clears the cookie. Legacy tokens without a device session increment the token version, revoking all old tokens for that user.

### iOS PWA handoff

iOS Home Screen web apps block Google Identity Services. A signed-in Safari session can hand a one-time code to the installed PWA.

- `POST /v1/auth/handoff` (authenticated) generates an 8-digit code valid for five minutes:

  ```json
  { "code": "12345678", "expires_at": "2026-12-06T08:05:00+00:00" }
  ```

- `POST /v1/auth/handoff/redeem` (no auth) consumes the code and creates a normal device session and `HttpOnly` cookie:

  ```json
  { "code": "12345678" }
  ```

  The response is the same `AuthResponse` shape as `POST /v1/auth/google`. Each code can be redeemed once. Invalid, expired, or reused codes return `400`.

### Sessions

- `GET /v1/auth/sessions` returns active device sessions with `id`, `device_label`, `is_current`, `created_at`, `last_seen_at`, and `expires_at`.
- `DELETE /v1/auth/sessions/{session_id}` revokes one owned session.
- `DELETE /v1/auth/sessions` revokes every other session and returns `{ "ok": true, "revoked_count": n }`.

## Mosques

### `POST /v1/mosques`

```json
{
  "name": "Masjid Example",
  "mosque_type": "masjid",
  "latitude": 3.1419,
  "longitude": 101.6917,
  "location_source": "place_search"
}
```

`mosque_type` is `masjid` or `surau`. The server always uses `DEFAULT_GEOFENCE_RADIUS_M` (150m) and ignores any client radius. The server checks the coordinates against OpenStreetMap when `REQUIRE_MOSQUE_REGISTRY_VERIFICATION=true`. Each user can save up to `MAX_MOSQUES_PER_USER` mosques (100 by default).

### `GET /v1/mosques`

Returns up to 20 mosques created by the current user.

## Attendance

### `POST /v1/capture-sessions`

```json
{ "mosque_id": "uuid" }
```

Response:

```json
{
  "session_id": "uuid",
  "nonce": "one-time-secret",
  "expires_at": "2026-12-05T12:05:00+00:00"
}
```

The nonce expires after 5 minutes and can be used once. The server stores only its SHA-256 hash.

### `POST /v1/attendance/finalise`

Alias: `POST /v1/attendance/check-in`.

Multipart form:

| Field | Required | Notes |
| :--- | :--- | :--- |
| `session_id` | Yes | From `capture-sessions`. |
| `nonce` | Yes | One-time challenge. |
| `image` | Yes | JPEG, PNG, or WebP. Maximum upload and pixel limits apply. |
| `client_sha256` | No | Client-side SHA-256 for diagnostics. |
| `latitude` | No | Browser geolocation latitude. |
| `longitude` | No | Browser geolocation longitude. |
| `location_accuracy_m` | No | Reported GPS accuracy. It never extends the pass radius. |
| `subuh_ts` | No | Client timestamp, used only when enforcement is off in development. |
| `syuruk_ts` | No | Client timestamp, used only when enforcement is off in development. |

The server:

1. Consumes the nonce atomically.
2. Validates the image and computes `SHA-256` and a perceptual hash.
3. Rejects exact duplicates and flags near-duplicates.
4. Checks the 150m geofence and the JAKIM Subuh window.
5. Checks the mosque against the OSM registry.
6. Allows only one `verified` record per user per Malaysia date.

Status values:

- `verified`: all checks passed.
- `pending_review`: a warning such as near-duplicate image, unavailable OSM/JAKIM, or ambiguous location.
- `rejected`: a failed check such as duplicate image or outside the geofence.

Checks appear in the response as `challenge_nonce`, `image_decode`, `duplicate_hash`, `perceptual_similarity`, `geofence`, `mosque_registry`, and `subuh_window`.

### Read records

- `GET /v1/attendance` returns the latest 50 records for the current user.
- `GET /v1/attendance/summary` returns `current_streak`, `longest_streak`, `total_verified`, `timezone`, and `last_14_days`.
- `GET /v1/attendance/{record_id}` returns one owned record.
- `GET /v1/attendance/{record_id}/image` returns the evidence image if raw storage is enabled. In zero-retention mode it returns `404`.

## Account

- `GET /v1/account/export` returns a JSON export of the user and attendance records.
- `DELETE /v1/account` deletes the account, records, capture sessions, mosques, and stored evidence, then clears the cookie.

## Support

- `GET /v1/support` returns the latest 20 support requests for the current user.
- `POST /v1/support` creates a request:

  ```json
  {
    "category": "attendance",
    "subject": "Record not verified",
    "message": "The record stayed in review after I checked in."
  }
  ```

  Categories are `issue`, `attendance`, `question`, and `suggestion`.

## Owner

Requires the authenticated user's email to be listed in `OWNER_EMAILS`.

- `GET /v1/owner/overview` returns aggregate counts, users, recent records, verification checks, support requests, and the current enforcement flags.
- `POST /v1/owner/attendance/{record_id}/review`

  ```json
  { "action": "approve" }
  ```

  Valid actions are `approve` and `reject`. Approving a record that would create a second verified record for the same user and date returns `409`.
- `POST /v1/owner/support/{request_id}/resolve` toggles a support request between `open` and `resolved`.

## Monitoring

### `POST /v1/client-errors`

```json
{
  "message": "render failed",
  "stack": "Error: render failed\n    at App",
  "url": "https://jomsubuh.tech/",
  "app_version": "v0.1.0"
}
```

Returns `204`. The payload is logged as a structured JSON event and is rate limited.

### Health

- `GET /health` returns service status, version, storage backend, Google SSO status, and window enforcement.
- `GET /readyz` checks the database and returns `503` when the database is unavailable.

## Errors

| Status | Meaning |
| :--- | :--- |
| `400` | Invalid input, expired session, or invalid image. |
| `401` | Missing, expired, or revoked session. |
| `403` | Cookie request from a disallowed origin, or owner access required. |
| `404` | Missing or unowned resource. |
| `409` | Replayed nonce, duplicate daily record, mosque limit reached, or a conflicting review. |
| `413` | Request body or upload exceeds the configured limit. |
| `422` | Schema validation error. |
| `429` | Rate limit exceeded. `Retry-After` is set. |
| `503` | Dependency unavailable, such as Google SSO configuration or database readiness. |
