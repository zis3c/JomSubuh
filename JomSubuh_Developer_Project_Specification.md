# JomSubuh — Developer Project Specification

**Document type:** Product Requirements + Technical Design + Agent Implementation Guide  
**Project status:** Phase 1 — PWA Foundation & Landing Prototype  
**Architecture decision:** Progressive Web App (React + TypeScript + Vite + Tailwind CSS + `vite-plugin-pwa`) + FastAPI + PostgreSQL + Cloudflare R2 (No Rust, No Android APK)  
**Working name:** JomSubuh  
**Product category:** Progressive Web App (PWA), Subuh-only attendance evidence and integrity verification  
**Primary goal:** Help users build consistency in attending **Subuh** prayer at a nearby surau or mosque by creating a verifiable, privacy-conscious record of attendance in a strict modern, minimalist interface.

---

## 1. Product overview

JomSubuh is a mobile-first application where a user captures a fresh photo of the mosque or its surroundings during the Subuh attendance window. The application collects supporting evidence, submits it to a backend, and receives a verification result. Successful records appear in the user's private attendance history and contribute to consistency metrics such as streaks.

The application must work without requiring a mosque to install hardware, display a QR code, provide an API, or participate in an administrative programme.

### Product principles

1. **Independent:** No mosque-side hardware, QR code, beacon, staff approval, or integration is required.
2. **Evidence-led:** Store the original submitted image and relevant evidence metadata.
3. **Security-conscious:** Treat all client-provided data as untrusted until validated.
4. **Honest verification:** Do not claim that a photo, GPS reading, EXIF field, hash, or device signal proves physical presence with certainty.
5. **Privacy-first:** Attendance history is private by default. Avoid collecting faces or unrelated personal information.
6. **Resilient:** Network or GPS failures should produce a retry or pending state, not automatically accuse a user of cheating.
7. **Encouraging:** The product supports personal consistency; it must not shame users or publicly rank religious practice.

---

## 2. Scope and non-goals

### MVP scope

- User registration, login, and account session management.
- User selects a mosque from a map/search result or places a personal location pin.
- Store the mosque's coordinates and a configurable geofence radius.
- In-app camera capture; no gallery upload in the normal attendance flow.
- Capture timestamp and location evidence at capture time.
- Upload image and evidence to the backend.
- Server-side validation and risk assessment.
- Duplicate/replay checks.
- Private attendance history, daily status, and streak calculation.
- Basic user settings and privacy controls.
- Admin/operator tooling only if required for moderation and support; do not make it a prerequisite for mosque participation.

### Explicit non-goals for MVP

- Mosque QR codes, NFC tags, Bluetooth beacons, or mosque-installed equipment.
- Facial recognition or identity recognition of people in mosque photos.
- Public attendance leaderboards.
- Social feeds, public profiles, or public location sharing.
- Claiming cryptographic proof of a user's physical presence.
- Blockchain, tokenisation, or distributed ledger without a demonstrated requirement.
- AI image classification as a mandatory verification dependency.
- Background tracking of the user's location throughout the day.

---

## 3. User journey

1. User creates an account and grants camera and location permissions.
2. User selects a mosque or creates a mosque location pin.
3. App explains the evidence captured and how it is used.
4. During the configured Subuh check-in window, user opens the in-app camera.
5. App captures a fresh image and obtains a location reading.
6. App creates a capture session identifier and a server-issued, short-lived challenge where online connectivity is available.
7. App uploads the image and evidence payload over HTTPS.
8. Backend validates account, challenge, time window, image type/size, geofence distance, duplicate indicators, and available integrity signals.
9. Backend assigns a status:
   - `verified`: evidence passed configured checks.
   - `pending_review`: evidence is inconclusive or a check could not be completed.
   - `rejected`: evidence clearly violates a defined rule.
   - `retry_required`: transient issue such as network or location unavailable.
10. User sees the result and the record appears in private attendance history.

**Important wording:** The UI should say “Evidence verified” or “Checks passed”, not “Guaranteed physical attendance”.

---

## 4. Functional requirements

### FR-01 — Account

- Authenticate users exclusively via **Google SSO** (Google Identity Services / OIDC ID Token verified on the FastAPI backend). No local password registration or password-reset flows.
- Support session expiry and revocation.
- Keep user identifiers internal; never expose sequential database IDs publicly.
- Provide account deletion and data export workflows.

