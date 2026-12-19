from pathlib import PurePosixPath
from uuid import uuid4

from supabase import Client, create_client

from config import settings


class SupabaseStorageService:
    """Handles uploads and signed URLs for KYC docs, photos, signatures, and vehicle papers."""

    def __init__(self) -> None:
        self._client: Client | None = None

    @property
    def client(self) -> Client:
        if self._client is None:
            if not settings.supabase_url or not settings.supabase_service_role_key:
                raise RuntimeError(
                    "Supabase Storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
                )
            self._client = create_client(settings.supabase_url, settings.supabase_service_role_key)
        return self._client

    def upload_bytes(self, folder: str, filename: str, content: bytes, content_type: str) -> str:
        ext = PurePosixPath(filename).suffix or ".bin"
        storage_path = f"{folder.strip('/')}/{uuid4().hex}{ext}"
        bucket = self.client.storage.from_(settings.supabase_storage_bucket)
        bucket.upload(
            path=storage_path,
            file=content,
            file_options={"content-type": content_type, "upsert": "false"},
        )
        return storage_path

    def create_signed_url(self, storage_path: str, expires_in_seconds: int = 3600) -> str:
        bucket = self.client.storage.from_(settings.supabase_storage_bucket)
        response = bucket.create_signed_url(storage_path, expires_in_seconds)
        return str(response.get("signedURL", ""))


storage_service = SupabaseStorageService()
