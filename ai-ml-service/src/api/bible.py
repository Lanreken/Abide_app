"""
Bible API endpoints for lookup, reference detection, and book metadata.
Location: ai-ml-service/src/api/bible.py
"""

from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query

from src.services.bible_api_service import bible_api_service
from src.services.bible_reference_parser import bible_reference_parser
from src.services.bible_book_mapping import BIBLE_BOOKS, BOOK_ALIASES, get_book_info
from src.models.analysis import BibleReferenceScanRequest

router = APIRouter(prefix="/api/bible", tags=["Bible"])


@router.get("/versions")
async def get_bible_versions():
    return bible_api_service.get_available_versions()


@router.get("/books")
async def get_bible_books():
    books = []
    alias_lookup = {}
    for alias, normalized in BOOK_ALIASES.items():
        alias_lookup.setdefault(normalized, []).append(alias)

    for normalized, info in BIBLE_BOOKS.items():
        books.append({
            "normalized": normalized,
            "name": info["name"],
            "chapters": info["chapters"],
            "testament": info.get("testament"),
            "aliases": alias_lookup.get(normalized, []),
        })

    return books


@router.post("/references")
async def detect_bible_references(request: BibleReferenceScanRequest):
    return {"references": bible_reference_parser.find_references(request.text)}


@router.get("/verse")
async def lookup_bible_verse(
    reference: str = Query(..., description="Bible reference like 'Matthew 6:33'"),
    version: str = Query("KJV", description="Bible version code"),
    versions: Optional[str] = Query(None, description="Comma-separated version codes")
):
    if versions:
        version_list = [v.strip().upper() for v in versions.split(",") if v.strip()]
        if not version_list:
            raise HTTPException(status_code=400, detail="Invalid versions list")
        result = await bible_api_service.get_multiple_versions(reference, versions=version_list)
        if not result:
            raise HTTPException(status_code=404, detail="Bible verse not found")
        return {"reference": reference, "versions": result}

    verse_data = await bible_api_service.get_verse(reference, version=version)
    if verse_data is None:
        raise HTTPException(status_code=404, detail="Bible verse not found")
    return verse_data


@router.get("/chapter")
async def lookup_bible_chapter(
    book: str = Query(..., description="Bible book name or abbreviation"),
    chapter: int = Query(..., ge=1, description="Chapter number"),
    version: str = Query("KJV", description="Bible version code")
):
    chapter_data = await bible_api_service.get_chapter(book, chapter, version)
    if chapter_data is None:
        raise HTTPException(status_code=404, detail="Bible chapter not found")
    return chapter_data
