import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const shots = resolve(root, 'public', 'shared', 'screens');
mkdirSync(shots, { recursive: true });

const base = 'http://localhost:5173';
const pageOrigin = 'http://localhost:5173';
const user = {
  id: 'demo-user',
  email: 'jemaah@example.com',
  display_name: 'Jemaah Demo',
  occupation: 'Pelajar',
  avatar_url: null,
  is_owner: false,
};

const fixedTime = new Date(2026, 11, 5, 5, 53, 0).getTime();
const fajrSec = Math.floor(new Date(2026, 11, 5, 5, 52, 0).getTime() / 1000);
const syurukSec = Math.floor(new Date(2026, 11, 5, 7, 8, 0).getTime() / 1000);
const summary = {
  current_streak: 3,
  longest_streak: 7,
  total_verified: 12,
  timezone: 'Asia/Kuala_Lumpur',
  last_14_days: [],
};
const mosque = {
  el: { type: 'node', id: 1, lat: 3.1419, lon: 101.6917, tags: { name: 'Masjid Demo' } },
};
const record = {
  id: 'record-demo',
  mosque_id: 'node-1',
  mosque_name: 'Masjid Demo',
  status: 'verified',
  reason_summary: 'Evidence checks passed',
  server_sha256: 'a'.repeat(64),
  server_received_at: new Date(fixedTime).toISOString(),
  verification_version: 'v1.1',
  checks: [],
};

const demoHistory = [2, 3, 4].map((day) => ({
  ...record,
  id: `record-${day}`,
  server_received_at: new Date(2026, 11, day, 6, 0, 0).toISOString(),
}));

function cors() {
  return {
    'access-control-allow-origin': pageOrigin,
    'access-control-allow-credentials': 'true',
  };
}

function json(route, data, status = 200) {
  return route.fulfill({
    status,
    headers: { ...cors(), 'content-type': 'application/json' },
    body: JSON.stringify(data),
  });
}

async function mock(page) {
  await page.route('**/v1/**', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    if (method === 'OPTIONS') {
      return route.fulfill({
        status: 204,
        headers: {
          ...cors(),
          'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
          'access-control-allow-headers': 'content-type,authorization',
        },
      });
    }
    if (url.pathname === '/v1/auth/me' && method === 'GET') return json(route, user);
    if (url.pathname === '/v1/attendance' && method === 'GET') return json(route, demoHistory);
    if (url.pathname === '/v1/attendance/summary') return json(route, summary);
    if (url.pathname === '/v1/mosques' && method === 'POST') return json(route, { id: 'node-1' });
    if (url.pathname === '/v1/capture-sessions' && method === 'POST') {
      return json(route, {
        session_id: 'session-demo',
        nonce: 'nonce-demo',
        expires_at: new Date(Date.now() + 300000).toISOString(),
      });
    }
    if (
      (url.pathname === '/v1/attendance/finalise' ||
        url.pathname === '/v1/attendance/check-in') &&
      method === 'POST'
    ) {
      return json(route, record);
    }
    if (url.pathname === '/v1/client-errors') return route.fulfill({ status: 204, headers: cors() });
    return json(route, { detail: 'not mocked' }, 404);
  });

  await page.route('**/api/mosques*', (route) =>
    route.fulfill({
      status: 200,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ elements: [mosque.el] }),
    })
  );

  await page.route('https://api.waktusolat.app/**', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith('/zones/')) {
      return route.fulfill({
        status: 200,
        headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' },
        body: JSON.stringify({ zone: 'WLY01' }),
      });
    }
    return route.fulfill({
      status: 200,
      headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' },
      body: JSON.stringify({
        zone: 'WLY01',
        prayers: [
          {
            day: 5,
            hijri: '',
            fajr: fajrSec,
            syuruk: syurukSec,
          },
        ],
      }),
    });
  });
}

