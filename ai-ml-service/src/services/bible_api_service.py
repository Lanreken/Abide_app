"""
Bible API Service - FREE wldeh/bible-api with 20 Top Versions
Location: ai-ml-service/src/services/bible_api_service.py
"""

import httpx
from typing import Optional, Dict, List
from src.core.redis import redis_manager
from src.services.bible_book_mapping import normalize_book_name


# ═══ TOP 20 BIBLE VERSIONS ═══
TOP_20_VERSIONS = {
    # English (10 versions)
    "KJV": {"code": "en-kjv", "name": "King James Version", "lang": "English"},
    "NIV": {"code": "en-niv", "name": "New International Version", "lang": "English"},
    "ESV": {"code": "en-esv", "name": "English Standard Version", "lang": "English"},
    "NLT": {"code": "en-nlt", "name": "New Living Translation", "lang": "English"},
    "MSG": {"code": "en-msg", "name": "The Message", "lang": "English"},
    "NKJV": {"code": "en-nkjv", "name": "New King James Version", "lang": "English"},
    "ASV": {"code": "en-asv", "name": "American Standard Version", "lang": "English"},
    "WEB": {"code": "en-web", "name": "World English Bible", "lang": "English"},
    "AMP": {"code": "en-amp", "name": "Amplified Bible", "lang": "English"},
    "CSB": {"code": "en-csb", "name": "Christian Standard Bible", "lang": "English"},
    
    # Spanish (3 versions)
    "RVR60": {"code": "es-rvr", "name": "Reina-Valera 1960", "lang": "Español"},
    "NVI-ES": {"code": "es-nvi", "name": "Nueva Versión Internacional", "lang": "Español"},
    "LBLA": {"code": "es-lbla", "name": "La Biblia de las Américas", "lang": "Español"},
    
    # French (2 versions)
    "LSG": {"code": "fr-lsg", "name": "Louis Segond 1910", "lang": "Français"},
    "BDS": {"code": "fr-bds", "name": "Bible du Semeur", "lang": "Français"},
    
    # Other Major Languages (5 versions)
    "LUTH": {"code": "de-luth1545", "name": "Luther 1545", "lang": "Deutsch"},
    "ARC": {"code": "pt-aa", "name": "Almeida Atualizada", "lang": "Português"},
    "CUVS": {"code": "zh-cuv", "name": "Chinese Union Version", "lang": "中文"},
    "KRV": {"code": "ko-krv", "name": "Korean Revised", "lang": "한국어"},
    "RST": {"code": "ru-rst", "name": "Russian Synodal", "lang": "Русский"},
}


class BibleAPIService:
    """
    Bible API integration using FREE wldeh/bible-api.
    CDN-hosted, no keys, unlimited requests.
    """
    
    def __init__(self):
        self.base_url = "https://cdn.jsdelivr.net/gh/wldeh/bible-api/bibles"
        self.versions = TOP_20_VERSIONS
    
    def _normalize_book_name(self, book: str) -> str:
        """Normalize book name to API format"""
        return normalize_book_name(book)
    
    def _parse_verse_reference(self, reference: str) -> Dict:
        """Parse verse reference into components"""
        
        parts = reference.split(":")
        book_chapter = parts[0].strip()
        book_parts = book_chapter.rsplit(" ", 1)
        book = book_parts[0]
        chapter = book_parts[1] if len(book_parts) > 1 else "1"
        verse = parts[1].strip() if len(parts) > 1 else "1"
        book_normalized = self._normalize_book_name(book)
        
        return {
            "book": book_normalized,
            "chapter": chapter,
            "verse": verse,
            "reference": reference
        }
    
    async def get_verse(
        self,
        reference: str,
        version: str = "KJV"
    ) -> Optional[Dict]:
        """Get single verse text"""
        
        cache_key = f"bible:{version}:{reference}"
        cached = await redis_manager.get(cache_key)
        if cached:
            return cached
        
        parsed = self._parse_verse_reference(reference)
        version_code = self.versions.get(version, {}).get("code", "en-kjv")
        
        url = f"{self.base_url}/{version_code}/books/{parsed['book']}/chapters/{parsed['chapter']}/verses/{parsed['verse']}.json"
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(url, timeout=5.0)
                
                if response.status_code == 200:
                    data = response.json()
                    
                    result = {
                        "reference": reference,
                        "version": version,
                        "text": data.get("text", "").strip(),
                        "book": parsed["book"],
                        "chapter": int(parsed["chapter"]),
                        "verse": int(parsed["verse"])
                    }
                    
                    await redis_manager.set(cache_key, result, ttl_seconds=86400 * 30)
                    return result
        
        except Exception as e:
            print(f"Bible API error for {reference}: {e}")
            return None
        
        return None
    
    async def get_chapter(
        self,
        book: str,
        chapter: int,
        version: str = "KJV"
    ) -> Optional[Dict]:
        """Get entire chapter"""
        
        cache_key = f"bible_chapter:{version}:{book}:{chapter}"
        cached = await redis_manager.get(cache_key)
        if cached:
            return cached
        
        book_normalized = self._normalize_book_name(book)
        version_code = self.versions.get(version, {}).get("code", "en-kjv")
        
        url = f"{self.base_url}/{version_code}/books/{book_normalized}/chapters/{chapter}.json"
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(url, timeout=5.0)
                
                if response.status_code == 200:
                    data = response.json()
                    
                    result = {
                        "book": book_normalized,
                        "chapter": chapter,
                        "version": version,
                        "verses": data.get("verses", [])
                    }
                    
                    await redis_manager.set(cache_key, result, ttl_seconds=86400 * 30)
                    return result
        
        except Exception as e:
            print(f"Chapter API error: {e}")
            return None
        
        return None
    
    async def get_multiple_versions(
        self,
        reference: str,
        versions: List[str] = ["KJV", "ESV", "NIV", "MSG", "NLT"]
    ) -> Dict[str, str]:
        """Get verse in multiple translations (default: top 5)"""
        
        results = {}
        
        for version in versions:
            verse_data = await self.get_verse(reference, version)
            if verse_data:
                results[version] = verse_data["text"]
        
        return results
    
    def get_available_versions(self) -> List[Dict]:
        """Get list of top 20 available versions"""
        
        return [
            {
                "code": key,
                "name": info["name"],
                "language": info["lang"],
                "version_code": info["code"]
            }
            for key, info in self.versions.items()
        ]


# Export instance
bible_api_service = BibleAPIService()