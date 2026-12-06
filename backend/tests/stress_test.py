"""
Isolated 200-user / 50-concurrent-worker stress test for JomSubuh API.
Runs against an isolated temporary SQLite WAL database.
"""
import io
import os
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

from PIL import Image

tmp_dir = tempfile.mkdtemp(prefix="jomsubuh_stress_")
os.environ["DATABASE_URL"] = f"sqlite:///{tmp_dir}/stress.db"
os.environ["ALLOW_DEV_GOOGLE_MOCK"] = "true"
os.environ["GOOGLE_CLIENT_ID"] = ""
os.environ["STORE_RAW_EVIDENCE"] = "false"
os.environ["TRUST_PROXY_HEADERS"] = "true"
os.environ["REQUIRE_MOSQUE_REGISTRY_VERIFICATION"] = "false"
os.environ["ENFORCE_SUBUH_WINDOW"] = "false"
os.environ["OWNER_EMAILS"] = "owner@example.com"

from fastapi.testclient import TestClient  # noqa: E402
from app.config import settings  # noqa: E402
from app.main import app  # noqa: E402

settings.allow_dev_google_mock = True
settings.store_raw_evidence = False


def make_unique_jpeg(seed: int) -> bytes:
    img = Image.new("RGB", (96, 72))
    for x in range(96):
        for y in range(72):
            img.putpixel((x, y), ((x * 3 + seed) % 256, (y * 3 + seed * 7) % 256, (seed * 13) % 256))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=85)
    return buf.getvalue()


def run_stress():
    user_count = int(os.getenv("STRESS_USERS", "200"))
    concurrency = int(os.getenv("STRESS_CONCURRENCY", "50"))
    mosque_count = min(user_count, concurrency)

    with TestClient(app) as client:
        # 1. Seed users and long-name mosques.
        t0 = time.perf_counter()
        tokens: list[str] = []
        mosque_ids: list[str] = []

        for i in range(user_count):
            email = f"jemaah.subuh.panjang.{i:03d}@example.edu"
            ip_hdr = {"X-Forwarded-For": f"203.0.113.{i % 250 + 1}"}
            res = client.post("/v1/auth/google", headers=ip_hdr, json={"credential": f"dev:{email}"})
            assert res.status_code == 200, res.text
            tok = res.json()["access_token"]
            tokens.append(tok)

            if i < mosque_count:
                long_name = f"Masjid Jamek Sultan Azlan Shah Cawangan Bandar Diraja Kuala Kangsar Blok {i:02d}"
                m_res = client.post(
                    "/v1/mosques",
                    headers={"Authorization": f"Bearer {tok}", **ip_hdr},
                    json={
                        "name": long_name,
                        "mosque_type": "masjid",
                        "latitude": 4.77 + i * 0.0001,
                        "longitude": 100.94,
                    },
                )
                assert m_res.status_code == 200, m_res.text
                mosque_ids.append(m_res.json()["id"])

        seed_sec = time.perf_counter() - t0

        # 2. Concurrent Subuh check-ins.
        def worker(idx: int) -> tuple[int, float]:
            tok = tokens[idx]
            mid = mosque_ids[idx]
            hdr = {"Authorization": f"Bearer {tok}", "X-Forwarded-For": f"203.0.113.{idx + 1}"}
            start = time.perf_counter()
            cap = client.post("/v1/capture-sessions", headers=hdr, json={"mosque_id": mid}).json()
            fin = client.post(
                "/v1/attendance/check-in",
                headers=hdr,
                data={
                    "session_id": cap["session_id"],
                    "nonce": cap["nonce"],
                    "latitude": str(4.77 + idx * 0.0001),
                    "longitude": "100.94",
                },
                files={"image": (f"subuh_{idx}.jpg", make_unique_jpeg(idx + 1), "image/jpeg")},
            )
            return fin.status_code, (time.perf_counter() - start) * 1000

        t1 = time.perf_counter()
        results: list[tuple[int, float]] = []
        with ThreadPoolExecutor(max_workers=concurrency) as pool:
            futs = [pool.submit(worker, i) for i in range(concurrency)]
            for f in as_completed(futs):
                results.append(f.result())
        concurrent_sec = time.perf_counter() - t1

        ok_count = sum(1 for code, _ in results if code == 200)
        latencies = sorted(ms for _, ms in results)
        p95_ms = latencies[int(len(latencies) * 0.95) - 1]

        # 3. Owner overview query with all users.
        owner_tok = client.post(
            "/v1/auth/google", json={"credential": "dev:owner@example.com"}
        ).json()["access_token"]
        t2 = time.perf_counter()
        ov = client.get("/v1/owner/overview", headers={"Authorization": f"Bearer {owner_tok}"})
        ov_ms = (time.perf_counter() - t2) * 1000
        assert ov.status_code == 200, ov.text
        ov_json = ov.json()

        print(f"Seeded {user_count} users + {mosque_count} long-name mosques in {seed_sec:.2f}s")
        print(
            f"{concurrency} concurrent Subuh check-ins: {ok_count}/{concurrency} succeeded "
            f"in {concurrent_sec:.2f}s (p95={p95_ms:.1f}ms)"
        )
        print(f"Owner overview ({user_count + 1} users, {concurrency} records): {ov_ms:.1f}ms, payload={len(ov.content)/1024:.1f} KB")
        print(f"Total users={ov_json['total_users']}, verified={ov_json['verified_records']}")


if __name__ == "__main__":
    run_stress()
