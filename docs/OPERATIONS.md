# JomSubuh Operations

## Health and readiness

- `GET /health` returns service status and feature flags.
- `GET /readyz` checks the database and returns `503` when unavailable.

Point an uptime monitor at `/readyz`. The scheduled GitHub workflow uses the repository variable `PRODUCTION_HEALTH_URL`.

## Backups

Run the backup script on a schedule:

```powershell
powershell -File scripts\backup.ps1 -OutDir D:\backups\jomsubuh
```

- SQLite uses the online backup API, safe while the app is running.
- PostgreSQL uses `pg_dump --format=custom` and needs PostgreSQL client tools.
- Local evidence is zipped when present.
- Backups older than 30 days are deleted from the chosen folder.

Restore SQLite: stop the API, copy the backup over `jomsubuh.db`, start the API.
Restore PostgreSQL: `pg_restore --clean --no-owner -d "$DATABASE_URL" backup.sql`.

## Logs

The API writes one JSON object per request to stderr with `event`, `request_id`, `method`, `path`, `status`, `duration_ms`, and `client_ip`. Client-side errors arrive at `POST /v1/client-errors`.

- Collect stderr with your process manager or container runtime.
- Keep at least 30 days.
- Alert on `request_failed` events and on `/readyz` failures.
- Do not log request bodies, cookies, or authorization headers.

## Migrations

Run before every deploy:

```powershell
alembic -c backend\alembic.ini upgrade head
```

Production never uses `create_all`; that only runs when `ENVIRONMENT` is not `production`.

## Deployment

A minimal container setup is included:

```powershell
$env:POSTGRES_PASSWORD = "..."
$env:JWT_SECRET_KEY = "..."
$env:GOOGLE_CLIENT_ID = "..."
$env:CORS_ORIGINS = "https://your-app.example"
$env:OWNER_EMAILS = "owner@example.com"
docker compose -f docker-compose.prod.yml up -d --build
```

Terminate TLS at a reverse proxy or platform load balancer and forward `X-Forwarded-Proto` and the client IP. Set `TRUST_PROXY_HEADERS=true` only when a trusted proxy sets those headers.

## Incident checklist

1. Check `/readyz` and recent `request_failed` logs.
2. Verify database disk space and connection limits.
3. Confirm JAKIM and Overpass availability; records will go to `pending_review` when they fail.
4. If a secret leaked, rotate `JWT_SECRET_KEY` (this invalidates all sessions) and the affected provider keys.
5. Restore the latest backup if data corruption is confirmed.