### FR-02 — Mosque location

- Allow selection from a trusted map/place dataset where available.
- Allow manual pin placement if a place result is missing.
- Store latitude, longitude, optional name/address, configured radius, and provenance (`place_search` or `user_pin`).
- Clearly explain that user-selected coordinates are not independently verified.
- Prevent users from silently changing a mosque location for historical records. Location changes should be versioned and audited.

### FR-03 — Camera capture

- Use the device camera directly in the attendance flow.
- Do not expose a gallery picker in the normal check-in path.
- Generate a unique capture/session ID.
- Capture the image as close as possible to the location reading.
- Record client capture time as an untrusted signal.
- Preserve the original uploaded file; do not rely only on a recompressed or watermarked copy.
- Explain permission requirements and provide a graceful failure path.

### FR-04 — Evidence collection

Collect only necessary evidence:
- Original image bytes.
- SHA-256 digest calculated by the client and independently by the server.
- Client capture timestamp.
- Server receipt timestamp.
- Latitude and longitude, if permission is granted.
- Location accuracy estimate and provider/source when available.
- Device/app version and platform.
- Short-lived server challenge/nonce when online.
- Available platform integrity/attestation result, if implemented.

Do not assume EXIF exists. Do not treat EXIF as authoritative. Do not collect persistent device identifiers unless a documented security requirement and privacy review justify them.

### FR-05 — Verification

- Verify the server-issued challenge is valid, unexpired, and unused.
- Validate upload size, MIME type, file signature, and image decoding.
- Calculate server-side SHA-256.
- Compare location with the selected mosque geofence using a documented distance calculation.
- Consider location accuracy; do not treat a coordinate as exact.
- Detect exact duplicate images using cryptographic hashes.
- Use perceptual hashes as a risk signal for resized/recompressed/visually similar images, not as sole proof of fraud.
- Check repeated submissions and implausible timing/location patterns.
- Record each check, result, reason code, and verification engine version.
- Return a transparent status and user-friendly reason.

### FR-06 — Attendance history

- Show date, mosque, status, and time.
- Calculate streaks using a clearly documented local-time and Subuh-window policy.
- Allow a user to view their own evidence and verification details.
- Do not expose another user's attendance history.

### FR-07 — Notifications

Optional for MVP:
- User-controlled reminder before the Subuh window.
- Do not imply that a reminder guarantees attendance.
- Do not send sensitive location details in notification previews.

---

## 5. Security and threat model

### Security objectives

- Make reuse of old evidence harder.
- Make post-upload modification detectable.
- Reduce the impact of manipulated client data.
- Keep attendance records private and access-controlled.
- Make verification decisions explainable and auditable.
- Avoid false accusations from unreliable device signals.

### Threats and mitigations

| Threat | Proposed mitigation | Limitation |
|---|---|---|
| Reusing an old photo | Short-lived server challenge, capture session, exact hash and perceptual-hash comparison | A fresh photo can still be staged or photographed from outside |
| Editing image after capture | Server-side hash, immutable original object, signed verification record | Cannot prove the scene itself is genuine |
| EXIF editing | Treat EXIF as advisory; compare with server receipt and app evidence | EXIF can be removed or forged |
| Mock GPS | Platform mock-location signals, location accuracy, plausibility checks, optional attestation | No universal method fully prevents GPS spoofing |
| Client API manipulation | Server-side validation, authentication, schema validation, rate limits | Compromised devices may still submit deceptive evidence |
| Replay request | One-time nonce, expiry, idempotency key, replay table | Offline mode needs a separate design |
| Record alteration | Append-only audit events, database permissions, signed verification payload | A privileged infrastructure administrator may still alter systems |
| Account takeover | Secure authentication, session revocation, rate limits | Depends on chosen identity provider and account recovery |
| Duplicate accounts | Abuse signals and rate limits; avoid invasive device fingerprinting | Do not assume one device equals one person |
| Network interception | HTTPS/TLS; secure token storage | TLS does not make client data truthful |

### Important security rules

