"""
Text tools API.
Proxies editor-oriented text analysis to the AI/ML service.
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from src.api.auth import get_current_user
from src.services.ai_ml_client import ai_ml_client
from src.services.bible_client import bible_client

router = APIRouter(prefix="/api/text", tags=["Text"])


class TextCheckRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)
    include_phrases: bool = True
    include_intents: bool = True


class BibleReferenceScanRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)


@router.post("/check")
async def check_text(
    body: TextCheckRequest,
    current_user: dict = Depends(get_current_user)
):
    """Return underline-ready grammar and spelling issues for user-entered text."""
    _ = current_user
    payload = await ai_ml_client.check_text(
        text=body.text,
        include_phrases=body.include_phrases,
        include_intents=body.include_intents,
    )

    if payload:
        provider_status = payload.get("provider_status", {}) or {}
        provider_status["ai_ml_service"] = True
        payload["provider_status"] = provider_status
        return payload

    return {
        "original_text": body.text,
        "language": None,
        "issues": [],
        "phrases": [],
        "intents": [],
        "issue_count": 0,
        "spelling_issue_count": 0,
        "grammar_issue_count": 0,
        "provider_status": {
            "ai_ml_service": False,
            "language_tool": False,
            "pyspellchecker": False,
            "spacy_model": None,
        },
        "warnings": ["Text check service is unavailable."],
    }


@router.post("/references")
async def scan_bible_references(
    body: BibleReferenceScanRequest,
    current_user: dict = Depends(get_current_user)
):
    _ = current_user
    payload = await bible_client.detect_references(text=body.text)
    if payload is None:
        raise HTTPException(status_code=503, detail="Bible reference scan service unavailable")

    provider_status = payload.get("provider_status", {}) or {}
    provider_status["ai_ml_service"] = True
    payload["provider_status"] = provider_status
    return payload
