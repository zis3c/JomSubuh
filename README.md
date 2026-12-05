# JomSubuh

Aplikasi **PWA (Progressive Web App)** moden dan minimalis yang memfokuskan kepada **solat Subuh berjemaah sahaja** — dilengkapi waktu Subuh rasmi **JAKIM**, pengesanan automatik **surau & masjid berdekatan**, log masuk **Google SSO sahaja**, serta pengesahan bukti kehadiran di pelayan (**FastAPI + PostgreSQL/SQLite + Cloudflare R2**).

## Ciri Utama (Fasa 1)
- **Fokus Subuh Sahaja:** Tetingkap Subuh–Syuruk langsung daripada API JAKIM (`api.waktusolat.app`) dengan auto-kesan zon GPS.
- **Auto-Kesan Surau & Masjid:** OpenStreetMap Overpass API (percuma, tanpa kunci API) + pautan arah Google Maps.
- **Google SSO Sahaja:** Pengesahan OIDC ID Token di pelayan FastAPI tanpa kata laluan.
- **Pengesahan Bukti Pelayan:** Sesi cabaran sekali guna (*one-time nonce*), semakan imej Pillow, pengiraan `SHA-256` di pelayan, pengesanan gambar pendua, semakan geofence + ketepatan GPS, dan kawalan pemilikan ketat (anti-IDOR).
- **Simpanan Privasi:** Menyokong **Cloudflare R2** (bucket peribadi) dengan fallback folder peribadi tempatan untuk pembangunan.

## Cara Jalankan Secara Tempatan

### 1. Frontend PWA (Vite + React + Tailwind)
```powershell
npm install
npm run dev
```
Buka `http://localhost:5173`.

### 2. Backend FastAPI
```powershell
python -m venv backend\.venv
backend\.venv\Scripts\pip.exe install -r backend\requirements.txt
$env:PYTHONPATH="backend"
backend\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

### 3. Ujian & Binaan
```powershell
# Ujian backend (Pytest)
$env:PYTHONPATH="backend"; backend\.venv\Scripts\pytest.exe backend\tests -v

# Semakan jenis & binaan PWA
npm run typecheck
npm run build
```

## Production Checklist (WAJIB)

1. **Environment**
   - Set `ENVIRONMENT=production` pada backend.
   - `JWT_SECRET_KEY` mesti rawak 32+ bait (jangan guna default).
   - `GOOGLE_CLIENT_ID` backend mesti sama dengan `VITE_GOOGLE_CLIENT_ID` frontend.
   - `CORS_ORIGINS` dan `TRUSTED_HOSTS` mesti tepat (contoh: `https://jomsubuh.zis3c.dev,https://jomsubuh-api.zis3c.dev`).
   - `TRUST_PROXY_HEADERS=true` jika backend di belakang Cloudflare/nginx yang menetapkan `CF-Connecting-IP` atau `X-Forwarded-For`.
   - `ENFORCE_SUBUH_WINDOW=true` untuk pengesahan Subuh menggunakan waktu JAKIM di pelayan.
   - App akan enggan start di production jika JWT secret masih default/kurang 32 aksara, cookie tidak secure, CORS masih localhost, Google Client ID kosong, atau `ENFORCE_SUBUH_WINDOW=false`.
   - `STORE_RAW_EVIDENCE=false` untuk mod privasi sifar simpanan, atau konfigurasi R2 bucket peribadi jika bukti foto perlu disimpan.
   - Had input: `MAX_JSON_BODY_BYTES`, `MAX_UPLOAD_BYTES`, dan `MAX_IMAGE_PIXELS`. Upload dibaca secara bounded dan imej melebihi had pixel ditolak.
   - Satu rekod `verified` sahaja dibenarkan untuk setiap pengguna bagi setiap tarikh Malaysia (UTC+8). Geofence kekal 150m; laporan accuracy tidak memberi jarak tambahan.

2. **Database dan migrasi**
   - Gunakan PostgreSQL: `DATABASE_URL=postgresql+psycopg://user:password@host:5432/jomsubuh`.
   - Jalankan migrasi sebelum mula: `backend\.venv\Scripts\alembic.exe -c backend\alembic.ini upgrade head`.
   - Jangan biarkan `create_all` membuat skema di production; ia hanya aktif untuk `ENVIRONMENT=development`.
   - Backup pangkalan data secara berkala dan uji proses restore.

3. **Cookie dan CSRF**
   - Sesi baharu menggunakan cookie `HttpOnly` (`SESSION_COOKIE_SECURE=true` di production).
   - Jika frontend dan API berada pada domain berbeza: `SESSION_COOKIE_SAMESITE=none` dan pastikan kedua-duanya HTTPS.
   - Request yang mengubah data dengan cookie mesti menghantar `Origin` yang tersenarai dalam `CORS_ORIGINS`.

4. **Frontend dan header keselamatan**
   - `npm run build` menghasilkan `dist/_headers` dan `dist/_redirects` untuk Cloudflare Pages (CSP, HSTS, X-Frame-Options, Permissions-Policy).
   - Pastikan `VITE_API_BASE_URL` menunjuk ke API HTTPS production sebelum build; nilai ini dimasukkan ke CSP `connect-src`.
   - Jangan tanggalkan service worker update: `skipWaiting`, `clientsClaim`, dan `cleanupOutdatedCaches` sudah diaktifkan.

5. **Operasi dan pemantauan**
   - Health check: `GET /health`; readiness: `GET /readyz`.
   - Log backend ialah JSON satu baris (`event=request` / `request_failed` / `client_error`) dan ada `X-Request-ID`.
   - Frontend menghantar ralat ke `POST /v1/client-errors` (rate limited) untuk pemantauan tanpa perkhidmatan pihak ketiga.
   - CI GitHub Actions menjalankan typecheck, unit test, build, Playwright e2e, dan ujian backend.
   - Dependabot disediakan untuk npm, pip, dan GitHub Actions.

6. **Semakan keselamatan**
   - `npm audit --omit=dev` dan `pip-audit -r backend/requirements.txt` sebelum release.
   - Pastikan `.env`, `*.db`, `backend/local_evidence/`, dan `dev-dist/` tidak pernah di-commit (lihat `.gitignore`).
   - Uji: login, logout (token lama mesti 401), check-in dalam/luar waktu Subuh, rate limit, dan header keselamatan.

7. **Integriti masjid**
   - `REQUIRE_MOSQUE_REGISTRY_VERIFICATION=true` menyemak koordinat masjid dengan OpenStreetMap sebelum rekod boleh disahkan. Jika OSM tidak dapat dihubungi, rekod masuk `pending_review`.
   - Pemilik boleh semak rekod pending dalam Owner Inspector (Sahkan/Tolak).

8. **Backup, Docker, dan uptime**
   - Backup: `powershell -File scripts\backup.ps1` (SQLite/PostgreSQL + evidence, auto-hapus backup >30 hari).
   - Deploy backend: `docker compose -f docker-compose.prod.yml up -d --build` (perlu env `POSTGRES_PASSWORD`, `JWT_SECRET_KEY`, `GOOGLE_CLIENT_ID`, `CORS_ORIGINS`, `OWNER_EMAILS`).
   - Uptime: set repository variable `PRODUCTION_HEALTH_URL` ke `https://<api>/readyz`; workflow `uptime.yml` menyemak setiap 15 minit.
   - Lint backend: `ruff check --config backend/ruff.toml backend/app backend/tests`.
