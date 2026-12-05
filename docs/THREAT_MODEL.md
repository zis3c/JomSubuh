# JomSubuh Threat Model

| Threat | Implemented Mitigation | Residual Risk / Limitation |
|---|---|---|
| **Reusing old photos** | Single-use server challenge nonce (`POST /v1/capture-sessions`), exact `SHA-256` duplicate rejection (`EXACT_DUPLICATE_IMAGE`), and 64-bit perceptual aHash similarity check (`SIMILAR_IMAGE_DETECTED` -> `pending_review`). | A fresh photo can still be staged or taken of another screen. |
| **Replay requests** | Nonce hash stored on server; consumed immediately on first `finalise` call (`409 Conflict` on reuse); 5-minute TTL. | Offline check-in is deferred from MVP. |
| **Client data tampering** | Server independently decodes image via Pillow, recalculates `SHA-256`, and never accepts a client-supplied `verified` status. | GPS coordinates from the browser remain an untrusted signal. |
| **GPS spoofing** | Geofence check accounts for reported `location_accuracy_m` and routes ambiguous distances to `pending_review`. | Browsers do not provide hardware GPS attestation. |
| **IDOR / unauthorized access** | Every `/v1/attendance/{id}` and `/v1/attendance/{id}/image` query enforces `record.user_id == current_user.id` and returns `404` otherwise. | Depends on `JWT_SECRET_KEY` secrecy. |
| **Abuse / spam** | Sliding-window rate limiting on `/v1/auth/google`, `/v1/capture-sessions`, and `/v1/attendance/finalise` (`429`). | In-memory limiter is per-process; use Redis/Cloudflare Rate Limiting for multi-worker production. |
| **Privacy / PII leakage** | Private-by-default records, no facial recognition, no continuous background GPS, opaque R2 object keys, JSON data export, and full account + image deletion (`DELETE /v1/account`). | None for MVP scope. |
