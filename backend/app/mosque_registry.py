import requests

from .config import settings


def verify_mosque_coordinates(latitude: float, longitude: float) -> bool | None:
    """Returns True if a Muslim place of worship exists near the coordinates,
    False if Overpass returned none, None if the registry could not be reached."""
    query = (
        "[out:json][timeout:8];"
        f'(node["amenity"="place_of_worship"]["religion"="muslim"]'
        f"(around:{settings.mosque_registry_radius_m},{latitude},{longitude});"
        f'way["amenity"="place_of_worship"]["religion"="muslim"]'
        f"(around:{settings.mosque_registry_radius_m},{latitude},{longitude});"
        ");out center 1;"
    )

    for url in settings.overpass_url_list:
        try:
            res = requests.post(
                url,
                data={"data": query},
                timeout=settings.overpass_timeout_seconds,
                headers={"User-Agent": "JomSubuh/0.1"},
            )
            res.raise_for_status()
            payload = res.json()
            elements = payload.get("elements") if isinstance(payload, dict) else None
            if isinstance(elements, list):
                return len(elements) > 0
        except (requests.RequestException, ValueError):
            continue

    return None
