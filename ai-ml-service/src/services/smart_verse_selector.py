"""
Smart Verse Selector
Personalized verse selection with rotation and friend awareness
Location: ai-ml-service/src/services/smart_verse_selector.py
"""

from typing import List, Optional, Dict
from datetime import datetime
import random

from src.core.redis import redis_manager
from src.services.verse_library_builder import verse_library_builder
from src.services.bible_api_service import bible_api_service
from src.services.llm_integrations import llm_integrations


class SmartVerseSelector:
    """
    Intelligent verse selection system.
    Features:
    - Never repeats to same user (30 days)
    - Avoids showing same verses to friends
    - LLM contextual suggestions
    - Popularity tracking (prefers rare verses)
    - Multi-version support
    """
    
    async def select_verses(
        self,
        user_id: str,
        themes: List[str],
        emotions: List[str],
        urgency: str = "normal",
        prayer_text: Optional[str] = None,
        friend_ids: List[str] = [],
        count: int = 3
    ) -> List[Dict]:
        """
        Select personalized verses for user.
        
        Returns list of:
        {
            "reference": "Psalm 23:1",
            "versions": {
                "ESV": "text...",
                "KJV": "text...",
                "NIV": "text..."
            },
            "metadata": {...},
            "source": "library" | "llm"
        }
        """
        
        selected_verses = []
        
        # STEP 1: Get LLM suggestions if prayer text provided (contextual)
        llm_verses = []
        if prayer_text and len(prayer_text) > 50:
            llm_verses = await self._get_llm_verse_suggestions(prayer_text, count)
        
        # STEP 2: Get theme-based verse pool from library
        library_verses = await self._get_verse_pool_from_themes(themes)
        
        # STEP 3: Combine and deduplicate
        all_candidate_verses = list(set(llm_verses + library_verses))
        
        if not all_candidate_verses:
            # Fallback to default comfort verses
            all_candidate_verses = [
                "Psalm 23:1",
                "John 14:27",
                "Philippians 4:6-7",
                "Isaiah 41:10",
                "Romans 8:28"
            ]
        
        # STEP 4: Filter out verses user has seen recently
        user_history = await self._get_user_verse_history(user_id)
        available_verses = [v for v in all_candidate_verses if v not in user_history]
        
        # STEP 5: Filter out verses friends have seen recently
        if friend_ids:
            friend_verses = await self._get_friends_verse_history(friend_ids)
            available_verses = [v for v in available_verses if v not in friend_verses]
        
        # If all verses filtered out, reset and use less-seen verses
        if not available_verses:
            available_verses = all_candidate_verses[:10]  # Use top 10
        
        # STEP 6: Score verses by relevance + rarity
        scored_verses = await self._score_verses(
            available_verses,
            themes,
            emotions,
            urgency
        )
        
        # STEP 7: Select top verses
        scored_verses.sort(key=lambda x: x[1], reverse=True)
        top_verses = [v[0] for v in scored_verses[:count]]
        
        # STEP 8: Fetch verse text in multiple versions
        for reference in top_verses:
            verse_data = await self._get_verse_with_versions(reference)
            if verse_data:
                selected_verses.append(verse_data)
        
        # STEP 9: Record verses shown to user
        await self._record_verses_shown(user_id, top_verses)
        
        # STEP 10: Increment popularity counters
        await self._increment_verse_popularity(top_verses)
        
        return selected_verses
    
    async def _get_llm_verse_suggestions(
        self,
        prayer_text: str,
        count: int = 3
    ) -> List[str]:
        """Ask LLM to suggest contextually relevant verses"""
        
        prompt = f"""Based on this prayer, suggest {count} Bible verses that would be most comforting and relevant.

Prayer: "{prayer_text[:500]}"

Return ONLY a JSON array of verse references like: ["Psalm 23:1", "John 14:27", "Romans 8:28"]

Consider:
- The specific situation mentioned
- The emotional tone
- What would bring the most comfort

Return ONLY the JSON array, nothing else."""
        
        try:
            # Use Gemini (best for theology)
            result = await llm_integrations.call_gemini(prompt, "prayer")
            
            if result and result.get("analysis"):
                # Parse verse list from LLM response
                import json
                verses = result["analysis"]
                
                if isinstance(verses, list):
                    return verses[:count]
                elif isinstance(verses, str):
                    # Try parsing as JSON string
                    parsed = json.loads(verses)
                    if isinstance(parsed, list):
                        return parsed[:count]
            
            return []
        
        except Exception as e:
            print(f"LLM verse suggestion error: {e}")
            return []
    
    async def _get_verse_pool_from_themes(self, themes: List[str]) -> List[str]:
        """Get all verses matching any of the themes"""
        
        all_verses = set()
        
        for theme in themes:
            verses = await verse_library_builder.get_verses_by_theme(theme)
            all_verses.update(verses)
        
        return list(all_verses)
    
    async def _get_user_verse_history(self, user_id: str) -> List[str]:
        """Get verses user has seen in last 30 days"""
        
        history_key = f"verse_history:{user_id}"
        verses = await redis_manager.client.smembers(history_key)
        return list(verses) if verses else []
    
    async def _get_friends_verse_history(self, friend_ids: List[str]) -> List[str]:
        """Get verses any friend has seen recently"""
        
        friend_verses = set()
        
        for friend_id in friend_ids[:10]:  # Limit to 10 friends for performance
            verses = await self._get_user_verse_history(friend_id)
            friend_verses.update(verses)
        
        return list(friend_verses)
    
    async def _score_verses(
        self,
        verses: List[str],
        themes: List[str],
        emotions: List[str],
        urgency: str
    ) -> List[tuple]:
        """Score verses by relevance and rarity"""
        
        scored = []
        
        for verse in verses:
            score = 0.0
            
            # Get verse metadata
            metadata = await verse_library_builder.get_verse_metadata(verse)
            
            if not metadata:
                scored.append((verse, 0.0))
                continue
            
            # Theme match (3 points per match)
            theme_matches = sum(1 for t in themes if t in metadata.get("themes", []))
            score += theme_matches * 3
            
            # Emotion match (2 points per match)
            emotion_matches = sum(1 for e in emotions if e in metadata.get("emotions", []))
            score += emotion_matches * 2
            
            # Urgency match
            if urgency == "urgent" and metadata.get("intensity") == "strong":
                score += 2
            
            # Popularity penalty (prefer rare verses)
            popularity = await self._get_verse_popularity(verse)
            score -= (popularity / 1000)  # Slight penalty for overused
            
            # Testament preference (slight boost for New Testament in certain contexts)
            if metadata.get("testament") == "new" and "hope" in themes:
                score += 0.5
            
            scored.append((verse, score))
        
        return scored
    
    async def _get_verse_popularity(self, reference: str) -> int:
        """Get how many times verse has been suggested"""
        
        pop_key = f"verse_popularity:{reference}"
        count = await redis_manager.client.get(pop_key)
        return int(count) if count else 0
    
    async def _get_verse_with_versions(self, reference: str) -> Optional[Dict]:
        """Fetch verse in multiple versions"""
        
        # Get metadata
        metadata = await verse_library_builder.get_verse_metadata(reference)
        
        # Fetch in multiple versions
        versions = await bible_api_service.get_multiple_versions(
            reference,
            versions=["ESV", "KJV", "WEB"]
        )
        
        if not versions:
            return None
        
        return {
            "reference": reference,
            "versions": versions,
            "metadata": metadata,
            "source": "library"
        }
    
    async def _record_verses_shown(self, user_id: str, verses: List[str]):
        """Record that user saw these verses (30-day history)"""
        
        history_key = f"verse_history:{user_id}"
        
        # Add to set
        if verses:
            await redis_manager.client.sadd(history_key, *verses)
            # Set 30-day expiry
            await redis_manager.client.expire(history_key, 86400 * 30)
    
    async def _increment_verse_popularity(self, verses: List[str]):
        """Increment popularity counter for verses"""
        
        for verse in verses:
            pop_key = f"verse_popularity:{verse}"
            await redis_manager.client.incr(pop_key)


# Export instance
smart_verse_selector = SmartVerseSelector()