from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "CareGap Radar"
    environment: str = "development"
    database_url: str = "postgresql+psycopg://postgres:postgres@db:5432/caregap_radar"
    jwt_secret_key: str = "change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 8
    cors_origins: str = "http://localhost:3000"
    llm_provider: str = "none"
    anthropic_api_key: str | None = None
    model_name: str = "claude-3-5-sonnet-latest"
    default_policy_name: str = "Default Governance Policy"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", case_sensitive=False)

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
