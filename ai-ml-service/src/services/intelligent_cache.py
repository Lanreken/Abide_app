"""
Intelligent Cache Service
Stores and retrieves AI/ML analysis results in Redis.
Location: ai-ml-service/src/services/intelligent_cache.py
"""

import hashlib
from typing import Any, Dict, Optional

from src.core.redis import redis_manager


class IntelligentCache:
    """Redis-backed cache for AI/ML analysis results."""

    CACHE_PREFIX = "cache:exact:"
    TTL_SECONDS = 3600

    @classmethod
    def _make_key(cls, text: str) -> str:
        text_hash = hashlib.sha256(text.encode("utf-8")).hexdigest()
        return f"{cls.CACHE_PREFIX}{text_hash}"

    @classmethod
    async def get_cached_analysis(cls, text: str) -> Optional[Dict[str, Any]]:
        """Return cached analysis results for the given input text."""
        if not text:
            return None

        key = cls._make_key(text)
        try:
            return await redis_manager.get(key)
        except Exception as e:
            print(f"⚠️ Redis cache read failed: {e}")
            return None

    @classmethod
    async def store_analysis(cls, text: str, analysis: Dict[str, Any], provider: str):
        """Store analysis results in Redis for later reuse."""
        if not text or not analysis:
            return

        key = cls._make_key(text)
        cached_data = {
            "analysis": analysis,
            "provider": provider,
            "confidence": analysis.get("confidence", 0),
            "themes": analysis.get("themes", []),
            "emotions": analysis.get("emotions", []),
            "urgency": analysis.get("urgency", "normal"),
            "stored_at": str(__import__("datetime").datetime.utcnow()),
        }

        try:
            await redis_manager.set(key, cached_data, ttl_seconds=cls.TTL_SECONDS)
        except Exception as e:
            print(f"⚠️ Redis cache write failed: {e}")

    @classmethod
    async def clear_cached_analysis(cls, text: str):
        """Remove a cached analysis entry."""
        if not text:
            return

        key = cls._make_key(text)
        try:
            await redis_manager.delete(key)
        except Exception as e:
            print(f"⚠️ Redis cache delete failed: {e}")


# Export instance
intelligent_cache = IntelligentCache()
