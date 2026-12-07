"""Load test: 200 users upload a phone-sized JPEG and check in concurrently.

Run against a disposable staging API with dev Google mock enabled. Do not point
this at production: it creates users and attendance records.
"""
import asyncio
import io
import os
import statistics
import time

import httpx
from PIL import Image

BASE_URL = os.environ.get("BASE_URL", "http://localhost:8000").rstrip("/")
USER_COUNT = int(os.environ.get("LOAD_USERS", "200"))
IMAGE_WIDTH = int(os.environ.get("LOAD_IMAGE_WIDTH", "1280"))
IMAGE_HEIGHT = int(os.environ.get("LOAD_IMAGE_HEIGHT", "960"))
START_SPACING_MS = int(os.environ.get("LOAD_START_SPACING_MS", "0"))


def make_photo(seed: int) -> bytes:
    image = Image.effect_noise((IMAGE_WIDTH, IMAGE_HEIGHT), 55 + seed % 40).convert("RGB")
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=82, optimize=True)
    return buffer.getvalue()


async def main() -> None:
    print(f"generating {USER_COUNT} unique {IMAGE_WIDTH}x{IMAGE_HEIGHT} photos")
    photos = [make_photo(i) for i in range(USER_COUNT)]
    print(f"average photo size: {statistics.mean(len(p) for p in photos) / 1024:.0f} KiB")

    timeout = httpx.Timeout(120.0, connect=30.0)
    limits = httpx.Limits(max_connections=USER_COUNT, max_keepalive_connections=USER_COUNT)
    async with httpx.AsyncClient(base_url=BASE_URL, timeout=timeout, limits=limits) as client:
        started = time.perf_counter()
        tokens: list[str] = []

        async def login(index: int):
            response = await client.post(
                "/v1/auth/google",
                headers={"X-Forwarded-For": f"198.18.0.{index + 1}"},
                json={"credential": f"dev:loadtest{index:03d}@example.com"},
            )
            response.raise_for_status()
            return response.json()["access_token"]

        for start in range(0, USER_COUNT, 50):
            batch = await asyncio.gather(*(login(i) for i in range(start, min(start + 50, USER_COUNT))))
            tokens.extend(batch)
        print(f"seeded {len(tokens)} users in {time.perf_counter() - started:.2f}s")

        headers = {"Authorization": f"Bearer {tokens[0]}"}
        mosque = await client.post(
            "/v1/mosques",
            headers=headers,
            json={
                "name": "Masjid Load Test",
                "mosque_type": "masjid",
                "latitude": 3.1390,
                "longitude": 101.6869,
            },
        )
        mosque.raise_for_status()
        mosque_id = mosque.json()["id"]

        async def check_in(index: int):
            request_started = time.perf_counter()
            auth = {"Authorization": f"Bearer {tokens[index]}"}
            try:
                capture = await client.post(
                    "/v1/capture-sessions",
                    headers=auth,
                    json={"mosque_id": mosque_id},
                )
                capture.raise_for_status()
                nonce = capture.json()["nonce"]
                session_id = capture.json()["session_id"]
                response = await client.post(
                    "/v1/attendance/check-in",
                    headers=auth,
                    data={
                        "session_id": session_id,
                        "nonce": nonce,
                        "latitude": "3.1390",
                        "longitude": "101.6869",
                    },
                    files={"image": (f"load_{index}.jpg", photos[index], "image/jpeg")},
                )
                return response.status_code, (time.perf_counter() - request_started) * 1000, response.text[:120]
            except Exception as exc:
                return type(exc).__name__, (time.perf_counter() - request_started) * 1000, str(exc)[:120]

        async def delayed_check_in(index: int):
            if START_SPACING_MS:
                await asyncio.sleep(index * START_SPACING_MS / 1000)
            return await check_in(index)

        started = time.perf_counter()
        results = await asyncio.gather(*(delayed_check_in(i) for i in range(USER_COUNT)))
        wall_ms = (time.perf_counter() - started) * 1000

    ok = sum(1 for status, _, _ in results if status == 200)
    latencies = sorted(ms for _, ms, _ in results)
    p95 = latencies[int(len(latencies) * 0.95) - 1]
    print(
        f"{ok}/{USER_COUNT} check-ins succeeded, wall={wall_ms:.0f}ms, "
        f"p50={statistics.median(latencies):.0f}ms, p95={p95:.0f}ms, max={latencies[-1]:.0f}ms"
    )
    failures = [(status, text) for status, _, text in results if status != 200]
    if failures:
        print("sample failures:", failures[:10])
        raise SystemExit(1)


if __name__ == "__main__":
    asyncio.run(main())
