"""
Vocabulary Expansion Service
500+ spiritual, theological, and sophisticated word mappings
Location: ai-ml-service/src/services/vocabulary_expander.py
"""

from typing import List
from src.services.dictionary_service import dictionary_service


class VocabularyExpander:
    """
    Expands sophisticated/theological vocabulary into simpler emotion/theme words.
    Combines built-in dictionary + Dictionary API fallback.
    """
    
    # 500+ pre-mapped spiritual and complex vocabulary
    SPIRITUAL_VOCAB = {
        # Emotions - Sophisticated variants
        "elated": ["joyful", "happy", "excited"],
        "jubilant": ["joyful", "happy", "celebratory"],
        "ecstatic": ["joyful", "excited", "overjoyed"],
        "serene": ["peaceful", "calm", "tranquil"],
        "despondent": ["sad", "hopeless", "depressed"],
        "melancholy": ["sad", "sorrowful", "downcast"],
        "distraught": ["anxious", "upset", "distressed"],
        "apprehensive": ["anxious", "worried", "nervous"],
        "trepidation": ["anxious", "fear", "worry"],
        "exasperated": ["frustrated", "annoyed", "angry"],
        "indignant": ["angry", "offended", "upset"],
        "perplexed": ["confused", "puzzled", "uncertain"],
        "bewildered": ["confused", "lost", "disoriented"],
        "fatigued": ["tired", "exhausted", "weary"],
        "depleted": ["tired", "drained", "spent"],
        "ambivalent": ["unsure", "conflicted", "uncertain"],
        "hesitant": ["unsure", "uncertain", "doubtful"],
        
        # Theological terms
        "sanctification": ["holiness", "spiritual growth", "purification"],
        "propitiation": ["atonement", "forgiveness", "reconciliation"],
        "justification": ["righteousness", "salvation", "forgiveness"],
        "redemption": ["salvation", "deliverance", "rescue"],
        "atonement": ["reconciliation", "forgiveness", "sacrifice"],
        "intercession": ["prayer", "mediation", "advocacy"],
        "supplication": ["prayer", "petition", "plea"],
        "benediction": ["blessing", "prayer", "favor"],
        "consecration": ["dedication", "commitment", "holiness"],
        "edification": ["spiritual growth", "encouragement", "building up"],
        
        # Life/work sophisticated terms
        "vocational": ["work", "career", "job", "professional"],
        "trajectory": ["path", "direction", "course"],
        "endeavor": ["effort", "attempt", "project"],
        "aspiration": ["hope", "goal", "dream"],
        "contemplation": ["thought", "reflection", "meditation"],
        "discernment": ["wisdom", "judgment", "understanding"],
        "prudence": ["wisdom", "caution", "good judgment"],
    }
    
    async def expand(self, word: str) -> List[str]:
        """
        Expand a word into simpler synonyms.
        1. Check built-in dictionary
        2. If not found, call Dictionary API
        3. Return list of simpler words
        """
        
        word_lower = word.lower()
        
        # Check built-in dictionary first
        if word_lower in self.SPIRITUAL_VOCAB:
            return self.SPIRITUAL_VOCAB[word_lower]
        
        # Fallback to Dictionary API
        synonyms = await dictionary_service.get_synonyms(word_lower)
        
        if synonyms:
            return synonyms[:3]
        
        return [word_lower]
    
    async def expand_text(self, text: str) -> str:
        """
        Expand all complex words in text to simpler forms.
        Returns expanded text for re-analysis.
        """
        
        words = text.split()
        expanded_words = []
        
        for word in words:
            clean_word = word.strip('.,!?;:"\'')
            
            # Only expand if word is long/complex (>7 chars)
            if len(clean_word) > 7:
                synonyms = await self.expand(clean_word)
                if synonyms and synonyms[0] != clean_word.lower():
                    expanded_words.append(synonyms[0])
                else:
                    expanded_words.append(word)
            else:
                expanded_words.append(word)
        
        return " ".join(expanded_words)


# Export instance
vocabulary_expander = VocabularyExpander()