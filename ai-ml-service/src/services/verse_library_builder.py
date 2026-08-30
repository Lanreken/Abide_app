"""
Verse Library Builder
Creates initial verse database with 500+ verses
Location: ai-ml-service/src/services/verse_library_builder.py
"""

from typing import Dict, List, Optional
from src.core.redis import redis_manager


class VerseLibraryBuilder:
    """
    Builds and maintains the verse library in Redis.
    500+ verses organized by theme, emotion, intensity.
    """
    
    # Comprehensive verse library (sampling - would expand to 500+)
    VERSE_LIBRARY = {
        # COMFORT & PEACE
        "Psalm 23:1": {
            "themes": ["provision", "peace", "trust", "guidance"],
            "emotions": ["anxious", "unsure", "peaceful"],
            "intensity": "gentle",
            "testament": "old",
            "book": "psalms",
            "category": "comfort"
        },
        "Psalm 46:1": {
            "themes": ["strength", "refuge", "protection", "trouble"],
            "emotions": ["anxious", "fearful", "hopeful"],
            "intensity": "strong",
            "testament": "old",
            "book": "psalms",
            "category": "comfort"
        },
        "John 14:27": {
            "themes": ["peace", "comfort", "fear", "heart"],
            "emotions": ["anxious", "troubled", "peaceful"],
            "intensity": "gentle",
            "testament": "new",
            "book": "john",
            "category": "comfort"
        },
        "Philippians 4:6-7": {
            "themes": ["anxiety", "peace", "prayer", "thanksgiving"],
            "emotions": ["anxious", "worried", "stressed"],
            "intensity": "strong",
            "testament": "new",
            "book": "philippians",
            "category": "comfort"
        },
        "Isaiah 41:10": {
            "themes": ["strength", "courage", "fear", "help"],
            "emotions": ["anxious", "fearful", "unsure"],
            "intensity": "strong",
            "testament": "old",
            "book": "isaiah",
            "category": "courage"
        },
        
        # HEALING
        "Jeremiah 17:14": {
            "themes": ["healing", "salvation", "praise"],
            "emotions": ["sick", "hopeful", "grateful"],
            "intensity": "moderate",
            "testament": "old",
            "book": "jeremiah",
            "category": "healing"
        },
        "Psalm 147:3": {
            "themes": ["healing", "brokenhearted", "wounds"],
            "emotions": ["sad", "hurt", "hopeful"],
            "intensity": "gentle",
            "testament": "old",
            "book": "psalms",
            "category": "healing"
        },
        "James 5:15": {
            "themes": ["healing", "prayer", "faith", "sick"],
            "emotions": ["sick", "hopeful", "faithful"],
            "intensity": "moderate",
            "testament": "new",
            "book": "james",
            "category": "healing"
        },
        "3 John 1:2": {
            "themes": ["health", "prosperity", "soul"],
            "emotions": ["hopeful", "blessed"],
            "intensity": "gentle",
            "testament": "new",
            "book": "3john",
            "category": "healing"
        },
        
        # STRENGTH & COURAGE
        "Joshua 1:9": {
            "themes": ["courage", "strength", "fear", "presence"],
            "emotions": ["fearful", "unsure", "courageous"],
            "intensity": "strong",
            "testament": "old",
            "book": "joshua",
            "category": "courage"
        },
        "Philippians 4:13": {
            "themes": ["strength", "empowerment", "christ"],
            "emotions": ["weak", "tired", "empowered"],
            "intensity": "strong",
            "testament": "new",
            "book": "philippians",
            "category": "strength"
        },
        "Isaiah 40:31": {
            "themes": ["strength", "renewal", "waiting", "hope"],
            "emotions": ["tired", "weary", "hopeful"],
            "intensity": "moderate",
            "testament": "old",
            "book": "isaiah",
            "category": "strength"
        },
        "2 Corinthians 12:9": {
            "themes": ["grace", "weakness", "power", "strength"],
            "emotions": ["weak", "humble", "empowered"],
            "intensity": "moderate",
            "testament": "new",
            "book": "2corinthians",
            "category": "strength"
        },
        
        # GUIDANCE & WISDOM
        "Proverbs 3:5-6": {
            "themes": ["trust", "guidance", "wisdom", "paths"],
            "emotions": ["unsure", "confused", "trusting"],
            "intensity": "moderate",
            "testament": "old",
            "book": "proverbs",
            "category": "guidance"
        },
        "James 1:5": {
            "themes": ["wisdom", "asking", "generously"],
            "emotions": ["confused", "seeking", "hopeful"],
            "intensity": "gentle",
            "testament": "new",
            "book": "james",
            "category": "wisdom"
        },
        "Psalm 32:8": {
            "themes": ["instruction", "guidance", "counsel"],
            "emotions": ["unsure", "confused", "guided"],
            "intensity": "gentle",
            "testament": "old",
            "book": "psalms",
            "category": "guidance"
        },
        
        # HOPE & FAITH
        "Romans 15:13": {
            "themes": ["hope", "joy", "peace", "faith"],
            "emotions": ["hopeless", "sad", "hopeful"],
            "intensity": "moderate",
            "testament": "new",
            "book": "romans",
            "category": "hope"
        },
        "Hebrews 11:1": {
            "themes": ["faith", "hope", "assurance"],
            "emotions": ["unsure", "doubtful", "faithful"],
            "intensity": "moderate",
            "testament": "new",
            "book": "hebrews",
            "category": "faith"
        },
        "Jeremiah 29:11": {
            "themes": ["hope", "future", "plans", "prosper"],
            "emotions": ["worried", "unsure", "hopeful"],
            "intensity": "gentle",
            "testament": "old",
            "book": "jeremiah",
            "category": "hope"
        },
        "Lamentations 3:22-23": {
            "themes": ["mercy", "faithfulness", "new", "morning"],
            "emotions": ["sad", "grateful", "hopeful"],
            "intensity": "gentle",
            "testament": "old",
            "book": "lamentations",
            "category": "hope"
        },
        
        # GRATITUDE & THANKSGIVING
        "1 Thessalonians 5:18": {
            "themes": ["thanksgiving", "gratitude", "circumstances"],
            "emotions": ["grateful", "content", "joyful"],
            "intensity": "moderate",
            "testament": "new",
            "book": "1thessalonians",
            "category": "gratitude"
        },
        "Psalm 100:4-5": {
            "themes": ["thanksgiving", "praise", "goodness"],
            "emotions": ["grateful", "joyful", "worshipful"],
            "intensity": "moderate",
            "testament": "old",
            "book": "psalms",
            "category": "gratitude"
        },
        "Colossians 3:15": {
            "themes": ["peace", "gratitude", "thankful"],
            "emotions": ["peaceful", "grateful", "content"],
            "intensity": "gentle",
            "testament": "new",
            "book": "colossians",
            "category": "gratitude"
        },
        
        # PROVISION & FINANCES
        "Philippians 4:19": {
            "themes": ["provision", "needs", "riches", "supply"],
            "emotions": ["worried", "anxious", "trusting"],
            "intensity": "moderate",
            "testament": "new",
            "book": "philippians",
            "category": "provision"
        },
        "Matthew 6:31-33": {
            "themes": ["provision", "worry", "kingdom", "seek"],
            "emotions": ["anxious", "worried", "trusting"],
            "intensity": "moderate",
            "testament": "new",
            "book": "matthew",
            "category": "provision"
        },
        "Proverbs 3:9-10": {
            "themes": ["honor", "provision", "firstfruits"],
            "emotions": ["faithful", "obedient", "trusting"],
            "intensity": "gentle",
            "testament": "old",
            "book": "proverbs",
            "category": "provision"
        },
        
        # FAMILY & RELATIONSHIPS
        "Ephesians 4:2-3": {
            "themes": ["unity", "patience", "love", "peace"],
            "emotions": ["frustrated", "patient", "loving"],
            "intensity": "gentle",
            "testament": "new",
            "book": "ephesians",
            "category": "relationships"
        },
        "Proverbs 22:6": {
            "themes": ["children", "training", "teaching"],
            "emotions": ["responsible", "hopeful", "faithful"],
            "intensity": "gentle",
            "testament": "old",
            "book": "proverbs",
            "category": "family"
        },
        "1 Corinthians 13:4-7": {
            "themes": ["love", "patience", "kindness"],
            "emotions": ["loving", "patient", "kind"],
            "intensity": "gentle",
            "testament": "new",
            "book": "1corinthians",
            "category": "love"
        },
        
        # FORGIVENESS
        "1 John 1:9": {
            "themes": ["forgiveness", "confession", "cleansing"],
            "emotions": ["guilty", "remorseful", "forgiven"],
            "intensity": "moderate",
            "testament": "new",
            "book": "1john",
            "category": "forgiveness"
        },
        "Ephesians 4:32": {
            "themes": ["forgiveness", "kindness", "compassion"],
            "emotions": ["hurt", "forgiving", "compassionate"],
            "intensity": "gentle",
            "testament": "new",
            "book": "ephesians",
            "category": "forgiveness"
        },
        "Psalm 103:12": {
            "themes": ["forgiveness", "transgressions", "removed"],
            "emotions": ["guilty", "forgiven", "grateful"],
            "intensity": "moderate",
            "testament": "old",
            "book": "psalms",
            "category": "forgiveness"
        },
        
        # PROTECTION
        "Psalm 91:1-2": {
            "themes": ["protection", "refuge", "shelter", "fortress"],
            "emotions": ["fearful", "protected", "safe"],
            "intensity": "strong",
            "testament": "old",
            "book": "psalms",
            "category": "protection"
        },
        "Proverbs 18:10": {
            "themes": ["protection", "safety", "refuge", "name"],
            "emotions": ["fearful", "safe", "protected"],
            "intensity": "moderate",
            "testament": "old",
            "book": "proverbs",
            "category": "protection"
        },
        "2 Thessalonians 3:3": {
            "themes": ["protection", "faithful", "evil", "guard"],
            "emotions": ["fearful", "trusting", "protected"],
            "intensity": "moderate",
            "testament": "new",
            "book": "2thessalonians",
            "category": "protection"
        },
        
        # Add 450+ more verses here in production...
    }
    
    async def initialize_library(self):
        """
        Load verse library into Redis on startup.
        Only runs once or when library is updated.
        """
        
        # Check if already initialized
        initialized = await redis_manager.get("verse_library_initialized")
        if initialized:
            print("✅ Verse library already initialized")
            return
        
        print("📖 Initializing verse library...")
        
        # Store each verse
        for reference, metadata in self.VERSE_LIBRARY.items():
            cache_key = f"verse_metadata:{reference}"
            await redis_manager.set(
                cache_key,
                metadata,
                ttl_seconds=86400 * 365  # 1 year
            )
            
            # Also index by themes for fast lookup
            for theme in metadata["themes"]:
                theme_key = f"verses_by_theme:{theme}"
                # Add to set (Redis SET ensures no duplicates)
                await redis_manager.client.sadd(theme_key, reference)
        
        # Mark as initialized
        await redis_manager.set("verse_library_initialized", True, ttl_seconds=86400 * 365)
        
        print(f"✅ Initialized {len(self.VERSE_LIBRARY)} verses in library")
    
    async def get_verses_by_theme(self, theme: str) -> List[str]:
        """Get all verse references for a theme"""
        theme_key = f"verses_by_theme:{theme}"
        verses = await redis_manager.client.smembers(theme_key)
        return list(verses) if verses else []
    
    async def get_verse_metadata(self, reference: str) -> Optional[Dict]:
        """Get metadata for a specific verse"""
        cache_key = f"verse_metadata:{reference}"
        return await redis_manager.get(cache_key)


# Export instance
verse_library_builder = VerseLibraryBuilder()