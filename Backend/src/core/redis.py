"""
Redis Connection Manager
Location: src/core/redis.py
"""

import redis.asyncio as redis
import os
import json
from typing import Optional, Any


class RedisManager:
    """Async Redis connection manager"""

    client: Optional[redis.Redis] = None

    @classmethod
    async def connect(cls):
        """Connect to Redis with enhanced URL validation"""
        # 1. Get URL and strip any accidental whitespace/newlines
        raw_url = os.getenv("REDIS_URL", "redis://localhost:6379").strip()
        
        # 2. Brute-force check: Ensure it starts with the correct scheme
        if not raw_url.startswith(("redis://", "rediss://", "unix://")):
            print(f"⚠️ Warning: REDIS_URL missing scheme. Fixing...")
            # If it's just the host:port, prepend redis://
            # Note: if your URL has a password, ensure it follows redis://:password@host:port
            raw_url = f"redis://{raw_url}"

        try:
            cls.client = await redis.from_url(
                raw_url,
                encoding="utf-8",
                decode_responses=True
            )
            await cls.client.ping()
            print("✅ Connected to Redis")
        except Exception as e:
            print(f"❌ Failed to connect to Redis at {raw_url}")
            print(f"Error: {e}")
            raise e

    @classmethod
    async def close(cls):
        """Close Redis connection"""
        if cls.client:
            await cls.client.close()
            print("Redis connection closed")

    # ── GENERIC CACHE ──────────────────────────

    @classmethod
    async def set(cls, key: str, value: Any, ttl_seconds: int = 300):
        """Set a value with TTL"""
        if not cls.client:
            return
        serialized = json.dumps(value, default=str)
        await cls.client.setex(key, ttl_seconds, serialized)

    @classmethod
    async def get(cls, key: str) -> Optional[Any]:
        """Get a cached value — returns None if missing"""
        if not cls.client:
            return None
        value = await cls.client.get(key)
        if value is None:
            return None
        return json.loads(value)

    @classmethod
    async def delete(cls, key: str):
        """Delete a key"""
        if cls.client:
            await cls.client.delete(key)

    @classmethod
    async def exists(cls, key: str) -> bool:
        """Check if key exists"""
        if not cls.client:
            return False
        return await cls.client.exists(key) > 0

    # ... (rest of your helper methods remain the same)
    
    @classmethod
    async def cache_daily_affirmation(cls, affirmation: dict):
        await cls.set("daily_affirmation", affirmation, ttl_seconds=86400)

    @classmethod
    async def get_daily_affirmation(cls) -> Optional[dict]:
        return await cls.get("daily_affirmation")

    @classmethod
    async def cache_user(cls, user_id: str, user_data: dict):
        await cls.set(f"user:{user_id}", user_data, ttl_seconds=600)

    @classmethod
    async def get_cached_user(cls, user_id: str) -> Optional[dict]:
        return await cls.get(f"user:{user_id}")

    @classmethod
    async def invalidate_user(cls, user_id: str):
        await cls.delete(f"user:{user_id}")

    @classmethod
    async def cache_analytics(cls, user_id: str, kind: str, data: dict):
        await cls.set(f"analytics:{kind}:{user_id}", data, ttl_seconds=300)

    @classmethod
    async def get_cached_analytics(cls, user_id: str, kind: str) -> Optional[dict]:
        return await cls.get(f"analytics:{kind}:{user_id}")


# Export instance
redis_manager = RedisManager()