1. **Client data is untrusted.** Recalculate hashes and validate all important fields on the server.
2. **Hashing is not proof of authenticity.** SHA-256 detects byte-level changes when a trusted digest exists; it does not prove when or where an image was captured.
3. **Digital signatures are not proof of location.** They can protect a record's integrity after signing.
4. **GPS is a signal, not ground truth.** Mock-location detection and attestation are risk signals, not guarantees.
5. **No silent rejection for transient failures.** Provide retry or pending states for unavailable location, network, or attestation services.
6. **Do not use facial recognition.** Photos should focus on mosque architecture or surroundings and avoid capturing identifiable worshippers where possible.
7. **Minimise retention.** Define image/evidence retention and deletion policies before production.

### Suggested verification model

Use a rule-based risk model initially. Avoid opaque machine-learning decisions in the MVP.

Example checks:
- Challenge valid and unused.
- Submission inside configured attendance window.
- Image decodes and passes file validation.
- Server hash recorded.
- Location available and accuracy acceptable.
- Distance within configured radius, with uncertainty considered.
- No exact duplicate submission.
- No high-confidence perceptual duplicate.
- No obvious impossible time/location sequence.
- Platform integrity signal recorded when available.

Possible outcomes:
- `verified`: required checks passed.
- `pending_review`: ambiguous or incomplete signals.
- `rejected`: a specific, documented rule failed.
- `retry_required`: temporary technical failure.

Do not invent a “100% confidence” score. If a numeric risk score is later introduced, document calibration and false-positive rates.

---

## 6. Proposed architecture

### Logical components

```text
Mobile App
  ├── Authentication
  ├── Mosque Selector / Map
  ├── Camera Capture
  ├── Location Evidence Collector
  ├── Secure Upload Client
  └── Attendance History
          |
          | HTTPS / authenticated API
          v
Backend API
  ├── Authentication & Authorisation
  ├── Capture Session / Challenge Service
  ├── Evidence Ingestion
  ├── Image Validation & Hashing
  ├── Location / Geofence Verification
  ├── Duplicate & Replay Detection
  ├── Risk / Decision Engine
  ├── Attendance Service
  └── Audit Event Service
          |
          +---- PostgreSQL
          |
          +---- Cloudflare R2 (private evidence bucket)
          |
          +---- Optional platform attestation provider
```

### Selected stack

Use this architecture for the MVP. Do not introduce Rust or a native Android APK.

- **Frontend (PWA):** React 19 + TypeScript + Vite + Tailwind CSS v4 + `vite-plugin-pwa` (installable Progressive Web App with offline shell caching).
- **Camera (PWA):** Web `MediaDevices.getUserMedia({ video: { facingMode: 'environment' } })` in-app camera stream; do not provide a gallery-import route for normal check-ins.
- **Location (PWA):** Browser Geolocation API (`navigator.geolocation.getCurrentPosition` with `enableHighAccuracy: true`), requesting a fresh reading only during check-in or nearby surau/masjid discovery.
- **Prayer-time API (JAKIM):** `api.waktusolat.app/v2/solat/{zone}` (sourced from JAKIM e-Solat) to fetch official Malaysian Subuh & Syuruk times and auto-detect the user's JAKIM zone from GPS coordinates.
- **Nearby Surau & Masjid Discovery:** OpenStreetMap Overpass API (zero-cost, no API key required) to auto-detect nearby *surau* and *masjid* from user coordinates, with Google Maps directions deep-links (and optional Google Places API if upgraded later).
- **Design & Aesthetic:** Strict modern and minimalist ("tidak serabut") using a **modern Islamic green** palette (`#04150F` deep emerald background, `#10B981` / `#34D399` emerald accents, `#072118` glass surfaces, `Plus Jakarta Sans` + `Inter`). Landing page smoothness and viewport-fit inspired by `USAS Class Timetable`, tailored with JomSubuh's own serene Subuh personality.
- **Backend:** Python FastAPI.
- **Database:** PostgreSQL, with SQLAlchemy + Alembic for ORM and migrations.
- **Image/object storage:** Cloudflare R2, using a private bucket and its S3-compatible API.
- **Image access:** short-lived presigned upload/download URLs or backend-proxied access; never expose R2 credentials in the PWA client.
- **Testing:** Vitest + React Testing Library + Playwright for PWA; Pytest for FastAPI backend; integration tests for upload and verification.

The first release should remain a single PWA frontend + single FastAPI backend + PostgreSQL database + R2 object storage. Do not introduce microservices, Kubernetes, Rust, or native APK builds for the MVP.

