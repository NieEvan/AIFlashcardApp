"""Application configuration loaded from environment variables."""

from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Deepseek API
    deepseek_api_key: str = ""
    deepseek_base_url: str = "https://api.deepseek.com/v1"
    deepseek_model: str = "deepseek-v4-flash"

    # Database
    database_url: str = "sqlite+aiosqlite:///./studying_app.db"

    # Paths
    wiki_path: str = "../wiki"
    raw_path: str = "../raw"

    # Server
    host: str = "127.0.0.1"
    port: int = 8000

    @property
    def wiki_path_abs(self) -> Path:
        return Path(self.wiki_path).resolve()

    @property
    def raw_path_abs(self) -> Path:
        return Path(self.raw_path).resolve()


settings = Settings()
