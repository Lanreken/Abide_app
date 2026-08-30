"""
Emotion-based scripture mapping for Phase 1.
This keeps reflection verse suggestions simple, safe, and rule-based.
"""

from random import shuffle
from typing import List, Dict

EMOTION_VERSE_POOLS = {
    "anxious": [
        "Philippians 4:6-7",
        "Matthew 6:34",
        "Isaiah 41:10",
        "Psalm 94:19"
    ],
    "sad": [
        "Psalm 34:18",
        "Matthew 11:28",
        "Lamentations 3:31-33",
        "Revelation 21:4"
    ],
    "tired": [
        "Isaiah 40:29-31",
        "Matthew 11:28-30",
        "Psalm 127:2",
        "Exodus 33:14"
    ],
    "joyful": [
        "Psalm 118:24",
        "Philippians 4:4",
        "James 1:17",
        "Psalm 16:11"
    ],
    "hopeful": [
        "Jeremiah 29:11",
        "Romans 15:13",
        "Proverbs 3:5-6",
        "Hebrews 10:23"
    ],
    "unsure": [
        "Psalm 32:8",
        "Proverbs 16:9",
        "John 14:27",
        "Psalm 143:8"
    ]
}


class EmotionVerseMapper:
    """Simple rule-based scripture selection for reflection emotion."""

    def get_scripture_for_emotions(
        self,
        selected_emotions: List[str],
        max_verses: int = 3
    ) -> List[Dict]:
        """Return 1-3 verses for the first recognized selected emotion."""
        if not selected_emotions:
            return []

        normalized = [str(e).strip().lower() for e in selected_emotions if e]
        for emotion in normalized:
            if emotion in EMOTION_VERSE_POOLS:
                pool = EMOTION_VERSE_POOLS[emotion].copy()
                shuffle(pool)
                chosen = pool[:1]
                if len(pool) > 1 and max_verses > 1:
                    chosen += pool[1:max_verses]
                return [
                    {
                        "reference": ref,
                        "versions": {},
                        "source": "emotion_mapping"
                    }
                    for ref in chosen
                ]

        return []


emotion_verse_mapper = EmotionVerseMapper()
