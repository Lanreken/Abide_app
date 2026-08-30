"""
Redis Connection (shared with backend)
Location: ai-ml-service/src/core/redis.py
"""

import json
from typing import Optional, Any

import redis.asyncio as aioredis
from redis.exceptions import RedisError

from src.core.config import settings


class RedisManager:
    """Redis cache manager"""
    
    client: Optional[aioredis.Redis] = None
    
    @classmethod
    async def connect(cls):
        """Connect to Redis"""
        cls.client = await aioredis.from_url(
            settings.REDIS_URL,
            encoding="utf-8",
            decode_responses=True,
            retry_on_timeout=True,
            socket_keepalive=True,
            socket_connect_timeout=10,
        )
        await cls.client.ping()
        print("✅ AI/ML connected to Redis")
    
    @classmethod
    async def close(cls):
        """Close connection"""
        if cls.client:
            try:
                await cls.client.close()
            except RedisError as e:
                print(f"⚠️ Redis close failed: {e}")
            finally:
                cls.client = None
            print("Redis connection closed")
    
    @classmethod
    async def _safe_execute(cls, func, *args, **kwargs):
        if not cls.client:
            return None

        try:
            return await func(*args, **kwargs)
        except RedisError as e:
            print(f"⚠️ Redis error: {e}")
            try:
                await cls.client.close()
            except Exception:
                pass
            cls.client = None
            return None

    @classmethod
    async def set(cls, key: str, value: Any, ttl_seconds: int = 3600):
        """Cache a value with TTL"""
        if not cls.client:
            return None

        serialized = json.dumps(value, default=str)
        return await cls._safe_execute(cls.client.setex, key, ttl_seconds, serialized)
    
    @classmethod
    async def get(cls, key: str) -> Optional[Any]:
        """Get cached value"""
        if not cls.client:
            return None

        value = await cls._safe_execute(cls.client.get, key)
        if value is None:
            return None

        try:
            return json.loads(value)
        except json.JSONDecodeError:
            return None
    
    @classmethod
    async def delete(cls, key: str):
        """Delete a key"""
        if not cls.client:
            return None

        return await cls._safe_execute(cls.client.delete, key)


redis_manager = RedisManager()
