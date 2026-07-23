from typing import Any, Literal, Tuple, Type

from pydantic import SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, EnvSettingsSource, PydanticBaseSettingsSource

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


class _CsvListEnvSource(EnvSettingsSource):
    """Parse ALLOWED_ORIGINS as comma-separated string instead of requiring JSON array."""

    def prepare_field_value(
        self,
        field_name: str,
        field_info: Any,
        value: Any,
        value_is_complex: bool,
    ) -> Any:
        if field_name == "allowed_origins" and isinstance(value, str):
            stripped = value.strip()
            if stripped.startswith("["):
                return super().prepare_field_value(field_name, field_info, value, value_is_complex)
            return [o.strip() for o in stripped.split(",") if o.strip()]
        return super().prepare_field_value(field_name, field_info, value, value_is_complex)


def normalize_database_url(url: str) -> str:
    """Convert postgres:// prefix to postgresql:// for SQLAlchemy 2.x compatibility."""
    if url.startswith("postgres://"):
        return "postgresql://" + url[len("postgres://"):]
    return url


class Settings(BaseSettings):
    # --- Database ---
    database_url: str = "postgresql+psycopg2://seatpulse:seatpulse@db:5432/seatpulse"

    # --- Redis / Cache ---
    cache_enabled: bool = True
    redis_url: str = "redis://redis:6379/0"
    restaurant_cache_ttl_seconds: int = 300

    # --- JWT ---
    jwt_secret_key: SecretStr  # required; no default forces explicit configuration
    jwt_algorithm: Literal["HS256"] = "HS256"
    jwt_access_token_expire_minutes: int = 30
    jwt_issuer: str = "seatpulse-api"
    jwt_audience: str = "seatpulse-web"

    # --- CORS ---
    allowed_origins: list[str] = [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
    ]

    # --- Deployment mode ---
    public_demo_mode: bool = False
    admin_mutations_enabled: bool = True
    legacy_id_cancel_enabled: bool = True

    # --- Rate limiting ---
    rate_limit_enabled: bool = False
    rate_limit_secret: SecretStr | None = None
    trust_proxy_headers: bool = False

    model_config = {"env_file": ".env", "extra": "ignore"}

    @classmethod
    def settings_customise_sources(
        cls,
        settings_cls: Type["Settings"],
        init_settings: PydanticBaseSettingsSource,
        env_settings: PydanticBaseSettingsSource,
        dotenv_settings: PydanticBaseSettingsSource,
        file_secret_settings: PydanticBaseSettingsSource,
    ) -> Tuple[PydanticBaseSettingsSource, ...]:
        return (
            init_settings,
            _CsvListEnvSource(settings_cls),
            dotenv_settings,
            file_secret_settings,
        )

    # ---- Validators ----

    @field_validator("jwt_secret_key")
    @classmethod
    def validate_jwt_secret(cls, v: SecretStr) -> SecretStr:
        _validate_jwt_secret_value(v.get_secret_value())
        return v

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_db_url(cls, v: Any) -> Any:
        if isinstance(v, str):
            return normalize_database_url(v)
        return v

    @field_validator("allowed_origins", mode="before")
    @classmethod
    def parse_allowed_origins(cls, v: Any) -> Any:
        if isinstance(v, str):
            return [o.strip() for o in v.split(",") if o.strip()]
        return v

    @model_validator(mode="after")
    def validate_demo_settings(self) -> "Settings":
        if self.public_demo_mode:
            if "*" in self.allowed_origins:
                raise ValueError(
                    "Wildcard origin '*' is not permitted when PUBLIC_DEMO_MODE=true"
                )
            if self.rate_limit_enabled and self.rate_limit_secret is None:
                raise ValueError(
                    "RATE_LIMIT_SECRET is required when PUBLIC_DEMO_MODE=true and RATE_LIMIT_ENABLED=true"
                )
        return self


settings = Settings()
