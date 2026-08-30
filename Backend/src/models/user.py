"""
User Model - MongoDB (Updated with security fields)
"""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field
from bson import ObjectId


class PyObjectId(ObjectId):
    """Custom ObjectId type for Pydantic v2"""

    @classmethod
    def __get_pydantic_core_schema__(cls, source_type, handler):
        from pydantic_core import core_schema

        def validate(v):
            if isinstance(v, ObjectId):
                return v
            if isinstance(v, str) and ObjectId.is_valid(v):
                return ObjectId(v)
            raise ValueError("Invalid ObjectId")

        return core_schema.no_info_after_validator_function(
            validate,
            core_schema.str_schema()
        )

    @classmethod
    def __get_pydantic_json_schema__(cls, core_schema, handler):
        schema = handler(core_schema)
        schema.update(type="string")
        return schema


class UserModel(BaseModel):
    """User database model"""
    
    id: Optional[PyObjectId] = Field(default_factory=PyObjectId, alias="_id")
    email: EmailStr
    name: Optional[str] = None
    
    # OAuth
    google_id: Optional[str] = None
    apple_id: Optional[str] = None
    password_hash: Optional[str] = None
    
    # Profile
    profile_picture_url: Optional[str] = None
    bio: Optional[str] = None
    
    # Theme
    theme: str = "light"  # light, dark, blue
    
    # Preferences
    preferences: dict = {}
    
    # Security (NEW)
    password_reset_token_hash: Optional[str] = None
    password_reset_expires_at: Optional[datetime] = None
    password_reset_requested_at: Optional[datetime] = None
    failed_login_attempts: int = 0
    last_failed_attempt: Optional[datetime] = None
    is_locked: bool = False
    locked_until: Optional[datetime] = None
    
    # Timestamps
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    last_login_at: Optional[datetime] = None
    
    # Status
    is_active: bool = True
    email_verified: bool = False
    
    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}


class UserCreate(BaseModel):
    """Create user schema"""
    email: EmailStr
    name: Optional[str] = None
    google_id: Optional[str] = None
    apple_id: Optional[str] = None


class UserResponse(BaseModel):
    """User response schema"""
    id: str
    email: EmailStr
    name: Optional[str]
    profile_picture_url: Optional[str]
    theme: str
    created_at: datetime
    
    class Config:
        from_attributes = True