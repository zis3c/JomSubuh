# Security Policy

## Supported versions

Only the latest release receives security fixes.

| Version | Supported |
| :--- | :--- |
| 0.1.x | Yes |
| Older | No |

## Reporting a vulnerability

Use the private vulnerability reporting form on the GitHub repository. Do not open a public issue.

Include:

- A short description and impact.
- Steps to reproduce, if safe.
- The affected endpoint or screen.
- Suggested fix, if known.

Do not include real student credentials, session cookies, or evidence photos. There is no paid bug bounty. Response time depends on maintainer availability, and the report will be acknowledged when it is received.

## Security architecture

JomSubuh verifies attendance on the server. The browser is treated as an untrusted client.

- **Google SSO:** Google OIDC ID tokens are verified on the server. No passwords are stored.
- **Sessions:** HS256 JWTs are accepted as a Bearer token or an `HttpOnly` cookie. `token_version` and per-device `UserSession` rows allow revocation. Cookie-authenticated writes require an allowlisted `Origin` header.
- **Attendance challenge:** A one-time nonce is stored as a hash with a five-minute TTL. It is consumed atomically before the image is processed.
- **Images:** Pillow validates the decoded format, byte size, and pixel count. The server recomputes `SHA-256` and a perceptual hash. Exact duplicates are rejected and near-duplicates go to `pending_review`.
- **Location:** The server computes the distance with Haversine and requires the raw distance to be inside the fixed 150m radius. Clients cannot request a larger radius, and reported accuracy never extends the pass radius.
- **Prayer window:** In production, the server fetches JAKIM times for the mosque coordinates and checks the 15-minute window itself.
- **Mosque registry:** Coordinates are checked against OpenStreetMap. When OSM is unavailable, the record goes to `pending_review` instead of passing.
- **Daily rule:** Only one `verified` record per user per Malaysia date is accepted, including owner approval. A PostgreSQL row lock serializes concurrent checks.
- **Mosque limit:** Each user can save up to `MAX_MOSQUES_PER_USER` mosques (100 by default) to bound database growth.
- **Uploads:** JSON and multipart requests have server-side size limits. Evidence uploads are read with a bounded buffer.
- **Rate limits:** Sliding-window limits are stored in the database and shared across workers. PostgreSQL advisory locks serialize each bucket and old rows are cleaned periodically. Forwarded IP headers are trusted only when `TRUST_PROXY_HEADERS=true`.
- **Edge proxy:** The `/api/mosques` Pages Function caches results per data center and applies a best-effort 60 requests per minute per IP limit. Add a Cloudflare WAF rule for a hard edge limit.
- **Network exposure:** Production Compose binds the API to `127.0.0.1`; only the trusted reverse proxy exposes it.
- **Production checks:** The app refuses to start when the JWT secret is default or short, the cookie is insecure, CORS is localhost, the Google Client ID is empty, or Subuh enforcement is off.
- **HTTP:** CSP, HSTS, X-Frame-Options, Referrer-Policy, and Permissions-Policy are set on the API and on the Cloudflare Pages build.
- **Privacy:** Zero-retention evidence is the default. When raw evidence is enabled, it is stored in a private R2 bucket with opaque keys. Account export and deletion are available in the app.
- **Containers:** The backend image runs as a non-root user.

## Known limitations

- Browser geolocation can be spoofed. The server can enforce distance but cannot prove hardware GPS.
- A unique, previously unused photo can still be staged. Nonces, duplicate checks, the live-camera UI, and the prayer window reduce abuse but do not prove liveness.
- JAKIM and OpenStreetMap availability affect verification. The app fails closed to `pending_review` for those cases.
- The Pages Function edge limit is per data center and best-effort. Use a WAF rule when a hard limit is required.
- Evidence and location are personal data. Operators must protect the database, logs, R2 credentials, and backups.

See the [Threat Model](THREAT_MODEL.md) for the full analysis and [Operations](OPERATIONS.md) for key rotation and incident response.
