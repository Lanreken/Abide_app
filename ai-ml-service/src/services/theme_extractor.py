"""
Theme Extraction Service
Detects spiritual and life themes in text
Location: ai-ml-service/src/services/theme_extractor.py
"""

from typing import List, Set
import re


class ThemeExtractor:
    """Extract spiritual and life themes from text"""
    
    # Theme keyword mappings
    THEME_KEYWORDS = {
        # Spiritual themes
        "faith": ["faith", "believe", "trust", "belief"],
        "prayer": ["pray", "prayer", "praying", "intercede"],
        "worship": ["worship", "praise", "glorify", "honor", "adore"],
        "gratitude": ["grateful", "thankful", "thanks", "appreciate", "blessing"],
        "hope": ["hope", "hopeful", "optimism", "encouraged"],
        "peace": ["peace", "peaceful", "calm", "rest", "tranquil"],
        "love": ["love", "loved", "loving", "beloved"],
        "forgiveness": ["forgive", "forgiveness", "mercy", "pardon"],
        "guidance": ["guide", "guidance", "direction", "lead", "path"],
        "strength": ["strength", "strong", "power", "courage", "brave"],
        
        # Life circumstances
        "healing": ["heal", "healing", "health", "recovery", "cure", "sick", "illness"],
        "family": ["family", "mother", "father", "parent", "child", "children", "son", "daughter"],
        "relationship": ["relationship", "friend", "friendship", "marriage", "spouse"],
        "work": ["work", "job", "career", "employment", "business"],
        "finances": ["money", "financial", "finance", "debt", "provision", "income"],
        "grief": ["grief", "loss", "death", "died", "mourn", "sorrow"],
        "provision": ["provide", "provision", "supply", "need", "resources"],
        "protection": ["protect", "protection", "safe", "safety", "guard"],
        "wisdom": ["wisdom", "wise", "discernment", "understanding"],
        "salvation": ["salvation", "saved", "eternal", "heaven", "redemption"],
    }
    
    def extract(self, text: str, max_themes: int = 5) -> List[str]:
        """
        Extract themes from text.
        Returns list of detected themes (max 5 by default).
        """
        text_lower = text.lower()
        detected_themes = set()
        
        for theme, keywords in self.THEME_KEYWORDS.items():
            for keyword in keywords:
                # Use word boundary to avoid partial matches
                pattern = r'\b' + re.escape(keyword) + r'\b'
                if re.search(pattern, text_lower):
                    detected_themes.add(theme)
                    break  # One match per theme is enough
        
        return list(detected_themes)[:max_themes]


# Export instance
theme_extractor = ThemeExtractor()