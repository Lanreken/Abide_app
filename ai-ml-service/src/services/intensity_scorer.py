"""
Intensity Scoring Service
Detects intensity modifiers: "very sad" vs "a bit sad"
Location: ai-ml-service/src/services/intensity_scorer.py
"""

import re
from typing import Dict


class IntensityScorer:
    """Adjusts emotion confidence based on intensity modifiers"""
    
    INTENSIFIERS = {
        "extremely": 2.0,
        "very": 1.5,
        "so": 1.5,
        "really": 1.4,
        "incredibly": 2.0,
        "absolutely": 1.8,
        "completely": 1.7,
        "totally": 1.6,
        "utterly": 1.9,
        "deeply": 1.6,
        "profoundly": 1.8,
        "quite": 1.2,
        "rather": 1.2,
        "fairly": 1.1,
        "pretty": 1.3,
        "a bit": 0.6,
        "a little": 0.6,
        "slightly": 0.5,
        "somewhat": 0.7,
        "kind of": 0.7,
        "sort of": 0.7,
        "mildly": 0.6,
        "barely": 0.4,
        "hardly": 0.3,
    }
    
    INTENSE_WORDS = {
        "devastated": 1.9,
        "ecstatic": 1.9,
        "furious": 1.9,
        "terrified": 1.9,
        "elated": 1.7,
        "distraught": 1.8,
        "overwhelmed": 1.7,
        "crushed": 1.8,
    }
    
    def score_intensity(self, text: str, emotion: str, base_confidence: float) -> float:
        """Adjust confidence score based on intensity modifiers"""
        
        text_lower = text.lower()
        multiplier = 1.0
        
        # Check for intensifiers
        for intensifier, mult in self.INTENSIFIERS.items():
            pattern = rf"\b{intensifier}\s+\w*\s*\w*\s*{emotion}\b"
            if re.search(pattern, text_lower):
                multiplier = max(multiplier, mult)
        
        # Check if emotion word is inherently intense
        if emotion in self.INTENSE_WORDS:
            multiplier = max(multiplier, self.INTENSE_WORDS[emotion])
        
        adjusted = base_confidence * multiplier
        return min(1.0, max(0.0, adjusted))


# Export instance
intensity_scorer = IntensityScorer()