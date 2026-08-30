"""
MongoDB Configuration
FIXED: Indexes created on startup
"""

from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.errors import ConfigurationError, ServerSelectionTimeoutError
from typing import Optional
import os
from dotenv import load_dotenv
from urllib.parse import quote_plus

load_dotenv()


class MongoDB:
    client: Optional[AsyncIOMotorClient] = None
    db = None

    @classmethod
    async def connect(cls):
        mongo_url = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
        db_name = os.getenv("MONGODB_DB_NAME", "sanctuary")
        local_fallback = os.getenv("MONGODB_LOCAL_FALLBACK", "false").lower() in ("1", "true", "yes")
        local_url = os.getenv("LOCAL_MONGODB_URL", "mongodb://localhost:27017")

        if mongo_url.startswith("mongodb+srv://") and "@" not in mongo_url:
            username = os.getenv("MONGODB_USERNAME")
            password = os.getenv("MONGODB_PASSWORD")
            if username and password:
                from urllib.parse import urlparse
                parsed = urlparse(mongo_url)
                mongo_url = (
                    f"mongodb+srv://{quote_plus(username)}:{quote_plus(password)}"
                    f"@{parsed.hostname}{parsed.path}?{parsed.query}"
                )
            else:
                raise ValueError("MongoDB Atlas credentials missing.")

        try:
            cls.client = AsyncIOMotorClient(mongo_url, serverSelectionTimeoutMS=8000)
            cls.db = cls.client[db_name]
            await cls.client.admin.command("ping")
            print(f"✅ Connected to MongoDB: {db_name}")
            return
        except (ConfigurationError, ServerSelectionTimeoutError) as exc:
            if local_fallback and mongo_url.startswith("mongodb+srv://"):
                print(
                    "⚠️ MongoDB Atlas connection failed, attempting local fallback: "
                    f"{local_url}"
                )
                cls.client = AsyncIOMotorClient(local_url, serverSelectionTimeoutMS=8000)
                cls.db = cls.client[db_name]
                await cls.client.admin.command("ping")
                print(f"✅ Connected to local MongoDB fallback: {db_name}")
                return
            raise

    @classmethod
    async def create_indexes(cls):
        """FIXED: Create all performance indexes on startup"""
        db = cls.db

        # Users
        await db["users"].create_index("email", unique=True)
        await db["users"].create_index("google_id", sparse=True)
        await db["users"].create_index("apple_id", sparse=True)

        # Sessions — TTL index auto-deletes expired sessions
        await db["sessions"].create_index("user_id")
        await db["sessions"].create_index("access_token_hash")
        await db["sessions"].create_index("refresh_token_hash")
        await db["sessions"].create_index(
            "expires_at", expireAfterSeconds=0
        )

        # Reflections
        await db["reflections"].create_index([("user_id", 1), ("created_at", -1)])
        await db["reflections"].create_index([("user_id", 1), ("is_deleted", 1)])
        await db["reflections"].create_index([("user_id", 1), ("emotions", 1)])

        # Prayers
        await db["prayers"].create_index([("user_id", 1), ("created_at", -1)])
        await db["prayers"].create_index([("user_id", 1), ("is_answered", 1)])
        await db["prayers"].create_index([("user_id", 1), ("is_deleted", 1)])

        # Sermons
        await db["sermons"].create_index([("user_id", 1), ("created_at", -1)])
        await db["sermons"].create_index([("user_id", 1), ("is_deleted", 1)])

        # Affirmations
        await db["affirmations"].create_index([("source", 1), ("is_deleted", 1)])
        await db["affirmations"].create_index([("user_id", 1), ("is_favorite", 1)])

        print("✅ MongoDB indexes created")

    @classmethod
    async def close(cls):
        if cls.client:
            cls.client.close()
            print("MongoDB connection closed")

    @classmethod
    def get_database(cls):
        return cls.db


mongodb = MongoDB()