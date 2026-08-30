"""
Analysis Models - Updated for Dynamic System
Location: ai-ml-service/src/models/analysis.py
"""

from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime


# ── REQUEST SCHEMAS ────────────────────────────

class AnalysisRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=10000)


class PrayerAnalysisRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=10000)
    context: Optional[str] = None


class ReflectionAnalysisRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=10000)
    emotions: Optional[List[str]] = None


class SermonAnalysisRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=10000)
    title: Optional[str] = None
    preacher: Optional[str] = None
    church: Optional[str] = None


class BibleReferenceScanRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=10000)


class AffirmationGenerationRequest(BaseModel):
    """Request to generate personalized affirmation"""
    user_id: str
    preference: str = "both"  # "both", "spiritual", "general"
    force_regenerate: bool = False  # True = ignore today's cache
    profile: Optional[dict] = None
    seasons: Optional[List[str]] = None


class TextCheckRequest(BaseModel):
    """Request to analyze spelling, grammar, and key phrases."""
    text: str = Field(..., min_length=1, max_length=5000)
    include_phrases: bool = True
    include_intents: bool = True


# ── RESPONSE SCHEMAS ───────────────────────────

class SentimentScore(BaseModel):
    positive: float = Field(..., ge=0.0, le=1.0)
    negative: float = Field(..., ge=0.0, le=1.0)
    neutral: float = Field(..., ge=0.0, le=1.0)
    compound: float = Field(..., ge=-1.0, le=1.0)


class EmotionScore(BaseModel):
    emotion: str
    confidence: float = Field(..., ge=0.0, le=1.0)


class DynamicVerseResult(BaseModel):
    """Single verse with multiple versions"""
    reference: str
    versions: dict  # {"ESV": "text", "NIV": "text", ...}
    relevance_score: Optional[float] = None
    source: str  # "llm", "database", "fallback"


class AnalysisResponse(BaseModel):
    sentiment: SentimentScore
    emotions: List[dict]  # [{"emotion": str, "confidence": float}]
    themes: List[str] = []
    bible_verses: List[DynamicVerseResult] = []
    complexity_score: Optional[int] = None
    word_count: int
    processing_time_ms: Optional[float] = None
    cache_hit: bool = False
    llm_used: bool = False
    provider: Optional[str] = None


class PrayerAnalysisResponse(AnalysisResponse):
    intention: Optional[str] = None
    urgency: Optional[str] = None
    prayer_themes: List[str] = []


class ReflectionAnalysisResponse(AnalysisResponse):
    primary_emotion: Optional[str] = None
    growth_indicators: List[str] = []


class AffirmationResponse(BaseModel):
    """Generated affirmation with verse"""
    affirmation: str
    verse_reference: Optional[str] = None
    verse_text: Optional[dict] = None  # {"ESV": "text", ...}
    type: str  # "spiritual" or "general"
    based_on_themes: List[str] = []
    generated_by: str


class DailyAffirmationsResponse(BaseModel):
    """Daily affirmations based on user preference"""
    date: str
    user_preference: str
    belief_type: Optional[str] = None
    spiritual: Optional[AffirmationResponse] = None
    general: Optional[AffirmationResponse] = None


class TextIssue(BaseModel):
    """Single grammar or spelling issue with offsets for UI underlines."""
    start: int
    end: int
    text: str
    message: str
    category: str
    suggestions: List[str] = []
    source: str
    rule_id: Optional[str] = None


class TextCheckResponse(BaseModel):
    """Text quality analysis result for editor integrations."""
    original_text: str
    language: Optional[str] = None
    issues: List[TextIssue] = []
    phrases: List[str] = []
    intents: List[str] = []
    issue_count: int = 0
    spelling_issue_count: int = 0
    grammar_issue_count: int = 0
    provider_status: dict = {}
    warnings: List[str] = []
