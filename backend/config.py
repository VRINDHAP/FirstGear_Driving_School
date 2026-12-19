from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "FirstGear Driving School API"
    environment: str = "development"
    api_v1_prefix: str = "/api/v1"

    # Database (Supabase PostgreSQL)
    database_url: str = "postgresql+psycopg2://postgres:postgres@localhost:5432/firstgear"

    # JWT Security
    jwt_secret_key: str = "change-me-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    refresh_token_expire_days: int = 7

    # Supabase Storage
    supabase_url: str = ""
    supabase_service_role_key: str = ""
    supabase_storage_bucket: str = "firstgear-documents"

    # CORS
    cors_origins: str = "http://localhost:3000"

    # FirstGear Pune Business Rules
    gst_rate_percent: float = 18.0
    extra_lesson_fee_inr: float = 450.0
    late_cancellation_hours: int = 3
    ll_min_wait_days: int = 30
    ll_validity_months: int = 6

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
