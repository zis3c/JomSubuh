export interface AuthUser {
  id: string;
  email: string;
  display_name: string;
  occupation?: string;
  avatar_url?: string | null;
  is_owner?: boolean;
}

export interface VerificationCheckItem {
  check_name: string;
  result: 'pass' | 'warn' | 'fail';
  reason_code: string | null;
  details: Record<string, unknown>;
}

export interface AttendanceRecordItem {
  id: string;
  mosque_id: string;
  mosque_name: string;
  status: 'verified' | 'pending_review' | 'rejected' | 'retry_required';
  reason_summary: string;
  server_sha256: string;
  server_received_at: string;
  verification_version: string;
  checks: VerificationCheckItem[];
}

const DEFAULT_API_BASE =
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'
    ? 'https://api.jomsubuh.tech'
    : 'http://localhost:8000';

const ENV_API_BASE = import.meta.env.VITE_API_BASE_URL || '';
const API_BASE = (
  ENV_API_BASE &&
  !(
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1' &&
    ENV_API_BASE.includes('localhost')
  )
    ? ENV_API_BASE
    : DEFAULT_API_BASE
).replace(/\/$/, '');
const TOKEN_KEY = 'jomsubuh_session_token';

let memoryToken: string | null = null;
let reportedErrors = 0;

function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${API_BASE}${path}`, { credentials: 'include', ...init });
}

export function getStoredToken(): string | null {
  if (memoryToken) return memoryToken;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  memoryToken = token;
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage quota errors
  }
}

function authHeaders(): Record<string, string> {
  const token = getStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function reportClientError(error: unknown, source = 'app'): void {
  if (reportedErrors >= 5) return;
  reportedErrors += 1;
  try {
    const err = error instanceof Error ? error : new Error(String(error));
    const payload = JSON.stringify({
      message: `[${source}] ${err.message}`.slice(0, 2000),
      stack: (err.stack || '').slice(0, 8000),
      url: `${window.location.origin}${window.location.pathname}`.slice(0, 500),
      app_version: __APP_VERSION__,
    });
    void fetch(`${API_BASE}/v1/client-errors`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Never let error reporting throw.
  }
}

export async function loginWithGoogleCredential(
  credential: string
): Promise<{ access_token: string; user: AuthUser }> {
  const res = await apiFetch('/v1/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Google SSO gagal.' }));
    throw new Error(err.detail || 'Google SSO gagal.');
  }
  const data = (await res.json()) as { access_token: string; user: AuthUser };
  setStoredToken(null);
  memoryToken = data.access_token;
  return data;
}

export async function fetchCurrentUser(): Promise<AuthUser | null> {
  let hadLocalToken = false;
  try {
    hadLocalToken = Boolean(localStorage.getItem(TOKEN_KEY));
  } catch {
    // Ignore storage errors
  }
  try {
    const res = await apiFetch('/v1/auth/me', {
      headers: authHeaders(),
    });
    if (!res.ok) {
      if (res.status === 401) setStoredToken(null);
      return null;
    }
    const user = (await res.json()) as AuthUser;
    if (hadLocalToken) {
      const cookieOnly = await apiFetch('/v1/auth/me');
      if (cookieOnly.ok) setStoredToken(null);
    }
    return user;
  } catch {
    return null;
  }
}

export async function updateCurrentUserProfile(payload: {
  display_name: string;
  occupation: string;
}): Promise<AuthUser> {
  const res = await apiFetch('/v1/auth/me', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Gagal mengemas kini profil.');
  return (await res.json()) as AuthUser;
}

export interface DeviceSessionItem {
  id: string;
  device_label: string;
  is_current: boolean;
  created_at: string;
  last_seen_at: string;
  expires_at: string;
}

export async function fetchDeviceSessions(): Promise<DeviceSessionItem[]> {
  try {
    const res = await apiFetch('/v1/auth/sessions', {
      headers: authHeaders(),
    });
    if (!res.ok) return [];
    return (await res.json()) as DeviceSessionItem[];
  } catch {
    return [];
  }
}

export async function revokeDeviceSession(sessionId: string): Promise<boolean> {
  const res = await apiFetch(`/v1/auth/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  return res.ok;
}

export async function revokeOtherDeviceSessions(): Promise<boolean> {
  const res = await apiFetch('/v1/auth/sessions', {
    method: 'DELETE',
    headers: authHeaders(),
  });
  return res.ok;
}

