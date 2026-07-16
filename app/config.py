from typing import Literal

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings

_PLACEHOLDER = "REPLACE_WITH_A_STRONG_RANDOM_SECRET"


def _validate_jwt_secret_value(secret: str) -> None:
    """Validate the raw JWT secret string. Raises ValueError on any violation."""
    stripped = secret.strip()
    if not stripped:
        raise ValueError("JWT_SECRET_KEY must not be empty or whitespace-only")
    if stripped == _PLACEHOLDER:
        raise ValueError(
            "JWT_SECRET_KEY must not be the placeholder value; "
            "generate a real secret: python -c \"import secrets; print(secrets.token_hex(32))\""
        )
    if len(secret.encode("utf-8")) < 32:
        raise ValueError("JWT_SECRET_KEY must be at least 32 UTF-8 bytes")


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg2://seatpulse:seatpulse@db:5432/seatpulse"
    cache_enabled: bool = True
    redis_url: str = "redis://redis:6379/0"
    restaurant_cache_ttl_seconds: int = 300

    # JWT — set JWT_SECRET_KEY in .env; do not use a weak or placeholder value
    jwt_secret_key: SecretStr  # required; no default forces explicit configuration
    jwt_algorithm: Literal["HS256"] = "HS256"
    jwt_access_token_expire_minutes: int = 30
    jwt_issuer: str = "seatpulse-api"
    jwt_audience: str = "seatpulse-web"

    model_config = {"env_file": ".env", "extra": "ignore"}

    @field_validator("jwt_secret_key")
    @classmethod
    def validate_jwt_secret(cls, v: SecretStr) -> SecretStr:
        _validate_jwt_secret_value(v.get_secret_value())
        return v


settings = Settings()
