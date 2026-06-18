from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg2://seatpulse:seatpulse@db:5432/seatpulse"

    model_config = {"env_file": ".env", "extra": "ignore"}


settings = Settings()
