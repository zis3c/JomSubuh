const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

const BASE_HEADERS = {
  'content-type': 'application/json',
  'x-content-type-options': 'nosniff',
};

export const onRequestGet: PagesFunction = async ({ request }) => {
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

  const query = `[out:json][timeout:6];(node["amenity"="place_of_worship"]["religion"="muslim"](around:${radius},${lat},${lng});way["amenity"="place_of_worship"]["religion"="muslim"](around:${radius},${lat},${lng}););out center 12;`;
  const body = `data=${encodeURIComponent(query)}`;

  try {
    const data = await Promise.any(
      OVERPASS_MIRRORS.map(async (mirror) => {
        const res = await fetch(mirror, {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body,
          signal: AbortSignal.timeout(6500),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
    );

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        ...BASE_HEADERS,
        'cache-control': 'public, max-age=120, s-maxage=300, stale-while-revalidate=60',
      },
    });
  } catch {
    return new Response(JSON.stringify({ elements: [] }), {
      status: 200,
      headers: { ...BASE_HEADERS, 'cache-control': 'no-store' },
    });
  }
};
