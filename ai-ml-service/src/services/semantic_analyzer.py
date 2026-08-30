"""
Semantic Analyzer Service
Location: ai-ml-service/src/services/semantic_analyzer.py
"""

from typing import Dict, List


class SemanticAnalyzer:
    """Lightweight semantic emotion extraction for AI/ML service."""

    def __init__(self):
        self.emotion_patterns = {
            "joy": ["happy", "joy", "delight", "thankful", "grateful", "blessed", "peaceful", "content"],
            "sadness": ["sad", "alone", "hurt", "grief", "broken", "lost", "lonely", "pain"],
            "fear": ["afraid", "fear", "scared", "worried", "anxious", "uneasy", "concerned", "afraid"],
            "anger": ["angry", "furious", "mad", "resentful", "frustrated", "irritated", "annoyed"],
            "hope": ["hope", "trust", "believe", "faith", "expect", "confident", "secure"],
            "gratitude": ["thank", "thanks", "grateful", "thanks be", "bless", "blessed"],
            "peace": ["peace", "calm", "quiet", "serene", "still", "steady"],
            "love": ["love", "cherish", "care", "fond", "compassion", "kindness"],
            "despair": ["lost", "hopeless", "despair", "broken", "sorrow", "depressed"],
        }

    def detect_semantic_emotions(self, text: str) -> List[Dict[str, float]]:
        """Return semantic emotion candidates from the text."""
        if not text:
            return []

        text_lower = text.lower()
        emotion_scores = {}

        for emotion, keywords in self.emotion_patterns.items():
            score = 0
            for keyword in keywords:
                if keyword in text_lower:
                    score += 1
            if score > 0:
                emotion_scores[emotion] = min(1.0, score / len(keywords) + 0.1)

        sorted_emotions = sorted(emotion_scores.items(), key=lambda item: item[1], reverse=True)
        return [
            {"emotion": emotion, "confidence": round(confidence, 2)}
            for emotion, confidence in sorted_emotions[:5]
        ]


semantic_analyzer = SemanticAnalyzer()
