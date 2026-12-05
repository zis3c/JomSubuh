from concurrent.futures import FIRST_COMPLETED, ThreadPoolExecutor, wait

import requests

from .config import settings


def _query_mirror(url: str, query: str, timeout_s: float) -> bool | None:
    try:
        res = requests.post(
            url,
            data={"data": query},
            timeout=timeout_s,
            headers={"User-Agent": "JomSubuh/0.1"},
        )
        res.raise_for_status()
        payload = res.json()
        elements = payload.get("elements") if isinstance(payload, dict) else None
        if isinstance(elements, list):
            return len(elements) > 0
    except (requests.RequestException, ValueError):
        return None
    return None


def _query_nominatim(latitude: float, longitude: float, timeout_s: float) -> bool | None:
    try:
        res = requests.get(
            "https://nominatim.openstreetmap.org/reverse",
            params={
                "lat": latitude,
                "lon": longitude,
                "format": "jsonv2",
                "zoom": 18,
                "extratags": 1,
            },
            timeout=timeout_s,
            headers={"User-Agent": "JomSubuh/0.1 (contact@jomsubuh.zis3c.dev)"},
        )
        res.raise_for_status()
        payload = res.json()
        if not isinstance(payload, dict):
            return None
        category = str(payload.get("category") or "").lower()
        place_type = str(payload.get("type") or "").lower()
        extratags = payload.get("extratags") or {}
        religion = str(extratags.get("religion") or "").lower()
        name = str(payload.get("name") or "").lower()
        if category == "amenity" and place_type == "place_of_worship":
            if religion == "muslim" or any(k in name for k in ("masjid", "surau", "musolla", "mosque")):
                return True
        return None
    except (requests.RequestException, ValueError):
        return None


def verify_mosque_coordinates(latitude: float, longitude: float) -> bool | None:
    """Returns True if a Muslim place of worship exists near the coordinates,
    False if Overpass returned none, None if the registry could not be reached."""
    urls = settings.overpass_url_list
    timeout_s = min(float(settings.overpass_timeout_seconds), 4.0)
    query = (
        "[out:json][timeout:4];"
        f'(node["amenity"="place_of_worship"]["religion"="muslim"]'
        f"(around:{settings.mosque_registry_radius_m},{latitude},{longitude});"
        f'way["amenity"="place_of_worship"]["religion"="muslim"]'
        f"(around:{settings.mosque_registry_radius_m},{latitude},{longitude});"
        f'relation["amenity"="place_of_worship"]["religion"="muslim"]'
        f"(around:{settings.mosque_registry_radius_m},{latitude},{longitude});"
        ");out center 1;"
    )

    with ThreadPoolExecutor(max_workers=len(urls) + 1) as pool:
        pending = {pool.submit(_query_mirror, url, query, timeout_s) for url in urls}
        pending.add(pool.submit(_query_nominatim, latitude, longitude, timeout_s))
        while pending:
            done, pending = wait(pending, return_when=FIRST_COMPLETED)
            for fut in done:
                result = fut.result()
                if result is not None:
                    for rem in pending:
                        rem.cancel()
                    return result

    return None
