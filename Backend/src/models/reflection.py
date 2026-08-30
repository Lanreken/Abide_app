"""
Reflection Model - MongoDB
Track user's spiritual reflections
"""

from datetime import datetime, timedelta
from typing import Optional, List
from pydantic import BaseModel, Field
from bson import ObjectId
from enum import Enum
from src.models.user import PyObjectId
from src.models.text_quality import TextQualityResponse


class EmotionEnum(str, Enum):
    """Emotion categories for reflections"""
    JOYFUL = "joyful"
    HOPEFUL = "hopeful"
    PEACEFUL = "peaceful"
    GRATEFUL = "grateful"
    ANXIOUS = "anxious"
    SAD = "sad"
    ANGRY = "angry"
    CONFUSED = "confused"
    TIRED = "tired"
    UNSURE = "unsure"


class ReflectionModel(BaseModel):
    """Reflection database model"""
    
    id: Optional[PyObjectId] = Field(default_factory=PyObjectId, alias="_id")
    user_id: str  # User's ObjectId as string
    
    # Content
    title: str
    content: str
    
    # Emotion tracking
    emotions: List[str] = []  # List of emotion strings
    primary_emotion: Optional[str] = None
    
    # Analysis (from AI/ML service)
    sentiment_score: Optional[float] = None
    themes: List[str] = []
    bible_verses: List[str] = []
    growth_indicators: List[str] = []
    text_quality: Optional[TextQualityResponse] = None
    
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


class ReflectionCreate(BaseModel):
    """Create reflection schema"""
    title: str
    content: str
    emotions: List[str] = []
    primary_emotion: Optional[str] = None


class ReflectionUpdate(BaseModel):
    """Update reflection schema"""
    title: Optional[str] = None
    content: Optional[str] = None
    emotions: Optional[List[str]] = None
    primary_emotion: Optional[str] = None


class ReflectionResponse(BaseModel):
    """Reflection response schema"""
    id: str
    user_id: str
    title: str
    content: str
    emotions: List[str]
    primary_emotion: Optional[str]
    sentiment_score: Optional[float]
    themes: List[str]
    bible_verses: List[str]
    growth_indicators: List[str] = []
    text_quality: Optional[TextQualityResponse] = None
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class ReflectionFilter(BaseModel):
    """Reflection filter schema"""
    emotion: Optional[str] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    page: int = 1
    page_size: int = 20
