"""
Sermon Model - MongoDB
Track user's sermon notes
"""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field
from bson import ObjectId
from src.models.user import PyObjectId
from src.models.text_quality import TextQualityResponse


class SermonModel(BaseModel):
    """Sermon database model"""
    
    id: Optional[PyObjectId] = Field(default_factory=PyObjectId, alias="_id")
    user_id: str  # User's ObjectId as string
    
    # Content
    title: str
    preacher: Optional[str] = None
    church: Optional[str] = None
    date: Optional[datetime] = None
    season: Optional[str] = None
    
    # Notes
    notes: str = ""
    key_points: List[str] = []
    bible_references: List[str] = []  # List of verse references
    
    # Themes
    themes: List[str] = []
    theme_signature: Optional[str] = None
    sentiment_score: Optional[float] = None
    bible_verses: List[str] = []
    text_quality: Optional[TextQualityResponse] = None
    analysis_complete: bool = False
    idempotency_key: Optional[str] = None
    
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


class SermonCreate(BaseModel):
    """Create sermon schema"""
    title: str
    preacher: Optional[str] = None
    church: Optional[str] = None
    date: Optional[datetime] = None
    season: Optional[str] = None
    notes: str = ""
    key_points: List[str] = []
    bible_references: List[str] = []
    themes: List[str] = []
    idempotency_key: Optional[str] = None


class SermonUpdate(BaseModel):
    """Update sermon schema"""
    title: Optional[str] = None
    preacher: Optional[str] = None
    church: Optional[str] = None
    date: Optional[datetime] = None
    notes: Optional[str] = None
    key_points: Optional[List[str]] = None
    bible_references: Optional[List[str]] = None
    themes: Optional[List[str]] = None


class SermonResponse(BaseModel):
    """Sermon response schema"""
    id: str
    user_id: str
    title: str
    preacher: Optional[str]
    church: Optional[str]
    date: Optional[datetime]
    season: Optional[str]
    notes: str
    key_points: List[str]
    bible_references: List[str]
    themes: List[str]
    sentiment_score: Optional[float]
    bible_verses: List[str]
    text_quality: Optional[TextQualityResponse] = None
    analysis_complete: bool
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class SermonFilter(BaseModel):
    """Sermon filter schema"""
    preacher: Optional[str] = None
    church: Optional[str] = None
    theme: Optional[str] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    page: int = 1
    page_size: int = 20