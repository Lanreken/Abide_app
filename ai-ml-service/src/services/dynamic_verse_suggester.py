"""
Dynamic Verse Suggestion Service
Uses LLM to suggest verses, checks DB for similar patterns
Location: ai-ml-service/src/services/dynamic_verse_suggester.py
"""

from typing import List, Optional, Dict
import json
from datetime import datetime, timedelta

from src.core.database import mongodb
from src.core.redis import redis_manager
from src.services.llm_integrations import llm_integrations
from src.services.bible_api_service import bible_api_service


class DynamicVerseSuggester:
    """
    Intelligent verse suggestion system.
    Flow: Check DB → Ask LLM → Fetch from Bible API → Store for learning
    """
    
    async def suggest_for_prayer(
        self,
        prayer_text: str,
        themes: List[str],
        emotions: List[str],
        urgency: str,
        user_id: str
    ) -> List[Dict]:
        """
        Suggest Bible verses for a prayer dynamically.
        """
        
        # STEP 1: Check if we've seen similar prayers
        db_verses = await self._get_verses_from_similar_prayers(
            themes, emotions, urgency, user_id
        )
        
        if db_verses and len(db_verses) >= 3:
            # We have enough from database!
            verses_with_text = await self._fetch_verse_texts(db_verses[:3])
            return self._format_results(verses_with_text, "database")
        
        # STEP 2: Ask LLM to suggest verse references
        llm_verses = await self._ask_llm_for_verses(
            text=prayer_text,
            themes=themes,
            emotions=emotions,
            urgency=urgency,
            analysis_type="prayer",
            count=5
        )
        
        if not llm_verses:
            # Fallback to popular verses for these themes
            llm_verses = await self._get_fallback_verses(themes, emotions)
        
        # STEP 3: Filter out verses user has already seen
        user_history = await self._get_user_verse_history(user_id)
        available_verses = [v for v in llm_verses if v not in user_history]
        
        if not available_verses:
            # User has seen all suggested verses - use less common ones
            available_verses = llm_verses[:3]
        
        # STEP 4: Fetch verse text in multiple versions
        final_verses = await self._fetch_verse_texts(available_verses[:3])
        
        # STEP 5: Record that user saw these verses
        await self._record_user_verse_history(user_id, [v for v, _ in final_verses])
        
        return self._format_results(final_verses, "llm")
    
    async def suggest_for_reflection(
        self,
        reflection_text: str,
        themes: List[str],
        emotions: List[str],
        primary_emotion: str,
        growth_indicators: List[str],
        user_id: str
    ) -> List[Dict]:
        """
        Suggest verses for reflection (different logic than prayers).
        Focus on growth, affirmation, encouragement.
        """
        
        # Check database for similar reflections
        db_verses = await self._get_verses_from_similar_reflections(
            themes, emotions, growth_indicators, user_id
        )
        
        if db_verses and len(db_verses) >= 3:
            verses_with_text = await self._fetch_verse_texts(db_verses[:3])
            return self._format_results(verses_with_text, "database")
        
        # Ask LLM with reflection-specific prompt
        llm_verses = await self._ask_llm_for_verses(
            text=reflection_text,
            themes=themes,
            emotions=emotions,
            urgency=None,
            analysis_type="reflection",
            count=3,
            growth_indicators=growth_indicators
        )
        
        if not llm_verses:
            llm_verses = await self._get_fallback_verses(themes, emotions)
        
        user_history = await self._get_user_verse_history(user_id)
        available_verses = [v for v in llm_verses if v not in user_history]
        
        if not available_verses:
            available_verses = llm_verses[:3]
        
        final_verses = await self._fetch_verse_texts(available_verses[:3])
        await self._record_user_verse_history(user_id, [v for v, _ in final_verses])
        
        return self._format_results(final_verses, "llm")

    async def suggest_for_sermon(
        self,
        sermon_text: str,
        themes: List[str],
        emotions: List[str],
        user_id: str,
        title: Optional[str] = None,
        preacher: Optional[str] = None,
        church: Optional[str] = None,
    ) -> List[Dict]:
        """
        Suggest verses for sermon notes.
        Sermons may require doctrine, encouragement, and application.
        """
        db_verses = await self._get_verses_from_similar_sermons(
            themes, emotions, user_id
        )
        
        if db_verses and len(db_verses) >= 3:
            verses_with_text = await self._fetch_verse_texts(db_verses[:3])
            return self._format_results(verses_with_text, "database")
        
        # Ask LLM with a sermon-specific prompt
        llm_verses = await self._ask_llm_for_verses(
            text=sermon_text,
            themes=themes,
            emotions=emotions,
            urgency=None,
            analysis_type="sermon",
            count=4
        )
        
        if not llm_verses:
            llm_verses = await self._get_fallback_verses(themes, emotions)
        
        user_history = await self._get_user_verse_history(user_id)
        available_verses = [v for v in llm_verses if v not in user_history]
        
        if not available_verses:
            available_verses = llm_verses[:3]
        
        final_verses = await self._fetch_verse_texts(available_verses[:3])
        await self._record_user_verse_history(user_id, [v for v, _ in final_verses])
        
        return self._format_results(final_verses, "llm")

    async def _get_verses_from_similar_sermons(
        self,
        themes: List[str],
        emotions: List[str],
        user_id: str
    ) -> List[str]:
        """Check database for verses used in similar sermons"""
        db = mongodb.get_database()
        theme_sig = "+".join(sorted(themes))

        similar_sermons = await db.sermons.find({
            "theme_signature": theme_sig,
            "user_id": {"$ne": user_id}
        }).sort("created_at", -1).limit(10).to_list(length=10)

        if not similar_sermons:
            return []

        verse_refs = []
        for sermon in similar_sermons:
            for verse_obj in sermon.get("bible_verses", []):
                if isinstance(verse_obj, dict):
                    reference = verse_obj.get("reference") or verse_obj.get("verse_reference")
                    if reference:
                        verse_refs.append(reference)
                elif isinstance(verse_obj, str):
                    verse_refs.append(verse_obj)

        seen = set()
        unique_verses = []
        for v in verse_refs:
            if v not in seen:
                seen.add(v)
                unique_verses.append(v)

        return unique_verses

    async def _get_verses_from_similar_prayers(
        self,
        themes: List[str],
        emotions: List[str],
        urgency: str,
        user_id: str
    ) -> List[str]:
        """Check database for verses used in similar prayers"""
        
        db = mongodb.get_database()
        
        # Create theme signature
        theme_sig = "+".join(sorted(themes))
        
        # Find similar prayers from OTHER users
        similar_prayers = await db.prayer_analysis.find({
            "theme_signature": theme_sig,
            "user_id": {"$ne": user_id}
        }).sort("created_at", -1).limit(10).to_list(length=10)
        
        if not similar_prayers:
            return []
        
        # Collect verse references
        verse_refs = []
        for prayer in similar_prayers:
            for verse_obj in prayer.get("suggested_verses", []):
                verse_refs.append(verse_obj["reference"])
        
        # Remove duplicates, keep order
        seen = set()
        unique_verses = []
        for v in verse_refs:
            if v not in seen:
                seen.add(v)
                unique_verses.append(v)
        
        return unique_verses
    
    async def _get_verses_from_similar_reflections(
        self,
        themes: List[str],
        emotions: List[str],
        growth_indicators: List[str],
        user_id: str
    ) -> List[str]:
        """Check database for verses used in similar reflections"""
        
        db = mongodb.get_database()
        theme_sig = "+".join(sorted(themes))
        
        similar_reflections = await db.reflection_analysis.find({
            "theme_signature": theme_sig,
            "user_id": {"$ne": user_id}
        }).sort("created_at", -1).limit(10).to_list(length=10)
        
        if not similar_reflections:
            return []
        
        verse_refs = []
        for refl in similar_reflections:
            for verse_obj in refl.get("suggested_verses", []):
                verse_refs.append(verse_obj["reference"])
        
        seen = set()
        unique_verses = []
        for v in verse_refs:
            if v not in seen:
                seen.add(v)
                unique_verses.append(v)
        
        return unique_verses
    
    async def _ask_llm_for_verses(
        self,
        text: str,
        themes: List[str],
        emotions: List[str],
        urgency: Optional[str],
        analysis_type: str,
        count: int = 5,
        growth_indicators: Optional[List[str]] = None
    ) -> List[str]:
        """Ask LLM to suggest verse REFERENCES (not text)"""
        
        if analysis_type == "prayer":
            prompt = f"""You are a biblical scholar. Based on this prayer, suggest {count} Bible verse REFERENCES (format: "Book Chapter:Verse") that would provide comfort, guidance, or encouragement.

Prayer: "{text[:500]}"

Context:
- Themes: {', '.join(themes)}
- Emotions: {', '.join(emotions)}
- Urgency: {urgency}

Requirements:
1. Suggest verses that directly address their specific situation
2. Mix of Old and New Testament
3. Consider the emotional state
4. Return ONLY verse references (e.g., "Psalm 23:1", "John 14:27")
5. {count} different verses
6. Format as JSON array

Return ONLY a JSON array: ["Psalm 23:1", "James 5:15", "Matthew 6:34"]
"""
        
        elif analysis_type == "sermon":
            prompt = f"""You are a biblical scholar. Based on this sermon outline, suggest {count} Bible verse REFERENCES that will support the teaching, application, and devotional reflection.

Sermon: "{text[:500]}"

Context:
- Themes: {', '.join(themes)}
- Emotions: {', '.join(emotions)}

Requirements:
1. Verses that support the main message
2. Help the listener apply the teaching to life
3. Mix of encouragement, clarity, and gospel truth
4. Return ONLY verse references
5. Format as JSON array

Return ONLY a JSON array: ["Matthew 6:33", "Philippians 4:6-7", "Hebrews 12:1-2"]
"""
        else:  # reflection
            prompt = f"""You are a biblical scholar. Based on this spiritual reflection, suggest {count} Bible verse REFERENCES that resonate with their experience and growth.

Reflection: "{text[:500]}"

Context:
- Themes: {', '.join(themes)}
- Emotions: {', '.join(emotions)}
- Growth signs: {', '.join(growth_indicators or [])}

Requirements:
1. Verses that affirm their spiritual journey
2. Encourage continued growth
3. Relate to their emotions/themes
4. Mix of encouragement and challenge
5. Return ONLY verse references
6. Format as JSON array

Return ONLY a JSON array: ["1 Thessalonians 5:18", "Romans 8:28", "James 1:2-4"]
"""
        
        try:
            # Use Gemini (best for theology)
            result = await llm_integrations.call_gemini(prompt, "prayer")
            
            if result and result.get("analysis"):
                # Try to parse as JSON
                response_text = str(result["analysis"])
                
                # Clean markdown if present
                if "```" in response_text:
                    response_text = response_text.split("```")[1]
                    if response_text.startswith("json"):
                        response_text = response_text[4:]
                
                verses = json.loads(response_text.strip())
                
                if isinstance(verses, list):
                    return verses[:count]
            
            return []
        
        except Exception as e:
            print(f"LLM verse suggestion error: {e}")
            return []
    
    async def _fetch_verse_texts(
        self,
        verse_references: List[str]
    ) -> List[tuple]:
        """
        Fetch verse text in multiple versions from Bible API.
        Returns: [(reference, {versions_dict}), ...]
        """
        
        results = []
        
        for ref in verse_references:
            # Get multiple versions
            versions = await bible_api_service.get_multiple_versions(
                ref,
                versions=["ESV", "NIV", "KJV", "MSG"]
            )
            
            if versions:
                results.append((ref, versions))
        
        return results
    
    async def _get_user_verse_history(self, user_id: str) -> List[str]:
        """Get verses user has seen in last 30 days"""
        history_key = f"verse_history:{user_id}"
        verses = await redis_manager.client.smembers(history_key)
        return list(verses) if verses else []
    
    async def _record_user_verse_history(
        self,
        user_id: str,
        verses: List[str]
    ):
        """Record verses shown to user (30-day expiry)"""
        if not verses:
            return
        
        history_key = f"verse_history:{user_id}"
        await redis_manager.client.sadd(history_key, *verses)
        await redis_manager.client.expire(history_key, 86400 * 30)
    
    async def _get_fallback_verses(
        self,
        themes: List[str],
        emotions: List[str]
    ) -> List[str]:
        """Emergency fallback verses based on themes"""
        
        fallback_map = {
            "healing": ["James 5:15", "Psalm 147:3", "Jeremiah 17:14"],
            "anxiety": ["Philippians 4:6-7", "1 Peter 5:7", "Matthew 6:34"],
            "peace": ["John 14:27", "Philippians 4:7", "Isaiah 26:3"],
            "gratitude": ["1 Thessalonians 5:18", "Psalm 100:4", "Colossians 3:15"],
            "strength": ["Philippians 4:13", "Isaiah 40:31", "2 Corinthians 12:9"],
            "guidance": ["Proverbs 3:5-6", "Psalm 32:8", "James 1:5"],
            "provision": ["Philippians 4:19", "Matthew 6:33", "Psalm 37:25"],
            "hope": ["Jeremiah 29:11", "Romans 15:13", "Psalm 42:11"],
        }
        
        verses = []
        for theme in themes:
            if theme in fallback_map:
                verses.extend(fallback_map[theme])
        
        # Default if no themes match
        if not verses:
            verses = ["Psalm 23:1", "John 14:27", "Romans 8:28"]
        
        return list(set(verses))[:5]
    
    def _format_results(
        self,
        verses_with_text: List[tuple],
        source: str
    ) -> List[Dict]:
        """Format final results for API response"""
        
        results = []
        for ref, versions in verses_with_text:
            results.append({
                "reference": ref,
                "versions": versions,
                "source": source
            })
        
        return results


# Export instance
dynamic_verse_suggester = DynamicVerseSuggester()