### Architecture rules

- Keep verification logic in backend services, not only in the mobile app.
- Store original evidence images in a private Cloudflare R2 bucket; serve them only through authorised, short-lived access.
- Store structured metadata, object keys, hashes, and status in PostgreSQL. Do not store image blobs in PostgreSQL.
- Use database migrations.
- Keep secrets in environment variables or a secrets manager.
- Separate development, staging, and production configuration.
- Add structured logs without logging raw image bytes, access tokens, or unnecessary precise location data.

---

## 7. Cloudflare R2 image storage design

Cloudflare R2 is the selected image store for the MVP because its standard storage pricing includes a 10 GB-month free tier and it does not charge data-egress fees. Actual costs still depend on stored image volume and request counts; verify current pricing before production launch.

### Storage rules

- Create a dedicated **private** R2 bucket for attendance evidence. Disable public bucket access.
- Use opaque, random object keys such as `evidence/{user_uuid}/{attendance_uuid}/{random_id}.jpg`; do not put names, email addresses, or coordinates in object keys.
- Keep the R2 account credentials and S3 access keys only on the backend in environment secrets. Never bundle them in the Android app.
- Prefer a backend-issued, short-lived presigned PUT URL for uploads. The app requests an upload intent, uploads directly to R2, then calls the backend to finalise the submission. Alternatively, proxy uploads through FastAPI for the simplest first prototype, accepting the extra backend bandwidth/load.
- Limit presigned URL lifetime, object size, content type, and allowed object key. Treat client-supplied content type as untrusted and validate the actual file after upload.
- After upload, the backend fetches the object from R2, validates and decodes it, calculates SHA-256 itself, and only then creates/finalises the attendance evidence record.
- Store only the R2 object key and evidence metadata in PostgreSQL. Do not store a permanent public R2 URL.
- For image viewing, backend authorises ownership and issues a short-lived presigned GET URL. Do not allow one user to request another user's object.
- Configure lifecycle/retention rules only after the product retention policy is decided. Deletion must remove both the database record (or anonymised audit reference) and its R2 object according to the documented policy.
- Use a separate bucket or clear key prefix for development/staging and production.

### Recommended upload flow

1. Android app requests `POST /v1/attendance/upload-intents` with an authenticated capture session and expected file metadata.
2. FastAPI validates the session and issues a short-lived presigned R2 upload URL plus an opaque object key.
3. Android uploads the image bytes directly to R2 over HTTPS.
4. Android calls `POST /v1/attendance/finalise` with the upload intent ID and evidence metadata.
5. FastAPI verifies the object exists, checks its size/type, reads and decodes it, computes SHA-256, and runs the verification checks.
6. FastAPI stores the final object key, server hash, and decision in PostgreSQL.
7. The app fetches the resulting attendance status from the API.

Do not mark a check-in as verified merely because the R2 upload succeeded. Upload success and attendance verification are separate events.

---

## 8. Initial data model

The following is a conceptual schema. Refine it during implementation.

### `users`
- `id` UUID primary key
- `email` or auth-provider subject
- `created_at`
- `account_status`

### `mosques`
- `id` UUID primary key
- `created_by_user_id` nullable UUID
- `name`
- `latitude`
- `longitude`
- `geofence_radius_m`
- `location_source`
- `location_version`
- `created_at`
- `updated_at`

### `capture_sessions`
- `id` UUID primary key
- `user_id`
- `mosque_id`
- `nonce_hash`
- `issued_at`
- `expires_at`
- `used_at` nullable
- `status`

### `attendance_records`
- `id` UUID primary key
- `user_id`
- `mosque_id`
- `capture_session_id`
- `object_key` (R2 object key; never a public URL)
- `server_sha256`
- `client_sha256` nullable
- `client_captured_at` nullable
- `server_received_at`
- `latitude` nullable
- `longitude` nullable
- `location_accuracy_m` nullable
- `status`
- `verification_version`
- `created_at`

### `verification_checks`
- `id` UUID primary key
- `attendance_record_id`
- `check_name`
- `result`
- `reason_code` nullable
- `details_json` with minimised, non-sensitive details
- `checked_at`

