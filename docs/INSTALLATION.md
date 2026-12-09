# Installation

This guide covers local development and a production deployment of JomSubuh. For day-two operations see [Operations](OPERATIONS.md).

## Prerequisites

- Node.js `^20.19.0` or `>=22.12.0` (v22 recommended). Vite 8 does not support Node 18.
- Python 3.12+
- npm 9+
- A modern browser with camera and geolocation support

## Environment

Copy the templates and edit them:

```powershell
Copy-Item .env.example .env
Copy-Item backend\.env.example backend\.env
```

### Frontend `.env`

| Name | Required | Purpose |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Production | HTTPS origin of the FastAPI backend. |
| `VITE_GOOGLE_CLIENT_ID` | Real SSO | Google OAuth Web Client ID. |

When `VITE_GOOGLE_CLIENT_ID` is empty, the sign-in button uses the backend dev mock with `dev:jemaah@jomsubuh.tech`.

### Backend `backend/.env`

| Name | Required | Purpose |
| :--- | :--- | :--- |
| `ENVIRONMENT` | Yes | `development` or `production`. |
| `DATABASE_URL` | Yes | `sqlite:///./jomsubuh.db` or `postgresql+psycopg://...`. |
| `JWT_SECRET_KEY` | Yes | 32+ random characters. The default is rejected in production. |
| `GOOGLE_CLIENT_ID` | Real SSO | Must match the frontend client ID. |
| `CORS_ORIGINS` | Yes | Comma-separated exact origins. Localhost origins are rejected in production. |
| `TRUSTED_HOSTS` | Recommended | Comma-separated host allowlist. `*` disables the check. |
| `TRUST_PROXY_HEADERS` | Behind a proxy | Set `true` only when Cloudflare or nginx sets the client IP headers. |
| `ENFORCE_SUBUH_WINDOW` | Yes in production | Must be `true` in production. |
| `SESSION_COOKIE_SECURE` | Yes in production | Must be `true` in production. |
| `SESSION_COOKIE_SAMESITE` | Cross-site only | Use `none` when frontend and API are on different sites. |
| `REQUIRE_MOSQUE_REGISTRY_VERIFICATION` | Yes in production | Enables OSM mosque coordinate checks. |
| `STORE_RAW_EVIDENCE` | No | `false` keeps zero-retention mode. |
| `MAX_UPLOAD_BYTES` | No | Maximum evidence upload size. |
| `MAX_JSON_BODY_BYTES` | No | Maximum JSON request body. |
| `MAX_IMAGE_PIXELS` | No | Maximum decoded image pixels. |
| `DEFAULT_GEOFENCE_RADIUS_M` | No | Fixed attendance radius. Defaults to `150`; clients cannot override it. |
| `MAX_MOSQUES_PER_USER` | No | Maximum saved mosques per user. Defaults to `100`. |
| `OWNER_EMAILS` | Owner features | Comma-separated emails allowed to use the Owner Inspector and support inbox. |
| `R2_*` | No | Cloudflare R2 credentials for private evidence storage. |

Never commit `.env` or `.dev.vars`. Both are gitignored.

## Local Development

### 1. Frontend

```powershell
npm install
npm run dev
```

Open `http://localhost:5173`.

### 2. Backend

```powershell
python -m venv backend\.venv
backend\.venv\Scripts\pip.exe install -r backend\requirements-dev.txt
$env:PYTHONPATH="backend"
backend\.venv\Scripts\alembic.exe -c backend\alembic.ini upgrade head
backend\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

The API is available at `http://localhost:8000`. Development creates missing tables and development columns automatically. Production must use Alembic only.

### 3. Google SSO

1. Create an OAuth 2.0 Web Client in Google Cloud Console.
2. Add `http://localhost:5173` and the production frontend origin as authorized JavaScript origins.
3. Put the same client ID in `VITE_GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_ID`.
4. Restart both servers.

For local UI testing without Google, leave the client ID empty and use the dev sign-in button.

## Database

Development SQLite:

