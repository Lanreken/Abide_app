"""
Affirmation Model - MongoDB
Track daily affirmations
"""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field
from bson import ObjectId
from enum import Enum
from src.models.user import PyObjectId


class AffirmationSourceEnum(str, Enum):
    """Affirmation source categories"""
    AI_GENERATED = "ai_generated"
    CURATED = "curated"
    USER_CREATED = "user_created"


class AffirmationModel(BaseModel):
    """Affirmation database model"""
    
    id: Optional[PyObjectId] = Field(default_factory=PyObjectId, alias="_id")
    user_id: Optional[str] = None  # Optional - can be system-wide
    
    # Content
    text: str
    source: str = "curated"  # ai_generated, curated, user_created
    
    # Metadata
    themes: List[str] = []
    bible_reference: Optional[str] = None
    
    # User interactions
    is_favorite: bool = False
    rating: Optional[int] = None  # 1-5 rating
    
    # Cost tracking (for AI-generated)
    tokens_used: Optional[int] = None
    cost: Optional[float] = None
    
    # Timestamps
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    
    # Status
    is_deleted: bool = False
    deleted_at: Optional[datetime] = None
    
    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}


class AffirmationCreate(BaseModel):
    """Create affirmation schema"""
    text: str
    source: str = "curated"
    themes: List[str] = []
    bible_reference: Optional[str] = None


class AffirmationUpdate(BaseModel):
    """Update affirmation schema"""
    text: Optional[str] = None
    themes: Optional[List[str]] = None
    bible_reference: Optional[str] = None
    is_favorite: Optional[bool] = None
    rating: Optional[int] = None


class AffirmationResponse(BaseModel):
    """Affirmation response schema"""
    id: str
    user_id: Optional[str]
    text: str
    source: str
    themes: List[str]
    bible_reference: Optional[str]
    is_favorite: bool
    rating: Optional[int]
    tokens_used: Optional[int]
    cost: Optional[float]
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class AffirmationFilter(BaseModel):
    """Affirmation filter schema"""
    source: Optional[str] = None
    theme: Optional[str] = None
    is_favorite: Optional[bool] = None
    page: int = 1
    page_size: int = 20


class DailyAffirmationResponse(BaseModel):
    """Daily affirmation response"""
    affirmation: AffirmationResponse
    date: str  # ISO date string