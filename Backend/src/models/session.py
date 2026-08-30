"""
Session Model - MongoDB
Track user sessions for security
"""

from datetime import datetime, timedelta
from typing import Optional
from pydantic import BaseModel, Field
from bson import ObjectId
import hashlib
from src.models.user import PyObjectId


class SessionModel(BaseModel):
    """User session model"""
    
    id: Optional[PyObjectId] = Field(default_factory=PyObjectId, alias="_id")
    user_id: str  # User's ObjectId as string
    
    # Token hashes (SHA-256)
    access_token_hash: str
    refresh_token_hash: str
    
    # Device info
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    
    # Timestamps
    created_at: datetime = Field(default_factory=datetime.utcnow)
    expires_at: datetime = Field(
        default_factory=lambda: datetime.utcnow() + timedelta(days=30)
    )
    last_used_at: datetime = Field(default_factory=datetime.utcnow)
    
    # Status
    is_active: bool = True
    revoked: bool = False
    revoked_at: Optional[datetime] = None
    
    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}
    
    @staticmethod
    def hash_token(token: str) -> str:
        """Hash token with SHA-256"""
        return hashlib.sha256(token.encode()).hexdigest()