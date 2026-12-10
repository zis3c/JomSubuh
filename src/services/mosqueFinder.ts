export interface NearbyMosque {
  id: string;
  name: string;
  type: 'masjid' | 'surau';
  latitude: number;
  longitude: number;
  distanceMeters: number;
  address?: string;
  googleMapsUrl: string;
}

export interface UserCoordinates {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
}

/**
 * Haversine distance between two WGS84 coordinates in meters.
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

const LAST_MOSQUE_KEY = 'jomsubuh_last_mosque';

export function loadCachedMosque(): NearbyMosque | null {
  try {
    const raw = localStorage.getItem(LAST_MOSQUE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NearbyMosque;
    if (parsed && typeof parsed.name === 'string' && typeof parsed.latitude === 'number') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCachedMosque(mosque: NearbyMosque | null): void {
  try {
    if (mosque) {
      localStorage.setItem(LAST_MOSQUE_KEY, JSON.stringify(mosque));
    } else {
      localStorage.removeItem(LAST_MOSQUE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function requestPosition(options: PositionOptions): Promise<UserCoordinates> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracyMeters: Math.round(pos.coords.accuracy),
        });
      },
      (err) => reject(err),
      options
    );
  });
}

export async function getCurrentLocation(forceFresh = false): Promise<UserCoordinates> {
  if (!('geolocation' in navigator)) {
    throw new Error('Pelayar anda tidak menyokong lokasi GPS.');
  }

  try {
    return await requestPosition({
      enableHighAccuracy: true,
      timeout: 7500,
      maximumAge: forceFresh ? 0 : 60000,
    });
  } catch (err) {
    const geoErr = err as GeolocationPositionError | undefined;
    if (geoErr?.code === 1) {
      throw new Error('Akses lokasi tidak dibenarkan. Sila benarkan lokasi pada pelayar.');
    }
    // Cold-start high-accuracy GPS often times out indoors or on first mount;
    // fall back once to network/Wi-Fi positioning so initial detection succeeds.
    try {
      return await requestPosition({
        enableHighAccuracy: false,
        timeout: 9000,
        maximumAge: 300000,
      });
    } catch (fallbackErr) {
      const fb = fallbackErr as GeolocationPositionError | undefined;
      if (fb?.code === 1) {
        throw new Error('Akses lokasi tidak dibenarkan. Sila benarkan lokasi pada pelayar.');
      }
      if (fb?.code === 3) {
        throw new Error('Masa mengesan lokasi tamat. Cuba lagi.');
      }
      throw new Error('Lokasi tidak dapat dikesan buat masa ini.');
    }
  }
}

interface OverpassElement {
  id: number;
  type: string;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const OVERPASS_MIRRORS = [
  // Asia extract: fast and free; global mirrors below are backups.
  'https://ovp.dresel.systems/api-as/interpreter',
  'https://maps.vk.com/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

async function queryOverpassMirror(
  endpoint: string,
  body: string,
  timeoutMs = 9000
): Promise<{ elements?: OverpassElement[] }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body,
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as { elements?: OverpassElement[] };
    if (!Array.isArray(json.elements)) throw new Error('Invalid Overpass payload');
    return json;
  } finally {
    clearTimeout(timer);
  }
}

const mosqueResultCache = new Map<string, { at: number; data: NearbyMosque[] }>();
const inFlightMosqueQueries = new Map<string, Promise<NearbyMosque[]>>();
const MOSQUE_CACHE_TTL_MS = 60_000;

/**
 * Queries OpenStreetMap Overpass mirrors in parallel (fastest healthy mirror wins).
 */
export async function findNearbyMosques(
  lat: number,
  lng: number,
  radiusMeters = 2500
): Promise<NearbyMosque[]> {
  const rLat = (Math.round(lat * 1000) / 1000).toFixed(3);
  const rLng = (Math.round(lng * 1000) / 1000).toFixed(3);
  const cacheKey = `${rLat},${rLng},${radiusMeters}`;

  const cached = mosqueResultCache.get(cacheKey);
  if (cached && Date.now() - cached.at < MOSQUE_CACHE_TTL_MS) {
    return cached.data;
  }

  const pending = inFlightMosqueQueries.get(cacheKey);
  if (pending) return pending;

  const task = fetchNearbyMosquesUncached(Number(rLat), Number(rLng), lat, lng, radiusMeters).then(
    (sorted) => {
      if (sorted.length > 0) {
        mosqueResultCache.set(cacheKey, { at: Date.now(), data: sorted });
      }
      return sorted;
    }
  );
  inFlightMosqueQueries.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inFlightMosqueQueries.delete(cacheKey);
  }
}

