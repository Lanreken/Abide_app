import logging

from fastapi import FastAPI, HTTPException

from src.services.text_analyzer import text_analyzer
from src.services.text_check_service import text_check_service
from src.services.negation_handler import negation_handler

app = FastAPI(title="Sanctuary NLP Sidecar", version="1.0.0")
logger = logging.getLogger("sanctuary.nlp")


@app.get("/health")
async def health():
    return {"status": "running"}


@app.post("/nlp/analyze")
async def analyze_text(body: dict):
    text = body.get("text")
    if not isinstance(text, str) or not text:
        raise HTTPException(status_code=422, detail="text must be a non-empty string")
    if len(text) > 10000:
        raise HTTPException(status_code=422, detail="text must not exceed 10000 characters")
    try:
        result = text_analyzer.analyze(text)
        emotions = [
            {"emotion": item.emotion, "confidence": item.confidence}
            if hasattr(item, "emotion") else item
            for item in result["emotions"]
        ]
        allowed = set(negation_handler.filter_negated_emotions(
            [item["emotion"] for item in emotions], text
        ))
        result["emotions"] = [item for item in emotions if item["emotion"] in allowed]
        return result
    except Exception as error:
        logger.exception("NLP analysis failed")
        raise HTTPException(status_code=500, detail="NLP analysis failed") from error


@app.post("/nlp/check")
async def check_text(body: dict):
    text = body.get("text")
    if not isinstance(text, str) or not text:
        raise HTTPException(status_code=422, detail="text must be a non-empty string")
    if len(text) > 5000:
        raise HTTPException(status_code=422, detail="text must not exceed 5000 characters")
    try:
        return text_check_service.check_text(
            text=text,
            include_phrases=body.get("include_phrases", True),
            include_intents=body.get("include_intents", True)
        )
    except Exception as error:
        logger.exception("Text check failed")
        raise HTTPException(status_code=500, detail="Text check failed") from error
