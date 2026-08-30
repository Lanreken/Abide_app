"""
Dictionary API Service
Looks up word definitions, synonyms, handles complex vocabulary
Location: ai-ml-service/src/services/dictionary_service.py
"""

import httpx
from typing import Optional, Dict, List
from src.core.redis import redis_manager
from src.core.config import settings


class DictionaryService:
    """
    Dictionary API integration with Redis caching.
    Uses Free Dictionary API: https://dictionaryapi.dev
    """
    
    def __init__(self):
        self.base_url = settings.DICTIONARY_API_URL
        self.cache_ttl = 86400 * 30  # Cache for 30 days
    
    async def lookup(self, word: str) -> Optional[Dict]:
        """Look up word definition and synonyms"""
        
        word = word.lower().strip()
        cache_key = f"dictionary:{word}"
        
        # Check cache first
        cached = await redis_manager.get(cache_key)
        if cached:
            return cached
        
        # Call API
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    f"{self.base_url}/{word}",
                    timeout=9.0
                )
                
                if response.status_code != 200:
                    return None
                
                data = response.json()
                if not data:
                    return None
                
                entry = data[0]
                result = {
                    "word": word,
                    "meanings": [],
                    "synonyms": []
                }
                
                for meaning in entry.get("meanings", []):
                    for defn in meaning.get("definitions", [])[:2]:
                        result["meanings"].append({
                            "part_of_speech": meaning.get("partOfSpeech"),
                            "definition": defn.get("definition")
                        })
                    
                    for defn in meaning.get("definitions", []):
                        syns = defn.get("synonyms", [])
                        result["synonyms"].extend(syns[:3])
                
                result["synonyms"] = list(set(result["synonyms"]))[:10]
                
                # Cache result
                await redis_manager.set(cache_key, result, ttl_seconds=self.cache_ttl)
                
                return result
        
        except Exception as e:
            print(f"Dictionary API error for '{word}': {e}")
            return None
    
    async def get_synonyms(self, word: str) -> List[str]:
        """Get just the synonyms for a word"""
        result = await self.lookup(word)
        if result:
            return result.get("synonyms", [])
        return []


# Export instance
dictionary_service = DictionaryService()