function fallbackToCachedMosque(): NearbyMosque[] {
  const cached = loadCachedMosque();
  if (cached) return [cached];
  throw new Error('Peta berdekatan sedang sibuk. Sila cuba sebentar lagi.');
}

async function fetchNearbyMosquesUncached(
  qLat: number,
  qLng: number,
  lat: number,
  lng: number,
  radiusMeters: number
): Promise<NearbyMosque[]> {
  let data: { elements?: OverpassElement[] } | null = null;
  let proxyRateLimited = false;

  // Try Cloudflare Pages Function edge proxy first (zero CORS, fastest on production)
  try {
    const proxyController = new AbortController();
    const proxyTimer = setTimeout(() => proxyController.abort(), 15000);
    const proxyRes = await fetch(
      `/api/mosques?lat=${encodeURIComponent(qLat)}&lng=${encodeURIComponent(qLng)}&radius=${radiusMeters}`,
      { signal: proxyController.signal }
    ).finally(() => clearTimeout(proxyTimer));
    proxyRateLimited = proxyRes.status === 429;
    if (proxyRes.ok) {
      const contentType = proxyRes.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const parsed = (await proxyRes.json()) as { elements?: OverpassElement[] };
        if (Array.isArray(parsed.elements)) data = parsed;
      }
    }
  } catch {
    // Fall back to direct Overpass mirrors (e.g., during local Vite dev)
  }

  if (!data && proxyRateLimited) {
    return fallbackToCachedMosque();
  }

  if (!data) {
    const query = `[out:json][timeout:9];(node["amenity"="place_of_worship"]["religion"="muslim"](around:${radiusMeters},${lat},${lng});way["amenity"="place_of_worship"]["religion"="muslim"](around:${radiusMeters},${lat},${lng});relation["amenity"="place_of_worship"]["religion"="muslim"](around:${radiusMeters},${lat},${lng}););out center 40;`;
    const body = `data=${encodeURIComponent(query)}`;

    try {
      data = await Promise.any(
        OVERPASS_MIRRORS.map((url) => queryOverpassMirror(url, body, 9000))
      );
    } catch {
      return fallbackToCachedMosque();
    }
  }

  const elements = data?.elements ?? [];
  const candidates: NearbyMosque[] = [];

  for (const el of elements) {
    const elLat = el.lat ?? el.center?.lat;
    const elLon = el.lon ?? el.center?.lon;
    if (elLat === undefined || elLon === undefined) continue;

    const rawName = el.tags?.name || el.tags?.['name:ms'] || el.tags?.['name:en'] || 'Surau / Masjid Berdekatan';
    const normalized = rawName.trim().toLowerCase();

    const isSurau =
      normalized.includes('surau') ||
      normalized.includes('musolla') ||
      el.tags?.building === 'chapel';

    const distanceMeters = calculateDistanceMeters(lat, lng, elLat, elLon);
    const street = el.tags?.['addr:street'] || el.tags?.['addr:city'] || '';

    candidates.push({
      id: `${el.type}-${el.id}`,
      name: rawName,
      type: isSurau ? 'surau' : 'masjid',
      latitude: elLat,
      longitude: elLon,
      distanceMeters,
      address: street || undefined,
      googleMapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${elLat},${elLon}`,
    });
  }

  // Sort by nearest distance first so name deduplication always keeps the closest match
  candidates.sort((a, b) => a.distanceMeters - b.distanceMeters);
  const seenNames = new Set<string>();
  const sorted: NearbyMosque[] = [];
  for (const mosque of candidates) {
    const key = mosque.name.trim().toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    sorted.push(mosque);
    if (sorted.length >= 6) break;
  }
  if (sorted.length > 0) {
    try {
      localStorage.setItem('jomsubuh_last_mosque', JSON.stringify(sorted[0]));
    } catch {
      // Ignore
    }
  }
  return sorted;
}
