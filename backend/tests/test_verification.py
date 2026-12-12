import io

from PIL import Image

from app.verification import compute_ahash_hex, evaluate_geofence, validate_image_bytes


def make_jpeg(width: int = 120, height: int = 90) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (width, height), color=(30, 120, 90)).save(buffer, format="JPEG")
    return buffer.getvalue()


def make_textured_jpeg(width: int = 120, height: int = 90) -> bytes:
    image = Image.new("RGB", (width, height))
    for x in range(width):
        for y in range(height):
            image.putpixel((x, y), (x * 2, y * 2, 120))
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=95)
    return buffer.getvalue()


def test_geofence_does_not_grant_extra_radius_from_reported_accuracy():
    mosque_lat, mosque_lon = 3.1419, 101.6917
    outside_with_high_accuracy = evaluate_geofence(
        user_lat=3.1439,
        user_lon=mosque_lon,
        accuracy_m=100,
        mosque_lat=mosque_lat,
        mosque_lon=mosque_lon,
        geofence_radius_m=150,
    )
    assert outside_with_high_accuracy.result == "warn"

    inside = evaluate_geofence(
        user_lat=3.1427,
        user_lon=mosque_lon,
        accuracy_m=100,
        mosque_lat=mosque_lat,
        mosque_lon=mosque_lon,
        geofence_radius_m=150,
    )
    assert inside.result == "pass"

    far_away = evaluate_geofence(
        user_lat=3.1519,
        user_lon=mosque_lon,
        accuracy_m=100,
        mosque_lat=mosque_lat,
        mosque_lon=mosque_lon,
        geofence_radius_m=150,
    )
    assert far_away.result == "fail"


def test_image_pixel_limit_rejects_decompression_bomb():
    outcome, digest = validate_image_bytes(make_jpeg(), 8 * 1024 * 1024, max_pixels=1_000)
    assert outcome.result == "fail"
    assert outcome.reason_code == "IMAGE_TOO_LARGE"
    assert digest == ""


def test_blank_image_is_rejected_before_any_hash_is_stored():
    outcome, digest = validate_image_bytes(make_jpeg(), 8 * 1024 * 1024)
    assert outcome.result == "fail"
    assert outcome.reason_code == "BLANK_IMAGE"
    assert digest == ""


def test_flat_images_have_no_perceptual_hash():
    assert compute_ahash_hex(make_jpeg()) is None
    assert compute_ahash_hex(make_textured_jpeg()) is not None