async function seed(context, view, fixedTime) {
  await context.addInitScript(
    ({ user, view, fixedTime }) => {
      localStorage.setItem('jomsubuh_cached_user', JSON.stringify(user));
      localStorage.setItem('jomsubuh_active_view', view);
      localStorage.setItem('jomsubuh_last_zone', 'WLY01');

      const RealDate = Date;
      class FakeDate extends RealDate {
        constructor(...args) {
          if (args.length === 0) super(fixedTime);
          else super(...args);
        }
        static now() {
          return fixedTime;
        }
      }
      window.Date = FakeDate;

      const buildStream = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 1280;
        canvas.height = 720;
        const ctx = canvas.getContext('2d');
        const sky = ctx.createLinearGradient(0, 0, 0, 720);
        sky.addColorStop(0, '#071b16');
        sky.addColorStop(0.58, '#0e4a3a');
        sky.addColorStop(1, '#1f8a67');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, 1280, 720);

        const glow = ctx.createRadialGradient(640, 590, 30, 640, 590, 560);
        glow.addColorStop(0, 'rgba(52,211,153,0.55)');
        glow.addColorStop(1, 'rgba(52,211,153,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, 1280, 720);

        ctx.shadowColor = 'rgba(240,253,244,0.65)';
        ctx.shadowBlur = 40;
        ctx.fillStyle = '#f0fdf4';
        ctx.beginPath();
        ctx.arc(1040, 150, 46, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        for (let i = 0; i < 40; i += 1) {
          const x = (i * 197) % 1280;
          const y = 40 + ((i * 83) % 260);
          ctx.fillStyle = `rgba(255,255,255,${0.15 + ((i * 7) % 40) / 200})`;
          ctx.fillRect(x, y, 2, 2);
        }

        ctx.fillStyle = '#07251d';
        ctx.beginPath();
        ctx.ellipse(180, 610, 260, 120, 0, Math.PI, 0);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(1120, 620, 320, 140, 0, Math.PI, 0);
        ctx.fill();

        ctx.fillStyle = '#031a14';
        ctx.fillRect(0, 600, 1280, 120);

        ctx.fillStyle = '#04201a';
        ctx.strokeStyle = 'rgba(52,211,153,0.35)';
        ctx.lineWidth = 2;
        ctx.fillRect(420, 380, 440, 220);
        ctx.strokeRect(420, 380, 440, 220);
        const dome = (x, y, r) => {
          ctx.beginPath();
          ctx.arc(x, y, r, Math.PI, 0);
          ctx.fill();
          ctx.stroke();
        };
        dome(640, 360, 90);
        dome(520, 400, 55);
        dome(760, 400, 55);
        ctx.fillRect(370, 300, 40, 300);
        ctx.fillRect(870, 300, 40, 300);
        ctx.strokeRect(370, 300, 40, 300);
        ctx.strokeRect(870, 300, 40, 300);
        dome(390, 300, 22);
        dome(890, 300, 22);

        ctx.fillStyle = '#0a4032';
        ctx.beginPath();
        ctx.arc(640, 500, 45, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(595, 500, 90, 100);

        const litWindow = (x, y, w, h) => {
          ctx.shadowColor = 'rgba(251,191,36,0.8)';
          ctx.shadowBlur = 18;
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(x, y, w, h);
          ctx.shadowBlur = 0;
        };
        litWindow(470, 430, 34, 60);
        litWindow(590, 430, 34, 60);
        litWindow(656, 430, 34, 60);
        litWindow(776, 430, 34, 60);
        litWindow(625, 530, 30, 48);

        const vignette = ctx.createRadialGradient(640, 360, 160, 640, 360, 760);
        vignette.addColorStop(0, 'rgba(0,0,0,0)');
        vignette.addColorStop(1, 'rgba(0,0,0,0.38)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, 1280, 720);

        return canvas.captureStream(30);
      };

      const stream = buildStream();
      navigator.mediaDevices.getUserMedia = async (constraints) => {
        if (constraints && constraints.video) return stream;
        return new MediaStream();
      };
    },
    { user, view, fixedTime }
  );
}

const browser = await chromium.launch({ headless: true });

async function captureContext({ view, viewport, name, steps }) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    geolocation: { latitude: 3.1419, longitude: 101.6917 },
    permissions: ['geolocation'],
  });
  await seed(context, view, fixedTime);
  const page = await context.newPage();
  await mock(page);
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  await steps(page);
  await context.close();
}

await captureContext({
  view: 'landing',
  viewport: { width: 1440, height: 900 },
  name: 'landing',
  steps: async (page) => {
    await page.waitForTimeout(700);
    await page.screenshot({ path: resolve(shots, 'landing.png') });
    await page.locator('#features').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await page.screenshot({ path: resolve(shots, 'features.png') });
  },
});

await captureContext({
  view: 'dashboard',
  viewport: { width: 1440, height: 900 },
  name: 'dashboard',
  steps: async (page) => {
    await page.getByRole('heading', { name: /Rekod & Lencana Subuh/i }).waitFor();
    await page.getByText('Masjid Demo').first().waitFor({ timeout: 15000 });
    await page.getByRole('button', { name: /Rekod Subuh/i }).waitFor();
    await page.waitForTimeout(500);
    await page.screenshot({ path: resolve(shots, 'dashboard.png') });

    const checkIn = page.getByRole('button', { name: /Rekod Subuh/i });
    await checkIn.waitFor();
    await checkIn.click();
    await page.getByRole('dialog').waitFor();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: resolve(shots, 'checkin.png') });

    await page.getByRole('button', { name: /Tangkap Bukti Subuh/i }).click();
    const submit = page.getByRole('button', { name: /Sahkan Bukti/i });
    await submit.waitFor();
    await submit.click();
    await page.getByText('Disahkan').waitFor();
    await page.waitForTimeout(400);
    await page.screenshot({ path: resolve(shots, 'verified.png') });
  },
});

await captureContext({
  view: 'dashboard',
  viewport: { width: 390, height: 844 },
  name: 'mobile',
  steps: async (page) => {
    await page.getByRole('heading', { name: /Rekod & Lencana Subuh/i }).waitFor();
    await page.waitForTimeout(600);
    await page.screenshot({ path: resolve(shots, 'mobile.png') });
  },
});

await browser.close();
console.log('screenshots captured');
