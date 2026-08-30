"""
Analysis API Endpoints - CORRECTED VERSION
Location: ai-ml-service/src/api/analyze.py
"""

from fastapi import APIRouter, HTTPException, Query
from typing import Optional, Dict

from src.models.analysis import (
    PrayerAnalysisRequest,
    ReflectionAnalysisRequest,
    SermonAnalysisRequest,
    AffirmationGenerationRequest,
    TextCheckRequest,
)

# ✅ CORRECT IMPORT - Use the enhanced analyzer, not basic one
from src.services.enhanced_text_analyzer import enhanced_text_analyzer
from src.services.affirmation_generator import affirmation_generator
from src.services.text_check_service import text_check_service

router = APIRouter(prefix="/api/analyze", tags=["Analysis"])


@router.post("/prayer")
async def analyze_prayer(
    request: PrayerAnalysisRequest,
    user_id: str = Query(..., description="User ID"),
    prayer_id: Optional[str] = Query(None, description="Prayer ID if already created")
):
    """
    Complete prayer analysis with dynamic verse suggestions.
    """
    try:
        result = await enhanced_text_analyzer.analyze_prayer(
            text=request.text,
            user_id=user_id,
            prayer_id=prayer_id
        )
        return result
    except Exception as e:
        print(f"❌ Prayer analysis error: {e}")
        raise HTTPException(status_code=500, detail=f"Prayer analysis failed: {str(e)}")


@router.post("/reflection")
async def analyze_reflection(
    request: ReflectionAnalysisRequest,
    user_id: str = Query(..., description="User ID"),
    reflection_id: Optional[str] = Query(None, description="Reflection ID if already created")
):
    """
    Complete reflection analysis with dynamic verse suggestions.
    """
    try:
        result = await enhanced_text_analyzer.analyze_reflection(
            text=request.text,
            user_id=user_id,
            reflection_id=reflection_id,
            user_selected_emotions=request.emotions or []
        )
        return result
    except Exception as e:
        print(f"❌ Reflection analysis error: {e}")
        raise HTTPException(status_code=500, detail=f"Reflection analysis failed: {str(e)}")


@router.post("/sermon")
async def analyze_sermon(
    request: SermonAnalysisRequest,
    user_id: str = Query(..., description="User ID"),
    sermon_id: Optional[str] = Query(None, description="Sermon ID if already created")
):
    """
    Complete sermon analysis with dynamic verse suggestions.
    """
    try:
        result = await enhanced_text_analyzer.analyze_sermon(
            text=request.text,
            user_id=user_id,
            sermon_id=sermon_id,
            title=request.title,
            preacher=request.preacher,
            church=request.church,
        )
        return result
    except Exception as e:
        print(f"❌ Sermon analysis error: {e}")
        raise HTTPException(status_code=500, detail=f"Sermon analysis failed: {str(e)}")


@router.post("/text/check")
async def check_text(request: TextCheckRequest):
    """
    Check text for grammar, spelling, and content signals.
    """
    try:
        return text_check_service.check_text(
            text=request.text,
            include_phrases=request.include_phrases,
            include_intents=request.include_intents
        )
    except Exception as e:
        print(f"❌ Text check error: {e}")
        raise HTTPException(status_code=500, detail=f"Text check failed: {str(e)}")


@router.post("/affirmations/generate")
async def generate_affirmations(request: AffirmationGenerationRequest):
    """Generate a personalized daily affirmation using profile and season context."""
    try:
        return await affirmation_generator.generate_daily_affirmations(
            user_id=request.user_id,
            preference=request.preference,
            profile=request.profile or {},
            seasons=request.seasons,
            force_regenerate=request.force_regenerate
        )
    except Exception as e:
        print(f"❌ Affirmation generation error: {e}")
        raise HTTPException(status_code=500, detail=f"Affirmation generation failed: {str(e)}")


@router.get("/cache-stats")
async def get_cache_statistics():
    """Cache and learning statistics"""
    from src.core.redis import redis_manager
    from src.core.database import mongodb
    
    db = mongodb.get_database()
    
    # Pattern learning
    pattern_keys = await redis_manager.client.keys("pattern:*")
    pattern_count = len(pattern_keys) if pattern_keys else 0
    
    # Cached analyses
    cache_keys = await redis_manager.client.keys("cache:exact:*")
    cached_count = len(cache_keys) if cache_keys else 0
    
    # Database learning
    prayer_analyses = await db.prayer_analysis.count_documents({})
    reflection_analyses = await db.reflection_analysis.count_documents({})
    verse_stats = await db.verse_suggestions_history.count_documents({})
    
    return {
        "cache": {
            "patterns_learned": pattern_count,
            "cached_analyses": cached_count
        },
        "database": {
            "prayer_analyses_stored": prayer_analyses,
            "reflection_analyses_stored": reflection_analyses,
            "unique_verses_tracked": verse_stats
        },
        "system_status": "Learning and improving with every use"
    }
