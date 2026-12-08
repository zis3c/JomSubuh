import time
from datetime import datetime, timedelta, timezone

import requests

from .config import settings

MYT = timezone(timedelta(hours=8))
ZONE_TTL_SECONDS = 24 * 60 * 60
WINDOW_TTL_SECONDS = 6 * 60 * 60
MAX_ZONE_CACHE_ENTRIES = 512

_zone_cache: dict[tuple[float, float], tuple[str, float]] = {}
_window_cache: dict[tuple[str, str], tuple[tuple[int, int], float]] = {}


def _get_json(path: str):
    res = requests.get(
        f"{settings.jakim_api_base.rstrip('/')}{path}",
        timeout=settings.jakim_timeout_seconds,
        headers={"User-Agent": "JomSubuh/0.1"},
    )
    res.raise_for_status()
    return res.json()


def _zone_for(latitude: float, longitude: float, now_mono: float) -> str | None:
    cache_key = (round(latitude, 3), round(longitude, 3))
    cached = _zone_cache.get(cache_key)
    if cached and now_mono - cached[1] < ZONE_TTL_SECONDS:
        return cached[0]

    try:
        data = _get_json(f"/zones/{latitude}/{longitude}")
    except (requests.RequestException, ValueError):
        return None

    zone = data.get("zone") if isinstance(data, dict) else None
    if not isinstance(zone, str) or not zone:
        return None

    if len(_zone_cache) >= MAX_ZONE_CACHE_ENTRIES:
        _zone_cache.clear()
    _zone_cache[cache_key] = (zone, now_mono)
    return zone


def fetch_jakim_subuh_window(
    latitude: float,
    longitude: float,
    now_utc: datetime,
) -> tuple[int, int] | None:
    now_mono = time.monotonic()
    zone = _zone_for(latitude, longitude, now_mono)
    if zone is None:
        return None

    local_day = now_utc.astimezone(MYT).date()
    cache_key = (zone, local_day.isoformat())
    cached = _window_cache.get(cache_key)
    if cached and now_mono - cached[1] < WINDOW_TTL_SECONDS:
        return cached[0]

    try:
        data = _get_json(f"/v2/solat/{zone}")
    except (requests.RequestException, ValueError):
        return None

    prayers = data.get("prayers") if isinstance(data, dict) else None
    if not isinstance(prayers, list) or not prayers:
        return None

    today = next((p for p in prayers if p.get("day") == local_day.day), prayers[0])
    fajr = today.get("fajr") if isinstance(today, dict) else None
    syuruk = today.get("syuruk") if isinstance(today, dict) else None
    if not isinstance(fajr, int) or not isinstance(syuruk, int):
        return None

    result = (fajr, syuruk)
    _window_cache[cache_key] = (result, now_mono)
    return result