export async function logoutSession(): Promise<void> {
  try {
    await apiFetch('/v1/auth/logout', {
      method: 'POST',
      headers: authHeaders(),
    });
  } catch {
    // Ignore network errors on logout
  } finally {
    setStoredToken(null);
  }
}

export async function saveMosqueAndCreateSession(mosque: {
  name: string;
  mosque_type: 'masjid' | 'surau';
  latitude: number;
  longitude: number;
}): Promise<{ mosque_id: string; session_id: string; nonce: string }> {
  const mosqueRes = await apiFetch('/v1/mosques', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({
      ...mosque,
      geofence_radius_m: 150,
      location_source: 'place_search',
    }),
  });
  if (!mosqueRes.ok) throw new Error('Gagal menyimpan lokasi masjid.');
  const savedMosque = (await mosqueRes.json()) as { id: string };

  const capRes = await apiFetch('/v1/capture-sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ mosque_id: savedMosque.id }),
  });
  if (!capRes.ok) throw new Error('Gagal memulakan sesi tangkapan.');
  const cap = (await capRes.json()) as { session_id: string; nonce: string };

  return { mosque_id: savedMosque.id, session_id: cap.session_id, nonce: cap.nonce };
}

export async function submitSubuhEvidence(params: {
  session_id: string;
  nonce: string;
  imageBlob: Blob;
  clientSha256?: string;
  latitude?: number;
  longitude?: number;
  locationAccuracyM?: number;
  subuhTs?: number;
  syurukTs?: number;
}): Promise<AttendanceRecordItem> {
  const form = new FormData();
  form.append('session_id', params.session_id);
  form.append('nonce', params.nonce);
  form.append('image', params.imageBlob, 'subuh-evidence.jpg');
  if (params.clientSha256) form.append('client_sha256', params.clientSha256);
  if (params.latitude !== undefined) form.append('latitude', String(params.latitude));
  if (params.longitude !== undefined) form.append('longitude', String(params.longitude));
  if (params.locationAccuracyM !== undefined) {
    form.append('location_accuracy_m', String(params.locationAccuracyM));
  }
  if (params.subuhTs !== undefined) form.append('subuh_ts', String(params.subuhTs));
  if (params.syurukTs !== undefined) form.append('syuruk_ts', String(params.syurukTs));

  const res = await apiFetch('/v1/attendance/check-in', {
    method: 'POST',
    headers: authHeaders(),
    body: form,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Pengesahan gagal.' }));
    throw new Error(err.detail || 'Pengesahan gagal.');
  }
  return (await res.json()) as AttendanceRecordItem;
}

export interface SubuhDayCell {
  date: string;
  day_label: string;
  status: 'verified' | 'pending_review' | 'rejected' | 'none';
}

export interface SubuhSummary {
  current_streak: number;
  longest_streak: number;
  total_verified: number;
  timezone: string;
  last_14_days: SubuhDayCell[];
}

export async function fetchAttendanceHistory(): Promise<AttendanceRecordItem[]> {
  try {
    const res = await apiFetch('/v1/attendance', {
      headers: authHeaders(),
    });
    if (!res.ok) return [];
    return (await res.json()) as AttendanceRecordItem[];
  } catch {
    return [];
  }
}

export async function fetchAttendanceSummary(): Promise<SubuhSummary | null> {
  try {
    const res = await apiFetch('/v1/attendance/summary', {
      headers: authHeaders(),
    });
    if (!res.ok) return null;
    return (await res.json()) as SubuhSummary;
  } catch {
    return null;
  }
}

export async function fetchEvidenceImageBlobUrl(recordId: string): Promise<string | null> {
  try {
    const res = await apiFetch(`/v1/attendance/${encodeURIComponent(recordId)}/image`, {
      headers: authHeaders(),
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  latitude?: number;
  longitude?: number;
}

export async function fetchPushPublicKey(): Promise<string> {
  const res = await apiFetch('/v1/push/key', { headers: authHeaders() });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Push reminders unavailable.' }));
    throw new Error(err.detail || 'Push reminders unavailable.');
  }
  const data = (await res.json()) as { public_key: string };
  return data.public_key;
}

export async function registerPushSubscription(payload: PushSubscriptionPayload): Promise<void> {
  const res = await apiFetch('/v1/push/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Gagal mendaftar peringatan Subuh.');
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  await apiFetch('/v1/push/subscribe', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ endpoint }),
  });
}