### `audit_events`
- `id` UUID primary key
- `actor_user_id` nullable
- `entity_type`
- `entity_id`
- `event_type`
- `event_metadata`
- `created_at`

Security requirements:
- Enforce user ownership in every attendance query.
- Add indexes for user/date, mosque, session and duplicate lookup.
- Never store raw authentication secrets.
- Avoid storing more precise location history than necessary.
- Define retention and deletion behavior for object storage and database rows.
- Consider append-only permissions or external log export for audit events.

---

## 9. API outline

Illustrative endpoints; final naming and schemas are to be agreed during implementation.

### Authentication (Google SSO only)
- `POST /v1/auth/google` — verify Google OIDC ID token server-side and issue session.
- `GET /v1/auth/me` — return current authenticated user profile.
- `POST /v1/auth/logout` — revoke active session.
- `POST /v1/auth/refresh` — rotate/refresh session token.

### Mosques
- `GET /v1/mosques/search`
- `POST /v1/mosques`
- `GET /v1/mosques/{mosque_id}`
- `PATCH /v1/mosques/{mosque_id}`

### Capture and attendance
- `POST /v1/capture-sessions` — issue short-lived one-time challenge.
- `POST /v1/attendance/upload-intents` — validate capture session and issue a short-lived R2 presigned upload URL.
- `POST /v1/attendance/finalise` — verify uploaded object and submit evidence for server-side checks.
- `GET /v1/attendance` — current user's history.
- `GET /v1/attendance/{record_id}` — current user's record and checks.
- `POST /v1/attendance/{record_id}/retry` — retry only where supported.

### API requirements
- Validate request schemas and content types.
- Apply authentication, authorisation, rate limiting and upload limits.
- Use idempotency keys for submission retries.
- Ensure a capture challenge can be consumed only once.
- Avoid leaking whether another user's record exists.
- Return stable machine-readable error codes.
- Use pagination for history.
- Do not accept a client-supplied `verified` status.

---

## 10. Capture and verification sequence

```text
User opens check-in
    |
    v
App requests capture session
    |
    v
Backend issues short-lived one-time nonce
    |
    v
App captures fresh image and location signal
    |
    v
App uploads image + evidence + nonce
    |
    v
Backend authenticates user and validates nonce
    |
    v
Backend validates image and calculates SHA-256
    |
    v
Backend checks time window and geofence
    |
    v
Backend checks duplicate/replay indicators
    |
    v
Backend records individual verification checks
    |
    v
Backend assigns verified / pending_review / rejected / retry_required
    |
    v
App displays result and updates private history
```

For offline operation, do not simply trust a client-generated timestamp or nonce. Treat offline submissions as a separate feature requiring a documented risk model; it is acceptable to defer offline check-in from MVP.

---

## 11. Time and Subuh policy

Prayer times vary by location and date. Do not hard-code one global Subuh time.

Before implementation, decide:
- Which prayer-time source or calculation method will be used.
- Whether the check-in window begins at Subuh time or a configurable number of minutes before/after it.
- Whether the window closes at sunrise or another explicitly chosen cutoff.
- Which timezone applies to the mosque.
- How daylight-saving/timezone edge cases are handled.
- How a user's streak is calculated when they travel or select another mosque.

Store timestamps in UTC and convert using the mosque's IANA timezone for display and policy evaluation. Keep the policy version with each attendance decision so historical records remain explainable.

Do not imply that the application can determine whether the user prayed; it only assesses submitted attendance evidence.

---

## 12. Privacy and safety requirements

- Private-by-default attendance records.
- Explicit consent before camera and location collection.
- Explain why each permission is required.
- Do not collect continuous background location.
- Do not use facial recognition.
- Encourage framing the mosque building or an unoccupied area rather than worshippers.
- Encrypt traffic in transit and use provider-supported encryption at rest.
- Use private image storage and short-lived authorised URLs.
- Provide retention, deletion, and account-removal policies.
- Restrict staff/admin access and audit privileged access.
- Avoid public streaks or social comparison by default.
- Do not expose mosque coordinates as a user's live location.
- Review applicable Malaysian privacy and data-protection requirements before public release.

---

## 13. User interface screens

MVP screens:

