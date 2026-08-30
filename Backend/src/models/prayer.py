"""
Prayer Model - MongoDB
Track user's prayers
"""

from datetime import datetime, timedelta
from typing import Optional, List
from pydantic import BaseModel, Field
from bson import ObjectId
from enum import Enum
from src.models.user import PyObjectId
from src.models.text_quality import TextQualityResponse


class PrayerStatusEnum(str, Enum):
    """Prayer status categories"""
    PENDING = "pending"
    ANSWERED = "answered"
    IN_PROGRESS = "in_progress"
    UNANSWERED = "unanswered"


class PrayerUrgencyEnum(str, Enum):
    """Prayer urgency levels"""
    URGENT = "urgent"
    HIGH = "high"
    NORMAL = "normal"
    LOW = "low"


class PrayerThemeEnum(str, Enum):
    """Prayer themes"""
    HEALING = "healing"
    GUIDANCE = "guidance"
    PROVISION = "provision"
    PROTECTION = "protection"
    RELATIONSHIP = "relationship"
    STRENGTH = "strength"
    PEACE = "peace"
    SALVATION = "salvation"
    FAMILY = "family"
    WORK = "work"
    FINANCES = "finances"
    HEALTH = "health"
    OTHER = "other"


class PrayerModel(BaseModel):
    """Prayer database model"""
    
    id: Optional[PyObjectId] = Field(default_factory=PyObjectId, alias="_id")
    user_id: str  # User's ObjectId as string
    
    # Content
    title: str
    content: str
    
    # Status
    status: str = "pending"  # pending, answered, in_progress, unanswered
    answered_at: Optional[datetime] = None
    
    # Categorization
    themes: List[str] = []
    urgency: str = "normal"
    
    # Prayer details
    is_answered: bool = False
    answer_note: Optional[str] = None
    
    # Duration tracking
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
    answered_date: Optional[datetime] = None
    
    # Reminder
    reminder_enabled: bool = False
    reminder_time: Optional[datetime] = None
    
    # Analysis (from AI/ML service)
    sentiment_score: Optional[float] = None
    bible_verses: List[str] = []
    text_quality: Optional[TextQualityResponse] = None
    
    # Status
    is_deleted: bool = False
    deleted_at: Optional[datetime] = None
    
    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}


class PrayerCreate(BaseModel):
    """Create prayer schema"""
    title: str
    content: str
    themes: List[str] = []
    urgency: str = "normal"
    reminder_enabled: bool = False
    reminder_time: Optional[datetime] = None


class PrayerUpdate(BaseModel):
    """Update prayer schema"""
    title: Optional[str] = None
    content: Optional[str] = None
    status: Optional[str] = None
    themes: Optional[List[str]] = None
    urgency: Optional[str] = None
    is_answered: Optional[bool] = None
    answer_note: Optional[str] = None
    reminder_enabled: Optional[bool] = None
    reminder_time: Optional[datetime] = None


class PrayerResponse(BaseModel):
    """Prayer response schema"""
    id: str
    user_id: str
    title: str
    content: str
    status: str
    answered_at: Optional[datetime]
    themes: List[str]
    urgency: str
    is_answered: bool
    answer_note: Optional[str]
    reminder_enabled: bool
    reminder_time: Optional[datetime]
    sentiment_score: Optional[float]
    bible_verses: List[str]
    text_quality: Optional[TextQualityResponse] = None
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class PrayerFilter(BaseModel):
    """Prayer filter schema"""
    status: Optional[str] = None
    theme: Optional[str] = None
    urgency: Optional[str] = None
    is_answered: Optional[bool] = None
    page: int = 1
    page_size: int = 20