export async function exportAccountData(): Promise<Record<string, unknown>> {
  const res = await apiFetch('/v1/account/export', {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Gagal mengeksport data.');
  return (await res.json()) as Record<string, unknown>;
}

export async function deleteAccount(): Promise<void> {
  const res = await apiFetch('/v1/account', {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Gagal memadam akaun.');
  setStoredToken(null);
}

export interface OwnerUserItem {
  id: string;
  email: string;
  display_name: string;
  occupation: string;
  created_at: string;
  total_records: number;
  verified_records: number;
}

export interface OwnerRecentRecord {
  id: string;
  user_email: string;
  mosque_name: string;
  status: string;
  reason_summary?: string;
  checks?: { check_name: string; result: string; reason_code: string | null }[];
  created_at: string;
}

export interface OwnerSupportRequest {
  id: string;
  user_id: string;
  user_email: string;
  user_name: string;
  category: 'issue' | 'attendance' | 'question' | 'suggestion';
  subject: string;
  message: string;
  status: 'open' | 'resolved';
  created_at: string;
  resolved_at: string | null;
}

export interface SupportRequestItem {
  id: string;
  category: 'issue' | 'attendance' | 'question' | 'suggestion';
  subject: string;
  message: string;
  status: 'open' | 'resolved';
  created_at: string;
  resolved_at: string | null;
}

export interface OwnerOverview {
  total_users: number;
  total_records: number;
  verified_records: number;
  pending_records: number;
  rejected_records: number;
  storage_backend: string;
  enforce_subuh_window: boolean;
  users: OwnerUserItem[];
  recent_records: OwnerRecentRecord[];
  support_requests?: OwnerSupportRequest[];
}

export async function fetchOwnerOverview(): Promise<OwnerOverview> {
  const res = await apiFetch('/v1/owner/overview', {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Akses pemilik diperlukan.');
  return (await res.json()) as OwnerOverview;
}

export async function createPwaHandoffCode(): Promise<{
  code: string;
  expires_at: string;
}> {
  const res = await apiFetch('/v1/auth/handoff', {
    method: 'POST',
    headers: authHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Gagal menjana kod PWA.' }));
    throw new Error(err.detail || 'Gagal menjana kod PWA.');
  }
  return (await res.json()) as { code: string; expires_at: string };
}

export async function redeemPwaHandoffCode(code: string): Promise<AuthUser> {
  const res = await apiFetch('/v1/auth/handoff/redeem', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Kod PWA tidak sah.' }));
    throw new Error(err.detail || 'Kod PWA tidak sah.');
  }
  const data = (await res.json()) as { access_token: string; user: AuthUser };
  setStoredToken(null);
  memoryToken = data.access_token;
  return data.user;
}

export async function reviewOwnerRecord(
  recordId: string,
  action: 'approve' | 'reject'
): Promise<void> {
  const res = await apiFetch(
    `/v1/owner/attendance/${encodeURIComponent(recordId)}/review`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ action }),
    }
  );
  if (!res.ok) throw new Error('Gagal menyemak rekod.');
}

export async function fetchMySupportRequests(): Promise<SupportRequestItem[]> {
  const res = await apiFetch('/v1/support', { headers: authHeaders() });
  if (!res.ok) return [];
  return (await res.json()) as SupportRequestItem[];
}

export async function submitSupportRequest(payload: {
  category: 'issue' | 'attendance' | 'question' | 'suggestion';
  subject: string;
  message: string;
}): Promise<SupportRequestItem> {
  const res = await apiFetch('/v1/support', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Gagal menghantar mesej.' }));
    throw new Error(err.detail || 'Gagal menghantar mesej.');
  }
  return (await res.json()) as SupportRequestItem;
}

export async function resolveOwnerSupportRequest(requestId: string): Promise<'open' | 'resolved'> {
  const res = await apiFetch(`/v1/owner/support/${encodeURIComponent(requestId)}/resolve`, {
    method: 'POST',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error('Gagal mengemas kini status.');
  const data = (await res.json()) as { status: 'open' | 'resolved' };
  return data.status;
}
