# Deploying the JomSubuh Backend on a Tencent VPS (Ubuntu/Debian)

## 1. Open the firewall ports

In the Tencent Cloud console, allow inbound traffic for:

- **TCP 22** (SSH)
- **TCP 80** (HTTP for certificate validation)
- **TCP 443** (HTTPS for the API)

## 2. Install Docker

Log in to the VPS over SSH and run:

```bash
sudo apt update && sudo apt install -y ca-certificates curl
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
newgrp docker
```

## 3. Upload the `backend/` folder

From your computer (PowerShell):

```powershell
scp -r backend root@YOUR_VPS_IP:/opt/jomsubuh-backend
```

## 4. Create the production `.env`

On the VPS:

```bash
cd /opt/jomsubuh-backend
cp .env.production.example .env
nano .env
```

Set:

- `JWT_SECRET_KEY`: generate with `openssl rand -hex 32`.
- `GOOGLE_CLIENT_ID`: your Google OAuth client ID.
- `CORS_ORIGINS=https://jomsubuh.tech,https://www.jomsubuh.tech,https://jomsubuh.pages.dev`.
- `API_DOMAIN=api.jomsubuh.tech` if that subdomain points to the VPS, or use `<VPS_IP>.sslip.io` for automatic HTTPS without a domain.
- `TRUST_PROXY_HEADERS=true` so rate limits and logs use the real client IP behind Caddy and Cloudflare.
- `OWNER_EMAILS`: one or more owner emails for the Owner Inspector.
- Optional R2 settings if raw evidence storage is enabled.
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` for background Subuh reminders. Generate a pair with `python scripts/generate_vapid_keys.py` and paste both values. Keep the private key secret and do not reuse it across environments.

The current migration head is `0006_push_subscriptions`. The API container runs `alembic upgrade head` on startup.

## 5. Start the API and HTTPS

```bash
docker compose up -d --build
```

Check health:

```bash
curl https://api.jomsubuh.tech/health
```

You should see `{"status":"ok",...}`. The API container is bound to `127.0.0.1:8000`; Caddy exposes ports 80 and 443 and terminates TLS.

## 6. Connect the Cloudflare Pages frontend

On your computer, set `.env.production` (or `.env` before `npm run build`):

```env
VITE_API_BASE_URL=https://api.jomsubuh.tech
```

Then build and deploy to Cloudflare Pages:

```powershell
npm run build
npx wrangler pages deploy dist --project-name=jomsubuh
```

The production site is `https://jomsubuh.tech`. The `jomsubuh.pages.dev` preview domain remains available as a fallback.
