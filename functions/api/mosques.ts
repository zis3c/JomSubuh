const OVERPASS_MIRRORS = [
  // Asia extract: fast and free; global mirrors below are backups.
  'https://ovp.dresel.systems/api-as/interpreter',
  'https://maps.vk.com/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

const BASE_HEADERS = {
  'content-type': 'application/json',
  'x-content-type-options': 'nosniff',
};

const OUTBOUND_HEADERS = {
  'user-agent': 'JomSubuh/1.0 (+https://jomsubuh.tech)',
  accept: 'application/json',
};

const RESULT_CACHE = 'jomsubuh-mosques';
const RATE_LIMIT_CACHE = 'jomsubuh-rate-limit';
const RATE_LIMIT_PER_MINUTE = 60;
const OVERPASS_TIMEOUT_MS = 9000;

function resultCacheKey(lat: number, lng: number, radius: number): Request {
  const rLat = lat.toFixed(2);
  const rLng = lng.toFixed(2);
  const rRadius = Math.ceil(radius / 500) * 500;
  return new Request(`https://jomsubuh.internal/mosques/${rLat}/${rLng}/${rRadius}`);
}

async function isRateLimited(request: Request): Promise<boolean> {
  const ip =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (!ip) return false;
  try {
    const cache = await caches.open(RATE_LIMIT_CACHE);
    const minute = Math.floor(Date.now() / 60000);
    const key = new Request(
      `https://jomsubuh.internal/rate-limit/${encodeURIComponent(ip)}/${minute}`
    );
    const hit = await cache.match(key);
    const count = hit ? Number(await hit.text()) || 0 : 0;
    if (count >= RATE_LIMIT_PER_MINUTE) return true;
    await cache.put(
      key,
      new Response(String(count + 1), { headers: { 'cache-control': 'max-age=120' } })
    );
  } catch {
    return false;
  }
  return false;
}

async function cacheResult(
  cache: Cache,
  key: Request,
  body: string,
  maxAgeSeconds: number
): Promise<Response> {
  const response = new Response(body, {
    status: 200,
    headers: {
      ...BASE_HEADERS,
      'cache-control': `public, max-age=${maxAgeSeconds}, s-maxage=${maxAgeSeconds}`,
    },
  });
  try {
    await cache.put(key, response.clone());
  } catch {
    // Cache API unavailable: serve the response anyway.
  }
  return response;
}

interface OverpassElement {
  id: number;
  type: string;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
}

async function queryPhotonFallback(
  lat: number,
  lng: number,
  radiusMeters: number
): Promise<OverpassElement[]> {
  const latDelta = radiusMeters / 111320;
  const lngDelta = radiusMeters / (111320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const bbox = `${(lng - lngDelta).toFixed(5)},${(lat - latDelta).toFixed(5)},${(lng + lngDelta).toFixed(5)},${(lat + latDelta).toFixed(5)}`;
  const queries = ['masjid', 'surau'];
  const results = await Promise.allSettled(
    queries.map(async (q) => {
      const res = await fetch(
        `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&bbox=${encodeURIComponent(bbox)}&limit=20`,
        { headers: OUTBOUND_HEADERS, signal: AbortSignal.timeout(2500) }
      );
      if (!res.ok) throw new Error(`Photon HTTP ${res.status}`);
      return (await res.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: { osm_id?: number; name?: string; street?: string; city?: string };
        }>;
      };
    })
  );

  if (results.every((r) => r.status === 'rejected')) {
    throw new Error('Photon unavailable');
  }

  const elements: OverpassElement[] = [];
  const seen = new Set<string>();
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    for (const f of r.value.features ?? []) {
      const coords = f.geometry?.coordinates;
      const name = f.properties?.name;
      if (!coords || coords.length < 2 || !name) continue;
      const key = name.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      elements.push({
        type: 'node',
        id: Number(f.properties?.osm_id || elements.length + 1),
        lon: coords[0],
        lat: coords[1],
        tags: {
          name,
          ...(f.properties?.street ? { 'addr:street': f.properties.street } : {}),
          ...(f.properties?.city ? { 'addr:city': f.properties.city } : {}),
        },
      });
    }
  }
  return elements;
}

export const onRequestGet = async ({ request }: { request: Request }): Promise<Response> => {
  const url = new URL(request.url);
  const lat = Number(url.searchParams.get('lat'));
  const lng = Number(url.searchParams.get('lng'));
  const rawRadius = Number(url.searchParams.get('radius') || 2500);
  const radius = Number.isFinite(rawRadius)
    ? Math.min(5000, Math.max(500, rawRadius))
    : 2500;

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return new Response(JSON.stringify({ error: 'Invalid lat/lng' }), {
      status: 400,
      headers: { ...BASE_HEADERS, 'cache-control': 'no-store' },
    });
  }

  const cache = await caches.open(RESULT_CACHE);
  const key = resultCacheKey(lat, lng, radius);
  const cached = await cache.match(key);
  if (cached) return cached;

  if (await isRateLimited(request)) {
    return new Response(JSON.stringify({ error: 'Too many requests' }), {
      status: 429,
      headers: { ...BASE_HEADERS, 'cache-control': 'no-store', 'retry-after': '60' },
    });
  }

  const query = `[out:json][timeout:9];(node["amenity"="place_of_worship"]["religion"="muslim"](around:${radius},${lat},${lng});way["amenity"="place_of_worship"]["religion"="muslim"](around:${radius},${lat},${lng});relation["amenity"="place_of_worship"]["religion"="muslim"](around:${radius},${lat},${lng}););out center 40;`;
  const body = `data=${encodeURIComponent(query)}`;

  let overpassAnswered = false;
  try {
    const data = await Promise.any(
      OVERPASS_MIRRORS.map(async (mirror) => {
        const res = await fetch(mirror, {
          method: 'POST',
          headers: {
            ...OUTBOUND_HEADERS,
            'content-type': 'application/x-www-form-urlencoded;charset=UTF-8',
          },
          body,
          signal: AbortSignal.timeout(OVERPASS_TIMEOUT_MS),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { elements?: OverpassElement[] };
        if (!Array.isArray(json?.elements)) throw new Error('Invalid Overpass payload');
        return json;
      })
    );
    overpassAnswered = true;
    if (data.elements && data.elements.length > 0) {
      return cacheResult(cache, key, JSON.stringify(data), 300);
    }
  } catch {
    // All Overpass mirrors failed; fall through to Photon fallback
  }

  try {
    const fallbackElements = await queryPhotonFallback(lat, lng, radius);
    if (fallbackElements.length === 0 && !overpassAnswered) {
      throw new Error('No source answered');
    }
    return cacheResult(cache, key, JSON.stringify({ elements: fallbackElements }), 120);
  } catch (err) {
    console.error(
      JSON.stringify({
        message: 'mosques_upstream_unavailable',
        overpassAnswered,
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return new Response(JSON.stringify({ error: 'Upstream unavailable' }), {
      status: 502,
      headers: { ...BASE_HEADERS, 'cache-control': 'no-store' },
    });
  }
};
