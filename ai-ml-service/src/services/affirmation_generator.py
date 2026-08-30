"""
Affirmation Generation Service
Generates personalized spiritual and general affirmations
Location: ai-ml-service/src/services/affirmation_generator.py
"""

from typing import Dict, Optional
from datetime import datetime, timedelta
import json
from collections import Counter

from bson import ObjectId

from src.core.database import mongodb
from src.core.redis import redis_manager
from src.services.llm_integrations import llm_integrations
from src.services.bible_api_service import bible_api_service
from src.services.text_intent_extractor import text_intent_extractor


class AffirmationGenerator:
    """
    Generates two types of affirmations:
    1. Spiritual (with Bible verse or God-focused language)
    2. General (secular, no religious content)
    """

    async def generate_daily_affirmations(
        self,
        user_id: str,
        preference: str = "both",  # "both", "spiritual", "general"
        profile: Optional[dict] = None,
        seasons: Optional[list[str]] = None,
        force_regenerate: bool = False
    ) -> Dict:
        """
        Generate daily affirmations based on user preference, onboarding profile, and life seasons.
        """
        today = datetime.utcnow().strftime("%Y-%m-%d")

        if not force_regenerate:
            cached = await self._get_cached_affirmations(user_id, today)
            if cached:
                return cached

        profile_data = await self._get_user_profile(user_id)
        profile_data = {**profile_data, **(profile or {})}

        if seasons:
            profile_data["seasons"] = seasons

        preference = profile_data.get("affirmation_preference", preference)
        belief_type = str(profile_data.get("belief_type", "")).lower()

        if belief_type in ["general", "secular", "none"] and preference in ["both", "spiritual"]:
            preference = "general"

        if preference not in ["both", "spiritual", "general"]:
            preference = "both"

        user_data = await self._get_user_recent_data(user_id)
        season_style = self._build_season_style(profile_data)

        result = {
            "date": today,
            "user_preference": preference,
            "belief_type": belief_type or "unknown",
            "season_style": season_style
        }

        if preference in ["both", "spiritual"]:
            result["spiritual"] = await self._generate_spiritual_affirmation(
                user_data,
                profile_data,
                season_style
            )

        if preference in ["both", "general"]:
            result["general"] = await self._generate_general_affirmation(
                user_data,
                profile_data,
                season_style
            )

        await self._cache_affirmations(user_id, today, result)
        await self._store_generated_affirmations(user_id, result)

        return result

    async def _get_user_profile(self, user_id: str) -> Dict:
        """Read user onboarding preferences from MongoDB."""
        db = mongodb.get_database()
        query = {"_id": user_id}
        try:
            if ObjectId.is_valid(user_id):
                query = {"_id": ObjectId(user_id)}
        except Exception:
            query = {"_id": user_id}

        user = await db.users.find_one(query)
        if not user:
            return {}

        preferences = user.get("preferences", {}) or {}
        if user.get("affirmation_preference"):
            preferences["affirmation_preference"] = user["affirmation_preference"]
        return preferences

    async def _get_user_recent_data(self, user_id: str) -> Dict:
        """Get user data - HANDLES EMPTY CASE"""
        db = mongodb.get_database()
        seven_days_ago = datetime.utcnow() - timedelta(days=7)

        prayers = await db.prayers.find({
            "user_id": user_id,
            "is_deleted": False,
            "created_at": {"$gte": seven_days_ago}
        }).to_list(length=20)

        reflections = await db.reflections.find({
            "user_id": user_id,
            "is_deleted": False,
            "created_at": {"$gte": seven_days_ago}
        }).to_list(length=20)

        sermons = await db.sermons.find({
            "user_id": user_id,
            "is_deleted": False,
            "created_at": {"$gte": seven_days_ago}
        }).to_list(length=10)

        all_themes = []
        all_emotions = []

        for prayer in prayers:
            all_themes.extend(prayer.get("themes", []))

        for refl in reflections:
            all_themes.extend(refl.get("themes", []))
            all_emotions.extend(refl.get("emotions", []))

        for sermon in sermons:
            all_themes.extend(sermon.get("themes", []))

        theme_counts = Counter(all_themes)
        emotion_counts = Counter(all_emotions)

        top_themes = [t for t, _ in theme_counts.most_common(5)] if theme_counts else ["faith", "hope", "growth"]
        top_emotions = [e for e, _ in emotion_counts.most_common(3)] if emotion_counts else ["peaceful", "hopeful"]

        return {
            "top_themes": top_themes,
            "top_emotions": top_emotions,
            "prayer_count": len(prayers),
            "reflection_count": len(reflections),
            "sermon_count": len(sermons),
            "has_data": len(prayers) > 0 or len(reflections) > 0 or len(sermons) > 0
        }

    async def _generate_spiritual_affirmation(
        self,
        user_data: Dict,
        profile: Dict,
        season_style: Dict[str, str]
    ) -> Dict:
        """Generate Christian or God-centered affirmation."""
        themes = user_data.get("top_themes", [])
        emotions = self._merge_profile_emotions(
            user_data.get("top_emotions", []),
            profile.get("current_mood")
        )
        issue = profile.get("issue_description") or profile.get("major_need") or "a personal challenge"
        goal = profile.get("goal_description") or "to grow and find peace"
        spiritual_pref = str(profile.get("spiritual_preference", "bible")).lower()
        belief_type = str(profile.get("belief_type", "christian")).lower()
        church_attendance = str(profile.get("church_attendance", "unspecified")).lower()
        seasons = profile.get("seasons", []) or []

        if not themes:
            themes = ["faith", "hope", "trust"]

        intent_keywords = text_intent_extractor.extract_intents(issue)
        use_scripture = spiritual_pref in [
            "bible",
            "scripture",
            "verses",
            "bible_verses",
            "scripture_verses"
        ] or belief_type == "christian"
        if season_style["scripture_preference"] == "none":
            use_scripture = False
        if belief_type == "spiritual" and spiritual_pref in ["god_language", "soft"]:
            use_scripture = False

        prompt = f"""Create a personalized encouragement for someone based on their recent spiritual journey.

Seasons: {', '.join(seasons) if seasons else 'not specified'}
Recent themes: {', '.join(themes)}
Recent emotions: {', '.join(emotions) if emotions else 'peaceful, hopeful'}
Belief profile: {belief_type}
Spiritual preference: {spiritual_pref}
Church attendance: {church_attendance}
Season tone: {season_style['tone']}
English context: {season_style['english_context']}
Grammar style: {season_style['grammar']}
Issue: {issue}
Goal: {goal}
Intent keywords: {', '.join(intent_keywords) if intent_keywords else 'none'}

Requirements:
1. Write 1-2 encouraging sentences
2. Use \"you/your\" (personal)
3. Address the user's issue and goal
4. Use a tone that is {season_style['tone']}
5. {('Include ONE relevant Bible verse reference at the end.' if use_scripture else 'Do not include a Bible verse reference; focus on heartfelt encouragement.')}
6. Keep the message direct and uplifting

Format as JSON:
{{
  \"affirmation\": \"Your encouraging text here...\",
  \"verse_reference\": { '"Philippians 4:13"' if use_scripture else 'null' }
}}

Return ONLY valid JSON, no markdown.
"""

        try:
            result = await llm_integrations.call_gemini(prompt, "prayer")
            if result and result.get("analysis"):
                response_text = str(result["analysis"])
                if "```" in response_text:
                    response_text = response_text.split("```")[1]
                    if response_text.startswith("json"):
                        response_text = response_text[4:]
                data = json.loads(response_text.strip())

                verse_ref = data.get("verse_reference")
                verse_text = None
                if verse_ref:
                    verse_text = await bible_api_service.get_multiple_versions(
                        verse_ref,
                        versions=["ESV", "NIV", "MSG"]
                    )

                return {
                    "affirmation": data.get("affirmation", ""),
                    "verse_reference": verse_ref,
                    "verse_text": verse_text,
                    "type": "spiritual",
                    "based_on_themes": themes,
                    "generated_by": "gemini"
                }
        except Exception as e:
            print(f"Spiritual affirmation generation error: {e}")

        fallback_verse = "Jeremiah 29:11" if use_scripture else None
        fallback_text = await bible_api_service.get_multiple_versions(fallback_verse) if fallback_verse else None
        return {
            "affirmation": "God is with you today. Trust in His care and strength as you move forward.",
            "verse_reference": fallback_verse,
            "verse_text": fallback_text,
            "type": "spiritual",
            "based_on_themes": themes,
            "generated_by": "fallback"
        }

    async def _generate_general_affirmation(
        self,
        user_data: Dict,
        profile: Dict,
        season_style: Dict[str, str]
    ) -> Dict:
        """Generate secular affirmation (no religious content)."""
        themes = user_data.get("top_themes", [])
        emotions = self._merge_profile_emotions(
            user_data.get("top_emotions", []),
            profile.get("current_mood")
        )
        issue = profile.get("issue_description") or profile.get("major_need") or "a personal challenge"
        goal = profile.get("goal_description") or "to grow and move forward"

        secular_themes = [
            t for t in themes
            if t not in ["prayer", "faith", "worship", "salvation", "grace"]
        ]
        if not secular_themes:
            secular_themes = ["growth", "strength", "confidence"]

        seasons = profile.get("seasons", []) or []

        prompt = f"""Create a secular, encouraging affirmation for someone based on their recent experiences.

Seasons: {', '.join(seasons) if seasons else 'not specified'}
Recent themes: {', '.join(secular_themes)}
Recent emotions: {', '.join(emotions) if emotions else 'calm, hopeful'}
Season tone: {season_style['tone']}
English context: {season_style['english_context']}
Grammar style: {season_style['grammar']}
Issue: {issue}
Goal: {goal}

Requirements:
1. NO religious language
2. NO Bible verses or mentions of God
3. 1-2 sentences of encouragement
4. Use \"you/your\" (personal)
5. Positive, affirming, motivating
6. Address the user's issue, goal, and emotions
7. Match the style and tone described above

Format as JSON:
{{
  \"affirmation\": \"Your encouraging text here...\"
}}

Return ONLY valid JSON, no markdown.
"""

        try:
            result = await llm_integrations.call_groq(prompt, "reflection")
            if result and result.get("analysis"):
                response_text = str(result["analysis"])
                if "```" in response_text:
                    response_text = response_text.split("```")[1]
                    if response_text.startswith("json"):
                        response_text = response_text[4:]
                data = json.loads(response_text.strip())
                return {
                    "affirmation": data.get("affirmation", ""),
                    "verse_reference": None,
                    "verse_text": None,
                    "type": "general",
                    "based_on_themes": secular_themes,
                    "generated_by": "groq"
                }
        except Exception as e:
            print(f"General affirmation generation error: {e}")

        return {
            "affirmation": "You are capable, resilient, and worthy. Today brings new opportunities for growth.",
            "verse_reference": None,
            "verse_text": None,
            "type": "general",
            "based_on_themes": secular_themes,
            "generated_by": "fallback"
        }

    def _merge_profile_emotions(self, recent_emotions, current_mood) -> list[str]:
        """Blend onboarding mood with recent detected emotions without duplicates."""
        merged = []

        for emotion in recent_emotions or []:
            normalized = str(emotion).strip().lower()
            if normalized and normalized not in merged:
                merged.append(normalized)

        if isinstance(current_mood, list):
            mood_values = current_mood
        elif isinstance(current_mood, str):
            mood_values = [part.strip() for part in current_mood.split(",")]
        else:
            mood_values = []

        for mood in mood_values:
            normalized = str(mood).strip().lower()
            if normalized and normalized not in merged:
                merged.append(normalized)

        return merged

    def _build_season_style(self, profile: Dict) -> Dict[str, str]:
        """Derive affirmation tone, grammar, and scripture guidance from selected life seasons."""
        seasons = profile.get("seasons") or []
        if isinstance(seasons, str):
            seasons = [seasons]

        normalized = [s.strip().lower() for s in seasons if isinstance(s, str) and s.strip()]
        style = {
            "tone": "hopeful and encouraging",
            "grammar": "clear and gentle",
            "english_context": "modern devotional and conversational",
            "faith_style": "christian",
            "scripture_preference": "moderate",
            "noted_seasons": ", ".join(normalized[:3]) if normalized else ""
        }

        if not normalized:
            return style

        faith_labels = {"mature believer", "growing in faith", "new believer", "believer", "spiritual"}
        struggle_labels = {"difficult season", "doubt", "confused", "lost", "grieving", "anxious", "burnout"}
        exploration_labels = {"exploring faith", "curious", "seeking faith", "open to belief", "spiritual seeker"}

        if any(label in normalized for label in struggle_labels):
            style["tone"] = "compassionate and steady"
            style["grammar"] = "gentle and reassuring"
            style["english_context"] = "supportive encouragement"
            style["scripture_preference"] = "supportive"

        if any(label in normalized for label in {"new believer"}):
            style["tone"] = "reassuring and welcoming"
            style["grammar"] = "simple and clear"
            style["english_context"] = "warm devotional"
            style["scripture_preference"] = "introductory"

        if any(label in normalized for label in {"mature believer", "growing in faith"}):
            style["tone"] = "confident and rooted"
            style["grammar"] = "thoughtful and steady"
            style["english_context"] = "reflective devotional"
            style["scripture_preference"] = "scripture-rich"

        if any(label in normalized for label in exploration_labels):
            style["tone"] = "curious and gentle"
            style["grammar"] = "open and inviting"
            style["english_context"] = "spiritual but non-dogmatic"
            style["faith_style"] = "spiritual"
            style["scripture_preference"] = "optional"

        belief_type = str(profile.get("belief_type", "")).lower()
        if belief_type in ["general", "secular", "none"]:
            style["faith_style"] = "neutral"
            style["scripture_preference"] = "none"
            style["tone"] = "encouraging and grounded"
            style["english_context"] = "direct and uplifting"

        if len(normalized) >= 3 and any(label in normalized for label in struggle_labels):
            style["tone"] = "compassionate, steady, and hopeful"
            style["grammar"] = "warm and supportive"

        return style

    async def _get_cached_affirmations(
        self,
        user_id: str,
        date: str
    ) -> Optional[Dict]:
        """Check if affirmations already generated today"""
        cache_key = f"affirmations:{user_id}:{date}"
        return await redis_manager.get(cache_key)

    async def _cache_affirmations(
        self,
        user_id: str,
        date: str,
        affirmations: Dict
    ):
        """Cache affirmations for 24 hours"""
        cache_key = f"affirmations:{user_id}:{date}"
        await redis_manager.set(cache_key, affirmations, ttl_seconds=86400)

    async def _store_generated_affirmations(
        self,
        user_id: str,
        affirmations: Dict
    ):
        """Store in MongoDB for history"""
        db = mongodb.get_database()

        doc = {
            "user_id": user_id,
            "date": affirmations["date"],
            "preference": affirmations["user_preference"],
            "spiritual": affirmations.get("spiritual"),
            "general": affirmations.get("general"),
            "viewed": False,
            "created_at": datetime.utcnow()
        }

        await db.generated_affirmations.insert_one(doc)


# Export instance
affirmation_generator = AffirmationGenerator()
