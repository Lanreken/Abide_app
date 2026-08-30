"""
MongoDB Connection (shared with backend)
Location: ai-ml-service/src/core/database.py
"""

from motor.motor_asyncio import AsyncIOMotorClient
from typing import Optional
from src.core.config import settings


class MongoDB:
    """MongoDB connection manager"""
    
    client: Optional[AsyncIOMotorClient] = None
    db = None
    
    @classmethod
    async def connect(cls):
        """Connect to MongoDB"""
        cls.client = AsyncIOMotorClient(settings.MONGODB_URL)
        cls.db = cls.client[settings.MONGODB_DB_NAME]
        
        # Test connection
        await cls.client.admin.command('ping')
        print(f"✅ AI/ML connected to MongoDB: {settings.MONGODB_DB_NAME}")
    
    @classmethod
    async def close(cls):
        """Close connection"""
        if cls.client:
            cls.client.close()
            print("MongoDB connection closed")
    
    @classmethod
    def get_database(cls):
        """Get database instance"""
        return cls.db


mongodb = MongoDB()