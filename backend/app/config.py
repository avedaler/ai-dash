from pydantic_settings import BaseSettings
from pathlib import Path
from typing import Optional


class Settings(BaseSettings):
    # Database — PostgreSQL for production, SQLite for dev
    DATABASE_URL: str = "sqlite+aiosqlite:///./aidash.db"

    # JWT
    JWT_SECRET: str = "dev-secret-change-in-production-abc123xyz"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRY_HOURS: int = 72

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # LLM providers
    OPENAI_API_KEY: Optional[str] = None
    ANTHROPIC_API_KEY: Optional[str] = None
    LLM_PROVIDER: str = "openai"  # openai | anthropic
    LLM_MODEL: str = "gpt-4o-mini"

    # Embeddings
    EMBEDDING_MODEL: str = "text-embedding-3-small"
    EMBEDDING_DIM: int = 1536

    # CORS
    CORS_ORIGIN: Optional[str] = None

    # S3-compatible storage
    S3_ENDPOINT: Optional[str] = None
    S3_BUCKET: str = "aidash-files"
    S3_ACCESS_KEY: Optional[str] = None
    S3_SECRET_KEY: Optional[str] = None

    @property
    def is_postgres(self) -> bool:
        return "postgresql" in self.DATABASE_URL

    model_config = {
        "env_file": str(Path(__file__).resolve().parent.parent.parent / ".env"),
        "env_file_encoding": "utf-8",
        "extra": "ignore",
    }


settings = Settings()
