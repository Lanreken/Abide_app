from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional

class Settings(BaseSettings):
    # ── APP CONFIG ──
    SERVICE_NAME: str = "sanctuary-ai-ml"
    HOST: str = "0.0.0.0"
    PORT: int = 8001
    DEBUG: bool = True
    ENVIRONMENT: str = "development"

    # ── DATABASE & CACHE ──
    # These must match the names in your .env exactly
    MONGODB_URL: str 
    MONGODB_DB_NAME: str = "sanctuary"
    REDIS_URL: str

    # ── LLM API KEYS ──
    GROQ_API_KEY: str
    GEMINI_API_KEY: str
    MISTRAL_API_KEY: Optional[str] = None
    HUGGINGFACE_API_KEY: Optional[str] = None

    # ── BIBLE API KEYS ──
    BIBLE_API_KEY: Optional[str] = None
    ESV_API_KEY: Optional[str] = None
    DICTIONARY_API_URL: str = "https://api.dictionaryapi.dev/api/v2/entries/en"

    # ── ANALYSIS THRESHOLDS ──
    LLM_CONFIDENCE_THRESHOLD: float = 0.6
    SEMANTIC_SIMILARITY_THRESHOLD: float = 0.85
    PATTERN_CONFIDENCE_THRESHOLD: float = 0.7

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore"  # Keeps the app from crashing if extra stuff is in .env
    )

settings = Settings()