1. Welcome / product explanation.
2. Sign up / sign in.
3. Permission explanation.
4. Mosque selection and map.
5. Home dashboard with next Subuh window and personal streak.
6. Camera capture screen.
7. Upload / verification progress.
8. Verification result with clear reason.
9. Attendance history.
10. Attendance detail and evidence.
11. Settings, privacy, retention and account deletion.

UI language should be encouraging, respectful, and non-punitive. Avoid wording such as “You cheated” unless there is a clear, reviewed basis. Prefer neutral explanations such as “Location could not be verified; please try again.”

---

## 14. Testing strategy

### Unit tests
- Geofence distance and accuracy handling.
- Time-window calculations and timezone conversion.
- Nonce expiry and single-use behavior.
- SHA-256 server calculation.
- Exact duplicate and perceptual duplicate logic.
- Attendance streak calculation.
- Authorisation and ownership checks.

### Integration tests
- Capture session issuance and expiry.
- Valid evidence submission.
- Reused nonce rejection.
- Repeated image detection.
- Invalid MIME type and oversized upload.
- Missing/poor-accuracy location.
- Network retry and idempotent upload.
- Private image access control.
- User A cannot access User B's records.

### Security tests
- Modify request fields and try to submit forged status.
- Replay an old upload.
- Reuse the same image across dates/accounts.
- Change client timestamp.
- Submit manipulated EXIF.
- Submit a mocked location signal in a controlled test environment.
- Attempt unauthorised Cloudflare R2 object access.
- Attempt IDOR on attendance and mosque endpoints.
- Test rate limits and oversized/malformed images.
- Inspect logs for leaked tokens, image data, or unnecessary coordinates.

All testing must use accounts, devices, and environments the developer is authorised to test. Do not test by disrupting real mosque networks or collecting bystanders' images.

---

## 15. Implementation phases

### Phase 0 — Repository reconnaissance and decisions
- Confirm PWA target browsers (mobile Chrome/Safari/Edge) and installability requirements (`vite-plugin-pwa`).
- Confirm JAKIM e-Solat / `api.waktusolat.app` Subuh + Syuruk time window policy.
- Confirm nearby surau & masjid discovery via OpenStreetMap Overpass API (with optional Google Maps fallback).
- Confirm geofence policy, retention policy, and modern Islamic green design system.
- Write architecture decision records for major choices.

### Phase 1 — Working MVP
- Scaffold React + TypeScript + Vite + Tailwind CSS PWA and FastAPI backend.
- Build the modern emerald-green, minimalist landing page & Subuh-only dashboard.
- Integrate JAKIM Subuh & Syuruk time API + automatic zone detection.
- Integrate Browser Geolocation + OpenStreetMap Overpass API for nearby surau & masjid auto-detection.
- Add authentication.
- Add in-app camera capture (`getUserMedia`) and location collection.
- Add private Cloudflare R2 upload-intent and finalisation flow.
- Add server-side image hash, geofence, and JAKIM Subuh time-window validation.
- Add private attendance history.

### Phase 2 — Security hardening
- One-time server challenge and replay prevention.
- Duplicate-image detection.
- Verification checks and audit events.
- Rate limiting and upload validation.
- Secure object access.
- Platform integrity signals where practical.
- Threat-model review and security tests.

### Phase 3 — Product polish
- Streak and history UX.
- Clear pending/retry states.
- User privacy controls and deletion.
- Accessibility and localisation.
- Monitoring and operational documentation.

### Phase 4 — Release readiness
- Dependency and licence audit.
- Privacy/security review.
- Backup and restore test.
- Staging acceptance test.
- Crash/error monitoring.
- Store listing and release process.

Do not start a later phase until the previous phase has working tests and a reviewable demo.

---

## 16. Repository reconnaissance checklist

When studying GeoTag Camera, ZubaleSecureCheckIn, TapIn, or other references:

- Inspect the repository README and architecture.
- Inspect `LICENSE` before copying any code.
- Identify the framework and minimum OS versions.
- Find camera capture implementation.
- Find location permission and location collection logic.
- Find EXIF extraction and watermark code.
- Find hashing/signature implementation.
- Find mock-location or integrity checks.
- Find backend/API and storage assumptions.
- Review dependency freshness and known vulnerabilities.
- Record what is reusable, what must be rewritten, and what is unsuitable.
- Do not assume repository claims are independently verified.
- Do not copy code without preserving required licence notices and attribution.

---

