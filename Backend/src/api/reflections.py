"""
Reflections API Endpoints
CRUD operations for spiritual reflections
"""

import asyncio

from datetime import datetime, timedelta
from typing import List, Optional

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status

from src.api.auth import get_current_user
from src.core.database import mongodb
from src.models.reflection import (
    ReflectionCreate,
    ReflectionModel,
    ReflectionResponse,
    ReflectionUpdate,
)
from src.services.ai_ml_client import ai_ml_client

router = APIRouter(prefix="/api/reflections", tags=["Reflections"])


def _normalize_bible_verses(bible_verses):
    """Convert verse objects to reference strings for reflection responses."""
    if not bible_verses:
        return []

    normalized = []
    for verse in bible_verses:
        if isinstance(verse, str):
            normalized.append(verse)
            continue

        if isinstance(verse, dict):
            reference = verse.get("reference") or verse.get("verse_reference")
            if isinstance(reference, str):
                normalized.append(reference)
                continue

            for value in verse.values():
                if isinstance(value, str):
                    normalized.append(value)
                    break

    return normalized


def _build_reflection_response(reflection: dict) -> ReflectionResponse:
    return ReflectionResponse(
        id=str(reflection["_id"]),
        user_id=reflection["user_id"],
        title=reflection["title"],
        content=reflection["content"],
        emotions=reflection.get("emotions", []),
        primary_emotion=reflection.get("primary_emotion"),
        sentiment_score=reflection.get("sentiment_score"),
        themes=reflection.get("themes", []),
        bible_verses=_normalize_bible_verses(reflection.get("bible_verses", [])),
        growth_indicators=reflection.get("growth_indicators", []),
        text_quality=reflection.get("text_quality"),
        created_at=reflection["created_at"],
        updated_at=reflection["updated_at"],
    )


async def _refresh_reflection_analysis(
    reflections_collection,
    reflection_id: str,
    user_id: str,
    content: str,
    emotions: list[str],
    fallback_primary_emotion: Optional[str],
):
    analysis, text_quality = await asyncio.gather(
        ai_ml_client.analyze_reflection(
            user_id=user_id,
            reflection_id=reflection_id,
            text=content,
            emotions=emotions,
        ),
        ai_ml_client.check_text(text=content),
    )

    update_data = {"updated_at": datetime.utcnow()}

    if analysis:
        update_data.update(
            {
                "sentiment_score": analysis.get("sentiment", {}).get("compound"),
                "themes": analysis.get("themes", []),
                "primary_emotion": analysis.get("primary_emotion", fallback_primary_emotion),
                "growth_indicators": analysis.get("growth_indicators", []),
                "bible_verses": _normalize_bible_verses(analysis.get("bible_verses", [])),
                "ai_analysis_complete": True,
            }
        )

    if text_quality:
        provider_status = text_quality.get("provider_status", {}) or {}
        provider_status["ai_ml_service"] = True
        text_quality["provider_status"] = provider_status
        update_data["text_quality"] = text_quality

    if len(update_data) > 1:
        await reflections_collection.update_one(
            {"_id": ObjectId(reflection_id)},
            {"$set": update_data},
        )


@router.post("/", response_model=ReflectionResponse, status_code=status.HTTP_201_CREATED)
async def create_reflection(
    reflection: ReflectionCreate,
    current_user: dict = Depends(get_current_user),
):
    """Create reflection with AI analysis and text quality checks."""
    db = mongodb.get_database()
    reflections_collection = db["reflections"]

    reflection_data = ReflectionModel(
        user_id=str(current_user["_id"]),
        title=reflection.title,
        content=reflection.content,
        emotions=reflection.emotions,
        primary_emotion=reflection.primary_emotion or (reflection.emotions[0] if reflection.emotions else None),
    )

    result = await reflections_collection.insert_one(reflection_data.model_dump(by_alias=True))

    await _refresh_reflection_analysis(
        reflections_collection=reflections_collection,
        reflection_id=str(result.inserted_id),
        user_id=str(current_user["_id"]),
        content=reflection.content,
        emotions=reflection.emotions,
        fallback_primary_emotion=reflection_data.primary_emotion,
    )

    updated_reflection = await reflections_collection.find_one({"_id": result.inserted_id})
    return _build_reflection_response(updated_reflection)


