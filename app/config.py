from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg2://seatpulse:seatpulse@db:5432/seatpulse"
    cache_enabled: bool = True
    redis_url: str = "redis://redis:6379/0"
    restaurant_cache_ttl_seconds: int = 300

    model_config = {"env_file": ".env", "extra": "ignore"}


settings = Settings()
