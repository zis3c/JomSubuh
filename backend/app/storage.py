import logging
import secrets
from pathlib import Path

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

from .config import settings

logger = logging.getLogger("jomsubuh.storage")


def make_evidence_key(user_id: str, attendance_id: str, ext: str = "jpg") -> str:
    rand = secrets.token_hex(12)
    safe_ext = ext.lower().lstrip(".")
    if safe_ext not in {"jpg", "jpeg", "png", "webp"}:
        safe_ext = "jpg"
    return f"evidence/{user_id}/{attendance_id}/{rand}.{safe_ext}"


class EvidenceStorage:
    """
    Private evidence image store.
    Uses Cloudflare R2 (S3-compatible) when configured, or a private local folder in dev.
    """

    def __init__(self) -> None:
        self._r2_client = None
        if settings.r2_configured:
            self._r2_client = boto3.client(
                "s3",
                endpoint_url=settings.r2_endpoint_url,
                aws_access_key_id=settings.r2_access_key_id,
                aws_secret_access_key=settings.r2_secret_access_key,
                config=Config(signature_version="s3v4"),
                region_name="auto",
            )
        else:
            Path(settings.local_evidence_dir).mkdir(parents=True, exist_ok=True)

    @property
    def backend_mode(self) -> str:
        return "cloudflare_r2" if self._r2_client is not None else "local_private"

    def save_bytes(self, object_key: str, data: bytes, content_type: str = "image/jpeg") -> None:
        if self._r2_client is not None:
            try:
                self._r2_client.put_object(
                    Bucket=settings.r2_bucket_name,
                    Key=object_key,
                    Body=data,
                    ContentType=content_type,
                )
                return
            except (ClientError, BotoCoreError) as exc:
                logger.warning("R2 put_object failed (%s); falling back to local private storage.", exc)

        target = Path(settings.local_evidence_dir) / object_key
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)

    def read_bytes(self, object_key: str) -> bytes:
        if self._r2_client is not None:
            try:
                resp = self._r2_client.get_object(Bucket=settings.r2_bucket_name, Key=object_key)
                return resp["Body"].read()
            except (ClientError, BotoCoreError) as exc:
                logger.warning("R2 get_object failed (%s); checking local private storage.", exc)

        target = Path(settings.local_evidence_dir) / object_key
        return target.read_bytes()

    def create_presigned_put_url(
        self, object_key: str, content_type: str = "image/jpeg", expires_in: int = 180
    ) -> str | None:
        if self._r2_client is None:
            return None
        return self._r2_client.generate_presigned_url(
            "put_object",
            Params={
                "Bucket": settings.r2_bucket_name,
                "Key": object_key,
                "ContentType": content_type,
            },
            ExpiresIn=expires_in,
        )

    def create_presigned_get_url(self, object_key: str, expires_in: int = 120) -> str | None:
        if self._r2_client is None:
            return None
        return self._r2_client.generate_presigned_url(
            "get_object",
            Params={"Bucket": settings.r2_bucket_name, "Key": object_key},
            ExpiresIn=expires_in,
        )

    def delete_object(self, object_key: str) -> None:
        if self._r2_client is not None:
            self._r2_client.delete_object(Bucket=settings.r2_bucket_name, Key=object_key)
            return
        target = Path(settings.local_evidence_dir) / object_key
        if target.exists():
            target.unlink()


storage = EvidenceStorage()
