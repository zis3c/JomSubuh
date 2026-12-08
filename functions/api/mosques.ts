const OVERPASS_MIRRORS = [
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

const BASE_HEADERS = {
  'content-type': 'application/json',
  'x-content-type-options': 'nosniff',
};

const OUTBOUND_HEADERS = {
  'user-agent': 'JomSubuh/1.0 (+https://jomsubuh.tech)',
  accept: 'application/json',
};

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
        { headers: OUTBOUND_HEADERS, signal: AbortSignal.timeout(5500) }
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
  const radius = Math.min(5000, Math.max(500, Number(url.searchParams.get('radius') || 2500)));

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return new Response(JSON.stringify({ error: 'Invalid lat/lng' }), {
      status: 400,
      headers: { ...BASE_HEADERS, 'cache-control': 'no-store' },
    });
  }

  const query = `[out:json][timeout:7];(node["amenity"="place_of_worship"]["religion"="muslim"](around:${radius},${lat},${lng});way["amenity"="place_of_worship"]["religion"="muslim"](around:${radius},${lat},${lng});relation["amenity"="place_of_worship"]["religion"="muslim"](around:${radius},${lat},${lng}););out center 40;`;
  const body = `data=${encodeURIComponent(query)}`;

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
          signal: AbortSignal.timeout(7500),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { elements?: OverpassElement[] };
        if (!Array.isArray(json?.elements)) throw new Error('Invalid Overpass payload');
        return json;
      })
    );

    if (data.elements && data.elements.length > 0) {
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: {
          ...BASE_HEADERS,
          'cache-control': 'public, max-age=120, s-maxage=300, stale-while-revalidate=60',
        },
      });
    }
  } catch {
    // Fall through to Photon fallback
  }

  try {
    const fallbackElements = await queryPhotonFallback(lat, lng, radius);
    return new Response(JSON.stringify({ elements: fallbackElements }), {
      status: 200,
      headers: {
        ...BASE_HEADERS,
        'cache-control': fallbackElements.length > 0 ? 'public, max-age=60, s-maxage=120' : 'no-store',
      },
    });
  } catch {
    return new Response(JSON.stringify({ elements: [] }), {
      status: 200,
      headers: { ...BASE_HEADERS, 'cache-control': 'no-store' },
    });
  }
};
