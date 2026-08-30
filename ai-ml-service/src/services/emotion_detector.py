"""
Emotion Detection Service
Detects 10 emotions with confidence scores
Location: ai-ml-service/src/services/emotion_detector.py
"""

from typing import List, Dict
import re
from src.models.analysis import EmotionScore


class EmotionDetector:
    """
    Rule-based emotion detection for 10 spiritual/emotional states.
    Uses keyword matching + pattern detection.
    """
    
    # Emotion keyword dictionaries with weights
    EMOTION_KEYWORDS = {
        "joyful": {
            "primary": ["joyful", "joy", "happy", "happiness", "excited", "delighted", "cheerful"],
            "secondary": ["celebrate", "celebration", "wonderful", "amazing", "blessed", "overjoyed"],
            "patterns": [r"\b(so|very|really) happy\b", r"feel(s)? great", r"smile", r"laugh"]
        },
        "hopeful": {
            "primary": ["hope", "hopeful", "optimistic", "positive", "encouraged", "faith"],
            "secondary": ["trust", "believe", "confident", "looking forward", "anticipate"],
            "patterns": [r"things will", r"God will", r"better days", r"light ahead"]
        },
        "peaceful": {
            "primary": ["peace", "peaceful", "calm", "serene", "tranquil", "rest"],
            "secondary": ["quiet", "still", "settled", "relaxed", "content"],
            "patterns": [r"feel(s)? calm", r"at peace", r"inner peace", r"rest in"]
        },
        "grateful": {
            "primary": ["grateful", "thankful", "blessed", "appreciate", "gratitude", "thanks"],
            "secondary": ["thank you", "blessing", "fortunate", "privileged"],
            "patterns": [r"thank (you|God|the Lord)", r"I('m| am) blessed", r"so grateful"]
        },
        "anxious": {
            "primary": ["anxious", "anxiety", "worried", "worry", "nervous", "stress", "stressed"],
            "secondary": ["fear", "afraid", "scared", "uncertain", "overwhelmed"],
            "patterns": [r"can't stop", r"don't know", r"what if", r"worried about"]
        },
        "sad": {
            "primary": ["sad", "sadness", "depressed", "down", "sorrow", "grief", "crying"],
            "secondary": ["hurt", "pain", "heartbroken", "lonely", "empty", "lost"],
            "patterns": [r"feel(s)? sad", r"can't stop crying", r"breaks my heart"]
        },
        "angry": {
            "primary": ["angry", "anger", "mad", "furious", "frustrated", "irritated"],
            "secondary": ["annoyed", "upset", "rage", "resentment", "bitter"],
            "patterns": [r"so angry", r"makes me mad", r"fed up", r"can't stand"]
        },
        "confused": {
            "primary": ["confused", "confusion", "lost", "uncertain", "unclear", "puzzled"],
            "secondary": ["don't understand", "mixed up", "conflicted", "torn"],
            "patterns": [r"don't know", r"not sure", r"what (should|do) I", r"which way"]
        },
        "tired": {
            "primary": ["tired", "exhausted", "weary", "drained", "fatigue", "worn out"],
            "secondary": ["burnout", "spent", "depleted", "weak", "heavy"],
            "patterns": [r"so tired", r"can't anymore", r"no energy", r"barely"]
        },
        "unsure": {
            "primary": ["unsure", "uncertain", "doubt", "questioning", "hesitant"],
            "secondary": ["maybe", "perhaps", "wondering", "not confident"],
            "patterns": [r"I('m| am) not sure", r"don't know if", r"is this", r"should I"]
        }
    }
    
    def detect(self, text: str, top_k: int = 3) -> List[EmotionScore]:
        """
        Detect emotions in text.
        Returns top K emotions with confidence scores.
        """
        text_lower = text.lower()
        emotion_scores = {}
        
        for emotion, keywords in self.EMOTION_KEYWORDS.items():
            score = 0.0
            
            # Primary keywords (high weight)
            for word in keywords["primary"]:
                if word in text_lower:
                    score += 0.4
            
            # Secondary keywords (medium weight)
            for word in keywords["secondary"]:
                if word in text_lower:
                    score += 0.2
            
            # Pattern matching (bonus)
            for pattern in keywords["patterns"]:
                if re.search(pattern, text_lower):
                    score += 0.3
            
            # Normalize to 0-1 range (cap at 1.0)
            emotion_scores[emotion] = min(score, 1.0)
        
        # Sort by score and return top K
        sorted_emotions = sorted(
            emotion_scores.items(),
            key=lambda x: x[1],
            reverse=True
        )
        
        # Filter out emotions with zero confidence
        detected = [
            EmotionScore(emotion=emotion, confidence=round(confidence, 2))
            for emotion, confidence in sorted_emotions[:top_k]
            if confidence > 0.0
        ]
        
        # If no emotions detected, return neutral state
        if not detected:
            detected = [EmotionScore(emotion="peaceful", confidence=0.3)]
        
        return detected


# Export instance
emotion_detector = EmotionDetector()