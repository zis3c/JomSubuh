# Panduan Pasang Backend JomSubuh di Tencent VPS (Ubuntu / Debian)

## 1. Buka Port Firewall di Tencent Cloud Console
Pastikan **Firewall / Security Group** untuk VPS anda membenarkan trafik masuk:
- **TCP 22** (SSH)
- **TCP 80** (HTTP untuk sijil SSL)
- **TCP 443** (HTTPS untuk API)

## 2. Pasang Docker di VPS
Log masuk ke VPS melalui SSH dan jalankan:
```bash
sudo apt update && sudo apt install -y ca-certificates curl
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
newgrp docker
```

## 3. Muat Naik Folder `backend/` ke VPS
Dari komputer anda (PowerShell):
```powershell
scp -r backend root@IP_VPS_ANDA:/opt/jomsubuh-backend
```

## 4. Sediakan Fail `.env` Produksi di VPS
Di dalam VPS:
```bash
cd /opt/jomsubuh-backend
cp .env.production.example .env
nano .env
```
Isikan:
- `JWT_SECRET_KEY`: jana dengan `openssl rand -hex 32`
- `GOOGLE_CLIENT_ID`: Client ID Google anda
- `API_DOMAIN`: subdomain anda (cth. `api.domainanda.com` yang sudah dihalakan ke IP VPS), **atau** jika tiada domain, guna `<IP_VPS_ANDA>.sslip.io` (cth. `43.123.45.67.sslip.io`) untuk HTTPS automatik percuma.
- Kekalkan `TRUST_PROXY_HEADERS=true` supaya had kadar dan log menggunakan IP klien sebenar di belakang Caddy/Cloudflare.

## 5. Hidupkan Pelayan + HTTPS Automatik
```bash
docker compose up -d --build
```
Semak kesihatan pelayan:
```bash
curl https://API_DOMAIN_ANDA/health
```
Anda sepatutnya nampak `{"status":"ok",...}`.

## 6. Sambungkan Frontend Cloudflare Pages
Di komputer anda, tetapkan `.env.production` (atau `.env` sebelum `npm run build`):
```env
VITE_API_BASE_URL=https://API_DOMAIN_ANDA
```
Kemudian bina dan *deploy* semula ke Cloudflare Pages:
```powershell
npm run build
npx wrangler pages deploy dist --project-name=jomsubuh
```
Selepas itu, iPhone dan mana-mana peranti boleh terus log masuk dan rekod Subuh di `https://jomsubuh.tech` (atau `https://jomsubuh.pages.dev`).