## 17. Definition of done for MVP

MVP is complete when:

- A user can register and log in.
- A user can select or pin a mosque location.
- A user can capture a fresh photo in-app.
- The app can submit the image and available location evidence.
- The backend independently validates the image and calculates its hash.
- The backend applies documented time-window and geofence rules.
- Replayed challenge tokens are rejected.
- Duplicate images are flagged according to documented rules.
- Attendance status is stored and shown in private history.
- A user cannot access another user's evidence or records.
- Transient failures can be retried without duplicate attendance creation.
- Tests cover the key verification and authorisation paths.
- Documentation explains the limits of each security signal.

---

# 18. AI coding agent instructions

You are the engineering agent implementing JomSubuh. Follow these rules throughout the project.

## Operating rules

1. Start by inspecting the existing repository, current files, git status, project conventions, and installed toolchain. Do not overwrite existing work.
2. Read the reference repositories and their licences before proposing code reuse. Do not assume you can copy code or that a repository is secure.
3. Do not implement the entire application in one pass. Work phase by phase and keep the application runnable.
4. Before a substantial change, write a short plan listing files/modules affected, risks, and tests.
5. Prefer small, reviewable commits or coherent changes. Do not make commits unless asked.
6. Never put secrets, API keys, signing keys, credentials, or production tokens in source control.
7. Do not trust client-provided timestamps, hashes, GPS, EXIF, or status fields.
8. Never allow the client to set an attendance record to `verified`.
9. Keep images private and enforce ownership checks on every read.
10. Do not add facial recognition, background tracking, public leaderboards, blockchain, or AI fraud scoring unless explicitly approved.
11. If a security requirement cannot be guaranteed, document the limitation and implement a measurable mitigation.
12. Ask before introducing paid services, new infrastructure costs, destructive migrations, or breaking API changes.
13. If a requirement is ambiguous, identify the smallest decision needed and ask rather than inventing policy.
14. Run relevant tests, lint, type checks, and build checks after each phase. Report actual results; never claim a test passed if it was not run.
15. Maintain `README.md`, `.env.example`, architecture notes, API docs, and setup instructions as implementation evolves.

## Required working documents

Maintain these files in the project repository:

- `README.md` — project overview and local setup.
- `docs/PROJECT_SPEC.md` — this specification, updated when decisions change.
- `docs/ARCHITECTURE.md` — actual architecture and data flow.
- `docs/THREAT_MODEL.md` — threats, mitigations, residual risks.
- `docs/API.md` — implemented API contracts.
- `docs/DECISIONS.md` — architecture decision records.
- `docs/ROADMAP.md` — phases, tasks, status, blockers.
- `.env.example` — variable names only; no secrets.

## First task for the agent

Do not begin by generating the full application.

1. Inspect the current workspace and report its contents and existing technology.
2. Inspect the reference repositories provided by the developer, including licence and relevant implementation files. If network access is unavailable, clearly report that limitation.
3. Produce a concise repository reconnaissance report.
4. Identify platform-specific risks for camera, location, secure storage, and attestation.
5. Propose a minimal architecture and phased implementation plan.
6. List unresolved product decisions, especially Subuh time source/window, geofence radius, mosque location source, evidence retention, target mobile platform, and offline support.
7. Wait for developer approval before large-scale implementation.

## Required response format after each work session

- **Completed:** concrete files and features changed.
- **Tests:** exact commands and pass/fail results.
- **Security impact:** protections added and residual risks.
- **Decisions needed:** only blockers that require developer input.
- **Next step:** one small, testable task.

---

## 19. Open product decisions

These are not silently assumed. The developer must decide them before the related feature is finalised.

2. Which prayer-time source/calculation method should define the Subuh window?
3. What is the allowed check-in window around Subuh?
4. What initial geofence radius should be used, and can users adjust it?
5. How will mosque pins be sourced and reviewed?
6. How long should original photos and evidence be retained?
7. Should inconclusive submissions enter `pending_review` or simply allow retry?
8. Is offline check-in required for the first release?
9. Which map provider fits the available budget? OpenStreetMap Overpass API (free) with Google Maps directions links; Cloudflare R2 is the selected image storage provider.
10. Account authentication method: **Decided — Google SSO only** (free OAuth 2.0 / OIDC).

**End of specification.**
