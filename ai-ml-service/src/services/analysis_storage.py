"""
Analysis Storage Service
Stores all analyses in MongoDB for learning
Location: ai-ml-service/src/services/analysis_storage.py
"""

from typing import List, Dict, Optional
from datetime import datetime

from src.core.database import mongodb


class AnalysisStorage:
    """
    Stores prayer/reflection analyses in database.
    This is the LEARNING mechanism.
    """
    
    async def store_prayer_analysis(
        self,
        user_id: str,
        prayer_id: Optional[str],
        prayer_text: str,
        themes: List[str],
        emotions: List[Dict],
        urgency: str,
        suggested_verses: List[Dict],
        llm_provider: str
    ):
        """Store prayer analysis for future reference"""
        
        db = mongodb.get_database()
        
        # Create theme signature for matching
        theme_sig = "+".join(sorted(themes))
        
        analysis_doc = {
            "user_id": user_id,
            "prayer_id": prayer_id,
            "prayer_text": prayer_text[:500],  # Store snippet
            "prayer_themes": themes,
            "emotions": emotions,
            "urgency": urgency,
            "suggested_verses": [
                {
                    "reference": v["reference"],
                    "relevance_score": v.get("relevance_score", 0.8),
                    "source": v.get("source", "llm")
                }
                for v in suggested_verses
            ],
            "llm_provider": llm_provider,
            "theme_signature": theme_sig,
            "created_at": datetime.utcnow()
        }
        
        await db.prayer_analysis.insert_one(analysis_doc)
        
        # Update verse usage statistics
        for verse in suggested_verses:
            await self._update_verse_stats(
                verse["reference"],
                themes,
                [e["emotion"] for e in emotions]
            )
    
    async def store_reflection_analysis(
        self,
        user_id: str,
        reflection_id: Optional[str],
        reflection_text: str,
        themes: List[str],
        emotions: List[Dict],
        primary_emotion: str,
        growth_indicators: List[str],
        suggested_verses: List[Dict],
        llm_provider: str
    ):
        """Store reflection analysis"""
        
        db = mongodb.get_database()
        theme_sig = "+".join(sorted(themes))
        
        analysis_doc = {
            "user_id": user_id,
            "reflection_id": reflection_id,
            "reflection_text": reflection_text[:500],
            "themes": themes,
            "emotions": emotions,
            "primary_emotion": primary_emotion,
            "growth_indicators": growth_indicators,
            "suggested_verses": [
                {
                    "reference": v["reference"],
                    "relevance_score": v.get("relevance_score", 0.8),
                    "source": v.get("source", "llm")
                }
                for v in suggested_verses
            ],
            "llm_provider": llm_provider,
            "theme_signature": theme_sig,
            "created_at": datetime.utcnow()
        }
        
        await db.reflection_analysis.insert_one(analysis_doc)
        
        for verse in suggested_verses:
            await self._update_verse_stats(
                verse["reference"],
                themes,
                [e["emotion"] for e in emotions]
            )
    
    async def _update_verse_stats(
        self,
        verse_reference: str,
        themes: List[str],
        emotions: List[str]
    ):
        """Update verse suggestion statistics"""
        
        db = mongodb.get_database()
        
        # Increment usage counter
        await db.verse_suggestions_history.update_one(
            {"verse_reference": verse_reference},
            {
                "$inc": {"times_suggested": 1},
                "$set": {"last_suggested": datetime.utcnow()},
                "$addToSet": {
                    "common_themes": {"$each": themes},
                    "common_emotions": {"$each": emotions}
                }
            },
            upsert=True
        )

    async def store_sermon_analysis(
        self,
        user_id: str,
        sermon_id: Optional[str],
        sermon_title: Optional[str],
        sermon_text: str,
        themes: List[str],
        emotions: List[Dict],
        sentiment_score: Optional[float],
        suggested_verses: List[Dict],
        llm_provider: str
    ):
        """Store sermon analysis for future learning"""
        db = mongodb.get_database()
        theme_sig = "+".join(sorted(themes))

        analysis_doc = {
            "user_id": user_id,
            "sermon_id": sermon_id,
            "sermon_title": sermon_title,
            "sermon_text": sermon_text[:500],
            "themes": themes,
            "emotions": emotions,
            "sentiment_score": sentiment_score,
            "suggested_verses": [
                {
                    "reference": v["reference"],
                    "relevance_score": v.get("relevance_score", 0.8),
                    "source": v.get("source", "llm")
                }
                for v in suggested_verses
            ],
            "llm_provider": llm_provider,
            "theme_signature": theme_sig,
            "created_at": datetime.utcnow()
        }

        await db.sermon_analysis.insert_one(analysis_doc)

        for verse in suggested_verses:
            await self._update_verse_stats(
                verse["reference"],
                themes,
                [e["emotion"] for e in emotions]
            )


# Export instance
analysis_storage = AnalysisStorage()