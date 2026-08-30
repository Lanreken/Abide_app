"""
Bible helpers API.
Proxy endpoints for Bible book info, verse lookup, and reference detection.
"""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query

from src.api.auth import get_current_user
from src.services.bible_client import bible_client

router = APIRouter(prefix="/api/bible", tags=["Bible"])


@router.get("/books")
async def get_bible_books(current_user: dict = Depends(get_current_user)):
    payload = await bible_client.get_book_list()
    if payload is None:
        raise HTTPException(status_code=503, detail="Bible book list service unavailable")
    return payload


@router.get("/versions")
async def get_bible_versions(current_user: dict = Depends(get_current_user)):
    payload = await bible_client.get_available_versions()
    if payload is None:
        raise HTTPException(status_code=503, detail="Bible versions service unavailable")
    return payload


@router.post("/references")
async def detect_bible_references(
    body: dict,
    current_user: dict = Depends(get_current_user)
):
    _ = current_user
    text = body.get("text")
    if not text:
        raise HTTPException(status_code=400, detail="Text is required for Bible reference detection")

    payload = await bible_client.detect_references(text=text)
    if payload is None:
        raise HTTPException(status_code=503, detail="Bible reference detection service unavailable")
    return payload


@router.get("/verse")
async def get_bible_verse(
    reference: str = Query(..., description="Bible reference, e.g. 'Matthew 6:33'"),
    version: str = Query("KJV", description="Bible version code, e.g. KJV, NIV"),
    versions: Optional[str] = Query(None, description="Comma-separated version codes for multi-version lookup")
):
    params = {"reference": reference, "version": version}
    if versions:
        params["versions"] = versions

    payload = await bible_client.get_verse(reference=reference, version=version, versions=versions.split(",") if versions else None)
    if payload is None:
        raise HTTPException(status_code=503, detail="Bible verse lookup service unavailable")
    return payload


@router.get("/chapter")
async def get_bible_chapter(
    book: str = Query(..., description="Bible book name or abbreviation"),
    chapter: int = Query(..., ge=1, description="Chapter number"),
    version: str = Query("KJV", description="Bible version code")
):
    payload = await bible_client.get_chapter(book=book, chapter=chapter, version=version)
    if payload is None:
        raise HTTPException(status_code=503, detail="Bible chapter lookup service unavailable")
    return payload
