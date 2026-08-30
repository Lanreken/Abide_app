"""
Core Text Analyzer
Combines all analysis services + linguistic stats
Location: ai-ml-service/src/services/text_analyzer.py
"""

from typing import Dict, List
import spacy
from textstat import textstat

from src.services.sentiment_analyzer import sentiment_analyzer  # ✅ CORRECT IMPORT
from src.services.emotion_detector import emotion_detector
from src.services.theme_extractor import theme_extractor
from src.models.analysis import SentimentScore


# Load spaCy English model
nlp = spacy.load("en_core_web_sm")


class TextAnalyzer:
    """
    Core text analysis engine.
    Provides linguistic statistics, sentiment, emotions, themes.
    """

    def analyze(self, text: str) -> Dict:
        """
        Run complete analysis on text.
        Returns dictionary with all analysis results.
        """

        # Basic stats
        word_count = len(text.split())
        sentence_count = len([s for s in text.split(".") if s.strip()])

        # Sentiment analysis (VADER) - ✅ FIXED
        sentiment = sentiment_analyzer.analyze(text)

        # Emotion detection (top 3)
        emotions = emotion_detector.detect(text, top_k=3)

        # Theme extraction
        themes = theme_extractor.extract(text, max_themes=5)

        # Text complexity (Flesch Reading Ease: 0-100, higher = easier)
        try:
            complexity = 100 - int(textstat.flesch_reading_ease(text))
            complexity = max(0, min(100, complexity))  # Clamp to 0-100
        except Exception:
            complexity = 50  # Default middle value

        # Linguistic analysis with spaCy
        doc = nlp(text[:1000])  # Limit to 1000 chars for performance

        pos_counts = {}
        for token in doc:
            pos = token.pos_
            pos_counts[pos] = pos_counts.get(pos, 0) + 1

        # Named entities
        entities = [{"text": ent.text, "label": ent.label_} for ent in doc.ents]

        return {
            "sentiment": sentiment,
            "emotions": emotions,
            "themes": themes,
            "word_count": word_count,
            "sentence_count": sentence_count,
            "complexity_score": complexity,
            "linguistic": {
                "pos_counts": pos_counts,
                "entities": entities[:5],  # Top 5 entities
            },
        }


# Export instance
text_analyzer = TextAnalyzer()