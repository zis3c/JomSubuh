# JomSubuh Architecture

## Overview
JomSubuh is a **Subuh-only** Progressive Web App (PWA) paired with a single **Python FastAPI** backend, **SQLAlchemy** database (SQLite for local dev, PostgreSQL for production), and **Cloudflare R2** private object storage. No Rust or native Android APK is used.

## Components
1. **PWA Frontend (`src/`):**
   - Built with React 19, TypeScript, Vite, Tailwind CSS v4, and `vite-plugin-pwa`.
   - **Prayer Times (`src/services/jakimApi.ts`):** Fetches official Malaysian Subuh & Syuruk times from `api.waktusolat.app` (JAKIM e-Solat) and auto-detects the JAKIM zone from GPS coordinates.
   - **Nearby Surau & Masjid (`src/services/mosqueFinder.ts`):** Uses Browser Geolocation + OpenStreetMap Overpass API (zero cost, no API key) to find nearby surau/masjid sorted by Haversine distance, with Google Maps directions links.
   - **In-App Capture (`src/features/checkin/SubuhCheckInModal.tsx`):** Captures a live photo via `getUserMedia({ video: { facingMode: 'environment' } })` (no gallery picker), computes client-side SHA-256, and submits to FastAPI.
   - **Google SSO (`src/features/auth/GoogleSignInButton.tsx`):** Authenticates exclusively via Google Identity Services OIDC ID tokens.

2. **FastAPI Backend (`backend/app/`):**
   - `auth.py`: Verifies Google OIDC ID tokens (`google-auth`) and issues HS256 session JWTs.
   - `main.py`: Exposes `/v1/auth/*`, `/v1/mosques`, `/v1/capture-sessions`, `/v1/attendance/*`, and `/v1/account/*` (export & deletion).
   - `verification.py`: Validates uploaded image bytes with Pillow, computes server-side SHA-256 and 64-bit perceptual aHash, evaluates geofence distance with GPS accuracy tolerance, and checks the Subuh–Syuruk window.
   - `streak.py`: Computes `current_streak`, `longest_streak`, and 14-day history in `Asia/Kuala_Lumpur` (`UTC+8`).
   - `storage.py`: Stores original evidence images in a private Cloudflare R2 bucket via `boto3` (or `backend/local_evidence/` in local dev) using opaque random keys.
   - `rate_limit.py`: Sliding-window rate limiter on auth, challenge, and upload endpoints.
