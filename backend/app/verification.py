import hashlib
import io
import json
import math
from dataclasses import dataclass
from datetime import datetime, timezone

from PIL import Image, UnidentifiedImageError

VERIFICATION_VERSION = "v1.1"
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}


@dataclass
class CheckOutcome:
    check_name: str
    result: str  # "pass" | "warn" | "fail"
    reason_code: str | None
    details: dict


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    earth_r = 6371000.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return earth_r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def compute_sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _grayscale_pixels(img: Image.Image, size: tuple[int, int]) -> list[int]:
    gray = img.convert("L").resize(size, Image.Resampling.LANCZOS)
    get_pixels = getattr(gray, "get_flattened_data", None) or gray.getdata
    return list(get_pixels())


def _is_flat(pixels: list[int]) -> bool:
    return max(pixels) - min(pixels) < 10


def compute_ahash_hex(data: bytes) -> str | None:
    """Computes a 64-bit average perceptual hash (16 hex chars) for soft duplicate detection."""
    try:
        with Image.open(io.BytesIO(data)) as img:
            if img.format == "JPEG":
                img.draft("RGB", (8, 8))
            pixels = _grayscale_pixels(img, (8, 8))
        if _is_flat(pixels):
            return None
        avg = sum(pixels) / len(pixels)
        bits = 0
        for idx, px in enumerate(pixels):
            if px >= avg:
                bits |= 1 << idx
        return f"{bits:016x}"
    except (UnidentifiedImageError, OSError):
        return None


def hamming_distance_hex(h1: str, h2: str) -> int:
    return (int(h1, 16) ^ int(h2, 16)).bit_count()


def validate_image_bytes(
    data: bytes,
    max_bytes: int,
    max_pixels: int = 25_000_000,
) -> tuple[CheckOutcome, str]:
    if not data:
        return (
            CheckOutcome("image_decode", "fail", "EMPTY_FILE", {"bytes": 0}),
            "",
        )
    if len(data) > max_bytes:
        return (
            CheckOutcome(
                "image_decode",
                "fail",
                "FILE_TOO_LARGE",
                {"bytes": len(data), "max_bytes": max_bytes},
            ),
            "",
        )
    try:
        with Image.open(io.BytesIO(data)) as img:
            fmt = (img.format or "").upper()
            width, height = img.size
            pixels = width * height
            if width <= 0 or height <= 0 or pixels > max_pixels:
                return (
                    CheckOutcome(
                        "image_decode",
                        "fail",
                        "IMAGE_TOO_LARGE",
                        {
                            "width": width,
                            "height": height,
                            "pixels": pixels,
                            "max_pixels": max_pixels,
                        },
                    ),
                    "",
                )
            sample = _grayscale_pixels(img, (32, 32))
            mean = sum(sample) / len(sample)
            stddev = (sum((px - mean) ** 2 for px in sample) / len(sample)) ** 0.5
            if _is_flat(sample) or stddev < 2.5:
                return (
                    CheckOutcome(
                        "image_decode",
                        "fail",
                        "BLANK_IMAGE",
                        {"spread": max(sample) - min(sample), "stddev": round(stddev, 2)},
                    ),
                    "",
                )
            img.verify()
    except (UnidentifiedImageError, OSError):
        return (
            CheckOutcome("image_decode", "fail", "INVALID_IMAGE", {"bytes": len(data)}),
            "",
        )

    if fmt not in ALLOWED_FORMATS:
        return (
            CheckOutcome(
                "image_decode",
                "fail",
                "UNSUPPORTED_FORMAT",
                {"format": fmt},
            ),
            "",
        )

    sha = compute_sha256(data)
    return (
        CheckOutcome(
            "image_decode",
            "pass",
            None,
            {"format": fmt, "width": width, "height": height, "bytes": len(data)},
        ),
        sha,
    )


def evaluate_geofence(
    user_lat: float | None,
    user_lon: float | None,
    accuracy_m: float | None,
    mosque_lat: float,
    mosque_lon: float,
    geofence_radius_m: int,
) -> CheckOutcome:
    if user_lat is None or user_lon is None:
        return CheckOutcome(
            "geofence",
            "warn",
            "LOCATION_UNAVAILABLE",
            {"radius_m": geofence_radius_m},
        )

    raw_dist = round(haversine_meters(user_lat, user_lon, mosque_lat, mosque_lon), 1)
    acc = max(0.0, float(accuracy_m or 0.0))

    if raw_dist <= geofence_radius_m:
        return CheckOutcome(
            "geofence",
            "pass",
            None,
            {
                "distance_m": raw_dist,
                "accuracy_m": acc,
                "radius_m": geofence_radius_m,
            },
        )

    return CheckOutcome(
        "geofence",
        "warn" if raw_dist <= geofence_radius_m * 2 else "fail",
        "OUTSIDE_GEOFENCE",
        {
            "distance_m": raw_dist,
            "accuracy_m": acc,
            "radius_m": geofence_radius_m,
        },
    )


def evaluate_subuh_window(
    received_at: datetime,
    subuh_ts: int | None,
    syuruk_ts: int | None,
    enforce: bool,
) -> CheckOutcome:
    if subuh_ts is None or syuruk_ts is None:
        return CheckOutcome(
            "subuh_window",
            "warn" if enforce else "pass",
            "WINDOW_NOT_PROVIDED" if enforce else None,
            {"enforced": enforce},
        )

    now_ts = int(received_at.replace(tzinfo=timezone.utc).timestamp())
    # Strict 15-minute check-in window starting from Subuh Azan
    window_start = subuh_ts
    window_end = min(syuruk_ts, subuh_ts + 15 * 60)
    if window_start <= now_ts <= window_end:
        return CheckOutcome(
            "subuh_window",
            "pass",
            None,
            {"enforced": enforce, "in_window": True},
        )

    return CheckOutcome(
        "subuh_window",
        "fail" if enforce else "warn",
        "OUTSIDE_SUBUH_WINDOW",
        {"enforced": enforce, "in_window": False},
    )


def decide_attendance_status(checks: list[CheckOutcome]) -> tuple[str, str]:
    fails = [c for c in checks if c.result == "fail"]
    warns = [c for c in checks if c.result == "warn"]

    if fails:
        codes = ", ".join(c.reason_code or c.check_name for c in fails)
        return ("rejected", f"Checks did not pass: {codes}")

    if warns:
        codes = ", ".join(c.reason_code or c.check_name for c in warns)
        return ("pending_review", f"Submitted for review ({codes})")

    return ("verified", "Evidence checks passed")


def serialize_details(details: dict) -> str:
    return json.dumps(details, separators=(",", ":"))
