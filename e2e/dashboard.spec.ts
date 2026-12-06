import { readFile } from 'node:fs/promises';
import { expect, test, type Page, type Route } from '@playwright/test';

const pageOrigin = 'http://localhost:5173';

const user = {
  id: 'user-1',
  email: 'jemaah@example.com',
  display_name: 'Jemaah Test',
  occupation: 'Pelajar',
  avatar_url: null,
  is_owner: false,
};

const summary = {
  current_streak: 3,
  longest_streak: 5,
  total_verified: 12,
  timezone: 'Asia/Kuala_Lumpur',
  last_14_days: [],
};

const verifiedRecord = {
  id: 'record-1',
  mosque_id: 'node-1',
  mosque_name: 'Masjid Test',
  status: 'verified',
  reason_summary: 'Evidence checks passed',
  server_sha256: 'a'.repeat(64),
  server_received_at: new Date().toISOString(),
  verification_version: 'v1.0',
  checks: [],
};

function corsHeaders(): Record<string, string> {
  return {
    'access-control-allow-origin': pageOrigin,
    'access-control-allow-credentials': 'true',
  };
}

function json(route: Route, data: unknown, status = 200) {
  return route.fulfill({
    status,
    headers: { ...corsHeaders(), 'content-type': 'application/json' },
    body: JSON.stringify(data),
  });
}

async function mockBackend(page: Page, options: { outsideWindow?: boolean } = {}) {
  await page.route('**/v1/**', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();

    if (method === 'OPTIONS') {
      return route.fulfill({
        status: 204,
        headers: {
          ...corsHeaders(),
          'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
          'access-control-allow-headers': 'content-type,authorization',
        },
      });
    }
    if (url.pathname === '/v1/auth/me' && method === 'GET') return json(route, user);
    if (url.pathname === '/v1/auth/sessions' && method === 'GET') return json(route, []);
    if (url.pathname === '/v1/auth/handoff' && method === 'POST') {
      return json(route, {
        code: '24681357',
        expires_at: new Date(Date.now() + 300000).toISOString(),
      });
    }
    if (url.pathname === '/v1/attendance' && method === 'GET') return json(route, []);
    if (url.pathname === '/v1/attendance/summary') return json(route, summary);
    if (url.pathname === '/v1/mosques' && method === 'POST') return json(route, { id: 'node-1' });
    if (url.pathname === '/v1/capture-sessions' && method === 'POST') {
      return json(route, {
        session_id: 'session-1',
        nonce: 'nonce-1',
        expires_at: new Date(Date.now() + 300000).toISOString(),
      });
    }
    if (url.pathname === '/v1/attendance/check-in' && method === 'POST') {
      return json(route, verifiedRecord);
    }
    return json(route, { detail: `Not mocked: ${method} ${url.pathname}` }, 404);
  });

  await page.route('**/api/mosques*', (route) =>
    route.fulfill({
      status: 200,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        elements: [
          {
            type: 'node',
            id: 1,
            lat: 3.1419,
            lon: 101.6917,
            tags: { name: 'Masjid Test' },
          },
        ],
      }),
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
    const nowSec = Math.floor(Date.now() / 1000);
    return route.fulfill({
      status: 200,
      headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' },
      body: JSON.stringify({
        zone: 'WLY01',
        prayers: [
          {
            day: new Date().getDate(),
            hijri: '',
            fajr: options.outsideWindow ? nowSec - 7200 : nowSec - 60,
            syuruk: options.outsideWindow ? nowSec - 3600 : nowSec + 3600,
          },
        ],
      }),
    });
  });
}

test('settings generates a PWA handoff code', async ({ page }) => {
  await mockBackend(page);
  await page.addInitScript(
    (cachedUser) => {
      localStorage.setItem('jomsubuh_cached_user', JSON.stringify(cachedUser));
      localStorage.setItem('jomsubuh_active_view', 'dashboard');
      localStorage.setItem('jomsubuh_last_zone', 'WLY01');
    },
    user
  );

  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Rekod & Lencana Subuh/i })).toBeVisible();

  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Data' }).click();
  await page.getByRole('button', { name: /Jana Kod|Generate/i }).click();
  await expect(page.getByText('24681357')).toBeVisible();
});

test('check-in stays disabled outside the Subuh window', async ({ page }) => {
  await mockBackend(page, { outsideWindow: true });
  await page.addInitScript(
    (cachedUser) => {
      localStorage.setItem('jomsubuh_cached_user', JSON.stringify(cachedUser));
      localStorage.setItem('jomsubuh_active_view', 'dashboard');
      localStorage.setItem('jomsubuh_last_zone', 'WLY01');
      localStorage.setItem(
        'jomsubuh_last_mosque',
        JSON.stringify({
          id: 'node-1',
          name: 'Masjid Test',
          type: 'masjid',
          latitude: 3.1419,
          longitude: 101.6917,
          distanceMeters: 40,
          googleMapsUrl: 'https://maps.google.com/?q=3.1419,101.6917',
        })
      );
    },
    user
  );

  await page.goto('/');
  const outsideButton = page.getByRole('button', {
    name: /Di Luar Waktu Subuh|Outside Subuh Window/i,
  });
  await expect(outsideButton).toBeVisible();
  await expect(outsideButton).toBeDisabled();
});

test('dashboard check-in flow captures and verifies a Subuh record', async ({ page }) => {
  await mockBackend(page);
  await page.addInitScript(
    (cachedUser) => {
      localStorage.setItem('jomsubuh_cached_user', JSON.stringify(cachedUser));
      localStorage.setItem('jomsubuh_active_view', 'dashboard');
      localStorage.setItem('jomsubuh_last_zone', 'WLY01');
      localStorage.setItem(
        'jomsubuh_last_mosque',
        JSON.stringify({
          id: 'node-1',
          name: 'Masjid Test',
          type: 'masjid',
          latitude: 3.1419,
          longitude: 101.6917,
          distanceMeters: 40,
          googleMapsUrl: 'https://maps.google.com/?q=3.1419,101.6917',
        })
      );
    },
    user
  );

  await page.goto('/');

  await expect(page.getByRole('heading', { name: /Rekod & Lencana Subuh/i })).toBeVisible();
  await expect(page.getByText('Masjid Test').first()).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download monthly summary' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^jomsubuh-\d{4}-\d{2}\.png$/);
  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  const png = await readFile(downloadPath as string);
  expect(png.readUInt32BE(16)).toBe(2700);
  expect(png.readUInt32BE(20)).toBe(1680);

  const checkIn = page.getByRole('button', { name: /Rekod Subuh/i });
  await expect(checkIn).toBeEnabled();
  await checkIn.click();

  await expect(page.getByRole('heading', { name: 'Masjid Test' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Tangkap Bukti Subuh/i })).toBeVisible();
  await page.getByRole('button', { name: /Tangkap Bukti Subuh/i }).click();

  const submit = page.getByRole('button', { name: /Sahkan Bukti/i });
  await expect(submit).toBeVisible();
  await submit.click();

  await expect(page.getByText('Disahkan')).toBeVisible();
});