@router.get("/", response_model=List[ReflectionResponse])
async def list_reflections(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    emotion: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    current_user: dict = Depends(get_current_user),
):
    """List all reflections for the current user with pagination and filters."""
    db = mongodb.get_database()
    reflections_collection = db["reflections"]

    query = {
        "user_id": str(current_user["_id"]),
        "is_deleted": False,
    }

    if emotion:
        query["emotions"] = emotion

    if start_date or end_date:
        query["created_at"] = {}
        if start_date:
            query["created_at"]["$gte"] = start_date
        if end_date:
            query["created_at"]["$lte"] = end_date

    skip = (page - 1) * page_size
    cursor = reflections_collection.find(query).sort("created_at", -1).skip(skip).limit(page_size)
    reflections = await cursor.to_list(length=page_size)

    return [_build_reflection_response(reflection) for reflection in reflections]


@router.get("/analytics/summary")
async def get_reflection_analytics(
    current_user: dict = Depends(get_current_user),
):
    """Get analytics summary for reflections."""
    db = mongodb.get_database()
    reflections_collection = db["reflections"]

    user_id = str(current_user["_id"])

    total_count = await reflections_collection.count_documents(
        {
            "user_id": user_id,
            "is_deleted": False,
        }
    )

    pipeline = [
        {"$match": {"user_id": user_id, "is_deleted": False}},
        {"$unwind": "$emotions"},
        {"$group": {"_id": "$emotions", "count": {"$sum": 1}}},
    ]

    cursor = reflections_collection.aggregate(pipeline)
    emotions_breakdown = await cursor.to_list(length=100)

    week_ago = datetime.utcnow() - timedelta(days=7)
    recent_count = await reflections_collection.count_documents(
        {
            "user_id": user_id,
            "is_deleted": False,
            "created_at": {"$gte": week_ago},
        }
    )

    return {
        "total_count": total_count,
        "recent_count": recent_count,
        "emotions_breakdown": [
            {"emotion": item["_id"], "count": item["count"]}
            for item in emotions_breakdown
        ],
    }


@router.get("/{reflection_id}", response_model=ReflectionResponse)
async def get_reflection(
    reflection_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Get a specific reflection by ID."""
    db = mongodb.get_database()
    reflections_collection = db["reflections"]

    reflection = await reflections_collection.find_one(
        {
            "_id": ObjectId(reflection_id),
            "user_id": str(current_user["_id"]),
            "is_deleted": False,
        }
    )

    if not reflection:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reflection not found",
        )

    return _build_reflection_response(reflection)


@router.put("/{reflection_id}", response_model=ReflectionResponse)
async def update_reflection(
    reflection_id: str,
    reflection_update: ReflectionUpdate,
    current_user: dict = Depends(get_current_user),
):
    """Update a reflection and refresh analysis when text changes."""
    db = mongodb.get_database()
    reflections_collection = db["reflections"]

    update_data = reflection_update.model_dump(exclude_unset=True)
    update_data["updated_at"] = datetime.utcnow()

    if "emotions" in update_data and "primary_emotion" not in update_data:
        update_data["primary_emotion"] = update_data["emotions"][0] if update_data["emotions"] else None

    result = await reflections_collection.update_one(
        {
            "_id": ObjectId(reflection_id),
            "user_id": str(current_user["_id"]),
            "is_deleted": False,
        },
        {"$set": update_data},
    )

    if result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reflection not found",
        )

    reflection = await reflections_collection.find_one({"_id": ObjectId(reflection_id)})

    if "content" in update_data or "emotions" in update_data:
        await _refresh_reflection_analysis(
            reflections_collection=reflections_collection,
            reflection_id=reflection_id,
            user_id=str(current_user["_id"]),
            content=reflection["content"],
            emotions=reflection.get("emotions", []),
            fallback_primary_emotion=reflection.get("primary_emotion"),
        )
        reflection = await reflections_collection.find_one({"_id": ObjectId(reflection_id)})

    return _build_reflection_response(reflection)


@router.delete("/{reflection_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_reflection(
    reflection_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Soft delete a reflection (GDPR compliance)."""
    db = mongodb.get_database()
    reflections_collection = db["reflections"]

    result = await reflections_collection.update_one(
        {
            "_id": ObjectId(reflection_id),
            "user_id": str(current_user["_id"]),
        },
        {
            "$set": {
                "is_deleted": True,
                "deleted_at": datetime.utcnow(),
            }
        },
    )

    if result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reflection not found",
        )