```env
DATABASE_URL=sqlite:///./jomsubuh.db
```

Production PostgreSQL:

```env
DATABASE_URL=postgresql+psycopg://user:password@host:5432/jomsubuh
```

Run migrations on every deploy:

```powershell
backend\.venv\Scripts\alembic.exe -c backend\alembic.ini upgrade head
```

A fresh production database needs the migration before the API starts. The current head is `0005_support_requests`. The app intentionally skips `create_all` when `ENVIRONMENT=production`.

Deploy behind Caddy or another reverse proxy with `TRUST_PROXY_HEADERS=true` and keep the API port bound to loopback. Otherwise every client shares one rate-limit bucket.

## Tests

```powershell
npm run typecheck
npm test
npm run test:e2e

$env:PYTHONPATH="backend"
backend\.venv\Scripts\pytest.exe backend\tests -q
backend\.venv\Scripts\ruff.exe check --config backend\ruff.toml backend\app backend\tests
```

Playwright starts a local Vite server automatically. Install the browser once with `npx playwright install chromium`.

For the Remotion project:

```powershell
cd video
npm install
npx tsc --noEmit
npm run studio
```

See [Video projects](../video/README.md) for render and thumbnail commands.

## Deploy Frontend

Cloudflare Pages is recommended because the mosque proxy is a Pages Function in `functions/`.

1. Build with the production API origin:

   ```powershell
   $env:VITE_API_BASE_URL="https://api.jomsubuh.tech"
   $env:VITE_GOOGLE_CLIENT_ID="..."
   npm run build
   ```

2. Deploy `dist/` with Wrangler or the included GitHub workflow.
3. `npm run build` generates `_headers` with CSP and HSTS, and copies `404.html` for unknown paths.
4. Set the same `VITE_*` values in the deploy environment before building.

## Deploy Backend

### Docker and PostgreSQL

```powershell
$env:POSTGRES_PASSWORD="..."
$env:JWT_SECRET_KEY="..."
$env:GOOGLE_CLIENT_ID="..."
$env:CORS_ORIGINS="https://jomsubuh.tech"
$env:OWNER_EMAILS="owner@jomsubuh.tech"

docker compose -f docker-compose.prod.yml up -d --build
```

The image runs migrations, starts uvicorn as a non-root user, and persists PostgreSQL data in a named volume. The Compose file binds the API to `127.0.0.1:8000`. Terminate TLS at Cloudflare, nginx, or your platform load balancer, forward `X-Forwarded-Proto`, and keep `TRUST_PROXY_HEADERS=true` on that host.

### Manual

```powershell
$env:PYTHONPATH="backend"
backend\.venv\Scripts\alembic.exe -c backend\alembic.ini upgrade head
backend\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000
```

Put the process behind a process manager and HTTPS proxy. Set `TRUST_PROXY_HEADERS=true` only when the proxy overwrites the client IP headers.

## Troubleshooting

| Symptom | Likely cause | Action |
| :--- | :--- | :--- |
| App refuses to start in production | Missing or unsafe production setting | Read the startup error and fix the named variable. |
| Login returns 503 | `GOOGLE_CLIENT_ID` missing on the backend | Set the client ID and restart. |
| API requests blocked by CORS | Origin not listed exactly in `CORS_ORIGINS` | Add the exact HTTPS origin. |
| Cookies not sent cross-site | `SESSION_COOKIE_SAMESITE` not `none` | Set `none` and keep both sites on HTTPS. |
| Records go to `pending_review` | JAKIM or OSM was unavailable | Check the external service and review the record later. |
| Mosque list empty or slow | Overpass mirrors are busy or rate-limited | The app falls back to direct mirrors and then the last cached mosque. Retry from the refresh button. |
| `alembic` command not found | Dependencies not installed in the venv | Re-run `pip install -r backend\requirements-dev.txt`. |
| Playwright browser missing | Browser not downloaded | `npx playwright install chromium`. |
| Stale PWA assets | Service worker cache | Hard reload, then verify the new deployment. |
