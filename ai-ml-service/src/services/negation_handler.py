"""
Negation Detection Service
Handles "not sad", "no longer worried", etc.
Location: ai-ml-service/src/services/negation_handler.py
"""

import spacy
from typing import List, Set
import re


class NegationHandler:
    """
    Detects negations and removes negated emotions/themes.
    Uses spaCy dependency parsing.
    """
    
    def __init__(self):
        self.nlp = spacy.load("en_core_web_sm")
        
        self.negation_words = {
            "not", "no", "never", "neither", "nor", "none",
            "nobody", "nothing", "nowhere", "n't", "hardly",
            "scarcely", "barely"
        }
    
    def detect_negations(self, text: str) -> List[dict]:
        """Detect negated words in text"""
        
        doc = self.nlp(text)
        negations = []
        
        for token in doc:
            if token.dep_ == "neg" or token.text.lower() in self.negation_words:
                target = token.head
                negations.append({
                    "negation": token.text,
                    "target": target.text.lower(),
                    "full_phrase": f"{token.text} {target.text}"
                })
        
        return negations
    
    def filter_negated_emotions(self, emotions: List[str], text: str) -> List[str]:
        """Remove emotions that are negated"""
        
        negations = self.detect_negations(text)
        negated_words = {n["target"] for n in negations}
        
        filtered = []
        for emotion in emotions:
            if emotion.lower() not in negated_words:
                filtered.append(emotion)
        
        return filtered


# Export instance
negation_handler = NegationHandler()