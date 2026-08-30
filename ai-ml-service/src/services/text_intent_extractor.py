"""
Text intent extractor for onboarding and free-text issue detection.
Location: ai-ml-service/src/services/text_intent_extractor.py
"""

import re
from typing import List


class TextIntentExtractor:
    """Extracts common life and work intents from user text."""

    INTENT_KEYWORDS = {
        "job": ["job", "work", "career", "employment", "hire", "hired", "interview", "resume"],
        "income": ["income", "money", "salary", "paycheck", "earnings", "financial", "finance", "debt", "bills", "pay"],
        "provision": ["provide", "provision", "supply", "need", "resources", "support", "help"],
        "health": ["health", "sick", "ill", "doctor", "wellness", "pain", "recover", "healing"],
        "relationship": ["relationship", "family", "marriage", "partner", "friend", "dating", "love"],
        "stress": ["stress", "stressed", "anxiety", "anxious", "pressure", "overwhelmed", "burnout"],
        "emotion": ["sad", "angry", "happy", "joyful", "hurt", "lonely", "frustrated", "hopeful"],
        "spiritual_growth": ["faith", "believe", "trust", "spiritual", "god", "church", "bible", "pray"],
        "study": ["study", "learn", "education", "school", "exam", "class", "grade"],
    }

    def extract_intents(self, text: str) -> List[str]:
        if not text:
            return []

        lower_text = text.lower()
        detected = []

        for intent, keywords in self.INTENT_KEYWORDS.items():
            for keyword in keywords:
                pattern = r"\b" + re.escape(keyword) + r"\b"
                if re.search(pattern, lower_text):
                    detected.append(intent)
                    break

        return detected


text_intent_extractor = TextIntentExtractor()
