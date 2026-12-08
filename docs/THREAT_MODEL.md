# Threat Model

This document covers the JomSubuh threat model for its current scope: a public Subuh attendance PWA for any surau or mosque, with under 200 active users per deployment.

## Assets

| Asset | Location | Why it matters |
| :--- | :--- | :--- |
| Google identity and profile | OIDC response, database | Identifies the user and personalises records |
| Session JWT | `HttpOnly` cookie and optional Bearer header | Grants account access |
| Device sessions | `user_sessions` table | Supports revocation and active-device listing |
| Location coordinates | Request body, database on attendance | Proves mosque proximity |
| Evidence photo | Request memory, optional private R2 | Attendance proof and privacy-sensitive media |
| Attendance records and checks | Database | Streaks, review decisions, and audit trail |
| JWT secret and Google client ID | Backend environment | Token integrity and sign-in |
| R2 credentials and database URL | Backend environment | Data and evidence access |

## Trust boundaries

```text
Untrusted browser
  |-- HTTPS static assets -> Cloudflare Pages
  |-- HTTPS /api/mosques -> Cloudflare Pages Function -> OpenStreetMap Overpass
  `-- HTTPS /v1/* with cookie or bearer token -> FastAPI backend
        |-- SQLAlchemy -> PostgreSQL or SQLite
        |-- JAKIM API for prayer times
        |-- OpenStreetMap Overpass for mosque registry
        |-- Google OIDC for identity
        `-- R2 private bucket for optional evidence

Operator
  |-- environment variables
  |-- deployment platform
  `-- database and backups
```

The browser is untrusted. A client can change coordinates, time, image bytes, headers, and JavaScript at will. The server must not trust any of them without a check.

## Threats and mitigations

| Threat | Mitigation | Residual risk |
| :--- | :--- | :--- |
| Reusing an old photo | One-time nonce challenge, exact SHA-256 duplicate rejection, perceptual hash for near-duplicates, and one verified record per user per day. | A unique photo of another screen or a staged scene can still pass. |
| Replaying a capture nonce | Nonce hash stored server side, five-minute TTL, and atomic consumption. A concurrent reuse returns `409`. | A stolen nonce can be used once before the legitimate request. |
| Client tampering | Server decodes the image with Pillow, recomputes SHA-256, and decides the status. Client-supplied `verified` fields are ignored. | Browser GPS and client time remain untrusted signals. |
| GPS spoofing and accuracy abuse | Haversine distance must be inside the fixed 150m radius set by the server. Clients cannot choose the radius, and reported accuracy does not extend it. Ambiguous cases go to `pending_review`. | Browsers do not provide hardware GPS attestation. |
| Upload memory or disk exhaustion | `MAX_UPLOAD_BYTES`, `MAX_JSON_BODY_BYTES`, bounded reads, and `MAX_IMAGE_PIXELS`. Oversized requests return `413` or `400`. | A sustained distributed upload attack still consumes bandwidth. Add a proxy body limit. |
| IDOR or cross-user access | Attendance detail and image endpoints check ownership. Capture sessions check ownership. Owner routes require an allowlisted email. | Requires correct application code and database permissions. |
| XSS and session theft | React escaping, server-side sanitisation, HttpOnly cookie for new sessions, CSP without inline scripts, and clearing of migrated legacy tokens. | A malicious browser extension or platform compromise can act inside the session. |
| CSRF | Session cookies are `SameSite` scoped. Unsafe cookie requests require an allowlisted `Origin` header. | Misconfigured CORS or SameSite can weaken the control. |
| Credential stuffing and abuse | Database-backed sliding-window rate limits on login, mosque creation, capture sessions, attendance, support, and client errors. PostgreSQL advisory locks serialize each bucket. Google OIDC only. | Distributed IPs can still attempt logins. Add an edge rate limit if needed. |
| Public mosque proxy abuse | `/api/mosques` caches Overpass results per data center, tries mirrors sequentially, and applies a best-effort per-IP edge limit. | Cache and limits are per data center. A hard guarantee needs a Cloudflare WAF rate-limit rule. |
| Production misconfiguration | The app refuses to start with a default or short JWT secret, insecure cookie, localhost CORS, missing Google Client ID, or Subuh enforcement disabled. Compose binds the API to loopback. | An operator can still deploy with a weak but valid secret, over-broad CORS, or an exposed proxy port. |
| Prayer time or mosque registry outage | JAKIM and OSM checks fail closed to `pending_review`. The owner can review the record manually. | A long outage delays verification. |
| Evidence or PII leakage | Private records, no public leaderboard, no facial recognition, zero-retention default, private R2, and account export/deletion. | Logs and backups must be protected by the operator. |
| Supply chain | Lockfile, Dependabot, CI checks, npm audit, pip-audit, and review before merging. | A malicious release inside an allowed range still needs human review. |

## Control map

| Control | Location |
| :--- | :--- |
| Google OIDC verification | `backend/app/auth.py` |
| JWT sessions, device sessions, and revocation | `backend/app/auth.py`, `backend/app/routers/auth.py` |
| Production security validation | `backend/app/config.py` |
| Request size limits and security headers | `backend/app/main.py` |
| Image, duplicate, geofence, and window checks | `backend/app/verification.py` |
| JAKIM prayer window | `backend/app/jakim.py` |
| OSM mosque registry | `backend/app/mosque_registry.py` |
| Database rate limiting | `backend/app/rate_limit.py` |
| Private evidence storage | `backend/app/storage.py` |
| Daily attendance uniqueness | `backend/app/helpers.py`, `backend/app/routers/attendance.py`, `backend/app/routers/owner.py` |
| Mosque limit and fixed radius | `backend/app/routers/attendance.py`, `backend/app/config.py` |
| Support requests | `backend/app/routers/support.py` |
| Client error reporting | `backend/app/main.py`, `src/services/apiClient.ts` |
| Mosque proxy cache and edge limit | `functions/api/mosques.ts` |
| CSP and headers | `backend/app/main.py`, `vite.config.ts` |
| Account export and deletion | `backend/app/routers/auth.py` |
| CI, dependency updates, and uptime | `.github/workflows/`, `.github/dependabot.yml` |

## Verification

Run before a release:

```powershell
npm run typecheck
npm test
npm run test:e2e
$env:PYTHONPATH="backend"
backend\.venv\Scripts\pytest.exe backend\tests -q
backend\.venv\Scripts\ruff.exe check --config backend\ruff.toml backend\app backend\tests
cd video; npx tsc --noEmit; cd ..
```

Manual checks:

- Login, logout, and revoke another device session.
- Reuse a capture nonce and confirm `409`.
- Submit a duplicate image and confirm rejection.
- Submit from outside 150m and confirm rejection or review.
- Submit outside the Subuh window and confirm rejection or review.
- Submit a second verified record for the same day and confirm `409`.
- Verify `/readyz`, `/health`, and the security headers.
- Confirm the app refuses to start with an unsafe production configuration.

## Known limitations

- A determined user can spoof browser geolocation.
- A unique but old photo can pass unless liveness or hardware attestation is added.
- JAKIM and OpenStreetMap availability directly affect verification.
- The Pages Function edge limit is per data center and best-effort; a WAF rule is required for a hard limit.
- The deployment operator is responsible for database, R2, backup, and log security.
