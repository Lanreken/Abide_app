"""
Enhanced Text Analyzer - Updated for Dynamic System
Location: ai-ml-service/src/services/enhanced_text_analyzer.py
"""

import time
from typing import Dict, List, Optional

from src.services.text_analyzer import text_analyzer
from src.services.vocabulary_expander import vocabulary_expander
from src.services.semantic_analyzer import semantic_analyzer
from src.services.negation_handler import negation_handler
from src.services.intensity_scorer import intensity_scorer
from src.services.intelligent_cache import intelligent_cache
from src.services.llm_integrations import llm_integrations
from src.services.dynamic_verse_suggester import dynamic_verse_suggester
from src.services.emotion_verse_mapper import emotion_verse_mapper
from src.services.analysis_storage import analysis_storage
from src.models.analysis import EmotionScore


class EnhancedTextAnalyzer:
    """
    Complete analysis pipeline with dynamic verse suggestions.
    NOW: Stores all analyses in DB for learning.
    """
    
    def __init__(self):
        self.confidence_threshold = 0.6
    
    async def analyze_prayer(
        self,
        text: str,
        user_id: str,
        prayer_id: Optional[str] = None
    ) -> Dict:
        """
        Complete prayer analysis with dynamic verses.
        Stores result in database for future learning.
        """
        
        start_time = time.time()
        
        # Check cache
        cached_result = await intelligent_cache.get_cached_analysis(text)
        if cached_result and cached_result.get("confidence", 0) >= self.confidence_threshold:
            # Still get fresh verses (personalized)
            if cached_result.get("themes"):
                verses = await dynamic_verse_suggester.suggest_for_prayer(
                    prayer_text=text,
                    themes=cached_result["themes"],
                    emotions=[e["emotion"] for e in cached_result.get("emotions", [])],
                    urgency=cached_result.get("urgency", "normal"),
                    user_id=user_id
                )
                cached_result["bible_verses"] = verses
            
            cached_result["cache_hit"] = True
            cached_result["processing_time_ms"] = (time.time() - start_time) * 1000
            return cached_result
        
        # Expand vocabulary
        expanded_text = await vocabulary_expander.expand_text(text)
        
        # Run rule-based analysis
        rule_result = text_analyzer.analyze(expanded_text)
        
        # Semantic emotions
        semantic_emotions = semantic_analyzer.detect_semantic_emotions(text)
        
        # Merge emotions
        all_emotions = self._merge_emotions(rule_result["emotions"], semantic_emotions)
        
        # Handle negations
        emotion_words = [e.emotion for e in all_emotions]
        filtered_emotions = negation_handler.filter_negated_emotions(emotion_words, text)
        all_emotions = [e for e in all_emotions if e.emotion in filtered_emotions]
        
        # Adjust intensity
        for emotion in all_emotions:
            adjusted = intensity_scorer.score_intensity(text, emotion.emotion, emotion.confidence)
            emotion.confidence = adjusted
        
        all_emotions.sort(key=lambda x: x.confidence, reverse=True)
        
        # Calculate confidence
        avg_confidence = sum(e.confidence for e in all_emotions[:3]) / 3 if all_emotions else 0
        
        # Determine if LLM needed
        needs_llm = (
            avg_confidence < self.confidence_threshold or
            len(rule_result["themes"]) == 0 or
            len(text.split()) > 100
        )
        
        llm_result = None
        if needs_llm:
            llm_result = await llm_integrations.analyze_with_fallback(
                text, "prayer", prefer_provider="gemini"
            )
        
        # Merge results
        final_result = self._merge_results(rule_result, all_emotions, llm_result, text)
        
        # Get dynamic verses (NEW: from LLM + DB check)
        verses = await dynamic_verse_suggester.suggest_for_prayer(
            prayer_text=text,
            themes=final_result["themes"],
            emotions=[e["emotion"] for e in final_result["emotions"]],
            urgency=final_result.get("urgency", "normal"),
            user_id=user_id
        )
        final_result["bible_verses"] = verses
        
        # Store in cache
        provider = llm_result["provider"] if llm_result else "rules"
        await intelligent_cache.store_analysis(text, final_result, provider)
        
        # STORE IN DATABASE FOR LEARNING (NEW)
        await analysis_storage.store_prayer_analysis(
            user_id=user_id,
            prayer_id=prayer_id,
            prayer_text=text,
            themes=final_result["themes"],
            emotions=final_result["emotions"],
            urgency=final_result.get("urgency", "normal"),
            suggested_verses=verses,
            llm_provider=provider
        )
        
        # Metadata
        final_result["processing_time_ms"] = (time.time() - start_time) * 1000
        final_result["cache_hit"] = False
        final_result["llm_used"] = needs_llm
        final_result["provider"] = provider
        
        return final_result
    
    async def analyze_reflection(
        self,
        text: str,
        user_id: str,
        reflection_id: Optional[str] = None,
        user_selected_emotions: List[str] = []
    ) -> Dict:
        """
        Complete reflection analysis with dynamic verses.
        Different verse logic than prayers.
        """
        
        start_time = time.time()
        
        # Check cache
        cached_result = await intelligent_cache.get_cached_analysis(text)
        if cached_result and cached_result.get("confidence", 0) >= self.confidence_threshold:
            if cached_result.get("themes"):
                if user_selected_emotions:
                    verses = emotion_verse_mapper.get_scripture_for_emotions(
                        selected_emotions=user_selected_emotions,
                        max_verses=3
                    )
                else:
                    verses = await dynamic_verse_suggester.suggest_for_reflection(
                        reflection_text=text,
                        themes=cached_result["themes"],
                        emotions=[e["emotion"] for e in cached_result.get("emotions", [])],
                        primary_emotion=cached_result.get("primary_emotion", "peaceful"),
                        growth_indicators=cached_result.get("growth_indicators", []),
                        user_id=user_id
                    )
                cached_result["bible_verses"] = verses
            
            cached_result["cache_hit"] = True
            cached_result["processing_time_ms"] = (time.time() - start_time) * 1000
            return cached_result
        
        # Expand vocabulary
        expanded_text = await vocabulary_expander.expand_text(text)
        
        # Rule-based analysis
        rule_result = text_analyzer.analyze(expanded_text)
        
        # Semantic emotions
        semantic_emotions = semantic_analyzer.detect_semantic_emotions(text)
        
        # Merge with user-selected emotions
        all_emotions = self._merge_emotions(rule_result["emotions"], semantic_emotions)
        
        if user_selected_emotions:
            for emotion in all_emotions:
                if emotion.emotion in user_selected_emotions:
                    emotion.confidence = min(1.0, emotion.confidence + 0.2)
        
        # Negations
        emotion_words = [e.emotion for e in all_emotions]
        filtered_emotions = negation_handler.filter_negated_emotions(emotion_words, text)
        all_emotions = [e for e in all_emotions if e.emotion in filtered_emotions]
        
        # Intensity
        for emotion in all_emotions:
            adjusted = intensity_scorer.score_intensity(text, emotion.emotion, emotion.confidence)
            emotion.confidence = adjusted
        
        all_emotions.sort(key=lambda x: x.confidence, reverse=True)
        
        # LLM check
        avg_confidence = sum(e.confidence for e in all_emotions[:3]) / 3 if all_emotions else 0
        needs_llm = avg_confidence < self.confidence_threshold or len(rule_result["themes"]) == 0
        
        llm_result = None
        if needs_llm:
            llm_result = await llm_integrations.analyze_with_fallback(
                text, "reflection", prefer_provider="gemini"
            )
        
        # Merge
        final_result = self._merge_results(rule_result, all_emotions, llm_result, text)
        
        # Primary emotion
        if all_emotions:
            final_result["primary_emotion"] = all_emotions[0].emotion
        
        # Growth indicators
        final_result["growth_indicators"] = self._detect_growth_indicators(text)
        
        # Get dynamic verses (DIFFERENT LOGIC for reflections)
        if user_selected_emotions:
            verses = emotion_verse_mapper.get_scripture_for_emotions(
                selected_emotions=user_selected_emotions,
                max_verses=3
            )
        else:
            verses = await dynamic_verse_suggester.suggest_for_reflection(
                reflection_text=text,
                themes=final_result["themes"],
                emotions=[e["emotion"] for e in final_result["emotions"]],
                primary_emotion=final_result.get("primary_emotion", "peaceful"),
                growth_indicators=final_result["growth_indicators"],
                user_id=user_id
            )
        final_result["bible_verses"] = verses
        
        # Store in cache
        provider = llm_result["provider"] if llm_result else "rules"
        await intelligent_cache.store_analysis(text, final_result, provider)
        
        # STORE IN DATABASE FOR LEARNING (NEW)
        await analysis_storage.store_reflection_analysis(
            user_id=user_id,
            reflection_id=reflection_id,
            reflection_text=text,
            themes=final_result["themes"],
            emotions=final_result["emotions"],
            primary_emotion=final_result.get("primary_emotion", "peaceful"),
            growth_indicators=final_result["growth_indicators"],
            suggested_verses=verses,
            llm_provider=provider
        )
        
        # Metadata
        final_result["processing_time_ms"] = (time.time() - start_time) * 1000
        final_result["cache_hit"] = False
        final_result["llm_used"] = needs_llm
        final_result["provider"] = provider
        
        return final_result

    async def analyze_sermon(
        self,
        text: str,
        user_id: str,
        sermon_id: Optional[str] = None,
        title: Optional[str] = None,
        preacher: Optional[str] = None,
        church: Optional[str] = None,
    ) -> Dict:
        """
        Sermon analysis with AI and tailored verse suggestions.
        """
        start_time = time.time()

        cached_result = await intelligent_cache.get_cached_analysis(text)
        if cached_result and cached_result.get("confidence", 0) >= self.confidence_threshold:
            if cached_result.get("themes"):
                verses = await dynamic_verse_suggester.suggest_for_sermon(
                    sermon_text=text,
                    themes=cached_result["themes"],
                    emotions=[e["emotion"] for e in cached_result.get("emotions", [])],
                    user_id=user_id,
                    title=title,
                    preacher=preacher,
                    church=church,
                )
                cached_result["bible_verses"] = verses

            cached_result["cache_hit"] = True
            cached_result["processing_time_ms"] = (time.time() - start_time) * 1000
            return cached_result

        expanded_text = await vocabulary_expander.expand_text(text)
        rule_result = text_analyzer.analyze(expanded_text)
        semantic_emotions = semantic_analyzer.detect_semantic_emotions(text)

        all_emotions = self._merge_emotions(rule_result["emotions"], semantic_emotions)
        emotion_words = [e.emotion for e in all_emotions]
        filtered_emotions = negation_handler.filter_negated_emotions(emotion_words, text)
        all_emotions = [e for e in all_emotions if e.emotion in filtered_emotions]

        for emotion in all_emotions:
            adjusted = intensity_scorer.score_intensity(text, emotion.emotion, emotion.confidence)
            emotion.confidence = adjusted

        all_emotions.sort(key=lambda x: x.confidence, reverse=True)
        avg_confidence = sum(e.confidence for e in all_emotions[:3]) / 3 if all_emotions else 0
        needs_llm = avg_confidence < self.confidence_threshold or len(rule_result["themes"]) == 0

        llm_result = None
        if needs_llm:
            llm_result = await llm_integrations.analyze_with_fallback(
                text, "sermon", prefer_provider="gemini"
            )

        final_result = self._merge_results(rule_result, all_emotions, llm_result, text)
        final_result["sermon_title"] = title
        final_result["preacher"] = preacher
        final_result["church"] = church

        verses = await dynamic_verse_suggester.suggest_for_sermon(
            sermon_text=text,
            themes=final_result["themes"],
            emotions=[e["emotion"] for e in final_result["emotions"]],
            user_id=user_id,
            title=title,
            preacher=preacher,
            church=church,
        )
        final_result["bible_verses"] = verses

        provider = llm_result["provider"] if llm_result else "rules"
        await intelligent_cache.store_analysis(text, final_result, provider)

        await analysis_storage.store_sermon_analysis(
            user_id=user_id,
            sermon_id=sermon_id,
            sermon_title=title,
            sermon_text=text,
            themes=final_result["themes"],
            emotions=final_result["emotions"],
            sentiment_score=final_result.get("sentiment"),
            suggested_verses=verses,
            llm_provider=provider,
        )

        final_result["processing_time_ms"] = (time.time() - start_time) * 1000
        final_result["cache_hit"] = False
        final_result["llm_used"] = needs_llm
        final_result["provider"] = provider

        return final_result

    def _merge_emotions(self, rule_emotions, semantic_emotions):
        """Merge emotions from multiple sources"""
        emotion_map = {}
        for emotion in rule_emotions:
            emotion_map[emotion.emotion] = emotion.confidence
        for sem_emo in semantic_emotions:
            emotion = sem_emo["emotion"]
            confidence = sem_emo["confidence"]
            if emotion in emotion_map:
                emotion_map[emotion] = max(emotion_map[emotion], confidence)
            else:
                emotion_map[emotion] = confidence
        merged = [
            EmotionScore(emotion=emotion, confidence=round(conf, 2))
            for emotion, conf in emotion_map.items()
        ]
        merged.sort(key=lambda x: x.confidence, reverse=True)
        return merged[:5]
    
    def _merge_results(self, rule_result, emotions, llm_result, text):
        """Merge rule + LLM"""
        if not llm_result:
            return {
                "sentiment": rule_result["sentiment"],
                "emotions": [{"emotion": e.emotion, "confidence": e.confidence} for e in emotions[:3]],
                "themes": rule_result["themes"],
                "word_count": rule_result["word_count"],
                "complexity_score": rule_result.get("complexity_score", 50),
                "intention": self._detect_intention(text),
                "urgency": self._detect_urgency(text),
            }
        
        llm_analysis = llm_result.get("analysis", {})
        all_themes = list(set(rule_result["themes"] + llm_analysis.get("themes", [])))
        llm_emotions = llm_analysis.get("emotions", [])
        if llm_emotions and isinstance(llm_emotions, list):
            final_emotions = llm_emotions[:3]
        else:
            final_emotions = [{"emotion": e.emotion, "confidence": e.confidence} for e in emotions[:3]]
        
        return {
            "sentiment": rule_result["sentiment"],
            "emotions": final_emotions,
            "themes": all_themes[:5],
            "word_count": rule_result["word_count"],
            "complexity_score": rule_result.get("complexity_score", 50),
            "intention": llm_analysis.get("intention", self._detect_intention(text)),
            "urgency": llm_analysis.get("urgency", self._detect_urgency(text)),
            "explanation": llm_analysis.get("explanation", "")
        }
    
    def _detect_intention(self, text):
        text_lower = text.lower()
        if any(w in text_lower for w in ["thank", "grateful", "praise", "bless"]):
            return "thanksgiving"
        elif any(w in text_lower for w in ["forgive", "sorry", "repent", "confess"]):
            return "confession"
        elif any(w in text_lower for w in ["help", "heal", "protect", "guide", "provide"]):
            return "intercession"
        elif any(w in text_lower for w in ["worship", "glorify", "honor", "adore"]):
            return "worship"
        else:
            return "petition"
    
    def _detect_urgency(self, text):
        text_lower = text.lower()
        if any(w in text_lower for w in ["urgent", "emergency", "immediately", "crisis", "desperate", "now"]):
            return "urgent"
        elif any(w in text_lower for w in ["soon", "quickly", "asap", "please help"]):
            return "high"
        else:
            return "normal"
    
    def _detect_growth_indicators(self, text):
        indicators = []
        text_lower = text.lower()
        growth_patterns = {
            "self-awareness": ["realize", "understand", "learned", "noticed", "aware", "recognize"],
            "gratitude": ["grateful", "thankful", "appreciate", "blessed", "fortunate"],
            "emotional_regulation": ["calm", "controlled", "managed", "processed", "handled"],
            "faith_growth": ["faith", "trust", "believe", "grow", "stronger", "deeper"],
            "self-compassion": ["forgive myself", "grace", "kind to myself", "patient with myself"],
            "perspective_shift": ["see now", "realize that", "understand why", "perspective"],
            "prayer_consistency": ["daily", "regularly", "habit", "consistent", "routine"],
        }
        for indicator, keywords in growth_patterns.items():
            if any(word in text_lower for word in keywords):
                indicators.append(indicator)
        return indicators[:5]


enhanced_text_analyzer = EnhancedTextAnalyzer()