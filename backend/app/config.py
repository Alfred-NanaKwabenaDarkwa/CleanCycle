import os
from typing import Optional
# pyrefly: ignore [missing-import]
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite:///./smart_waste.db"
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    DEBUG: bool = True
    
    # Sensor thresholds in cm
    EMPTY_BIN_DISTANCE_CM: float = 100.0
    FULL_BIN_DISTANCE_CM: float = 10.0

    THINGSPEAK_CHANNEL_ID: Optional[str] = None
    THINGSPEAK_READ_API_KEY: Optional[str] = None

    model_config = SettingsConfigDict(
        env_file=os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env"),
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()
