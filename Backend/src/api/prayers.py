"""
Prayers API Endpoints
CRUD operations for prayers
"""

import asyncio

from datetime import datetime
from typing import List, Optional

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status

from src.api.auth import get_current_user
from src.core.database import mongodb
from src.models.prayer import PrayerCreate, PrayerModel, PrayerResponse, PrayerUpdate
from src.services.ai_ml_client import ai_ml_client

router = APIRouter(prefix="/api/prayers", tags=["Prayers"])


def _normalize_bible_verses(bible_verses):
    """Convert verse objects to reference strings for prayer responses."""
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


def _build_prayer_response(prayer: dict) -> PrayerResponse:
    return PrayerResponse(
        id=str(prayer["_id"]),
        user_id=prayer["user_id"],
        title=prayer["title"],
        content=prayer["content"],
        status=prayer.get("status", "pending"),
        answered_at=prayer.get("answered_at"),
        themes=prayer.get("themes", []),
        urgency=prayer.get("urgency", "normal"),
        is_answered=prayer.get("is_answered", False),
        answer_note=prayer.get("answer_note"),
        reminder_enabled=prayer.get("reminder_enabled", False),
        reminder_time=prayer.get("reminder_time"),
        sentiment_score=prayer.get("sentiment_score"),
        bible_verses=_normalize_bible_verses(prayer.get("bible_verses", [])),
        text_quality=prayer.get("text_quality"),
        created_at=prayer["created_at"],
        updated_at=prayer["updated_at"],
    )


async def _refresh_prayer_analysis(
    prayers_collection,
    prayer_id: str,
    user_id: str,
    content: str,
    fallback_urgency: str,
):
    analysis, text_quality = await asyncio.gather(
        ai_ml_client.analyze_prayer(
            user_id=user_id,
            prayer_id=prayer_id,
            text=content,
        ),
        ai_ml_client.check_text(text=content),
    )

    update_data = {"updated_at": datetime.utcnow()}

    if analysis:
        update_data.update(
            {
                "sentiment_score": analysis.get("sentiment", {}).get("compound"),
                "themes": analysis.get("themes", []),
                "urgency": analysis.get("urgency", fallback_urgency),
                "bible_verses": _normalize_bible_verses(analysis.get("bible_verses", [])),
                "ai_emotions": analysis.get("emotions", []),
                "ai_analysis_complete": True,
            }
        )

    if text_quality:
        provider_status = text_quality.get("provider_status", {}) or {}
        provider_status["ai_ml_service"] = True
        text_quality["provider_status"] = provider_status
        update_data["text_quality"] = text_quality

    if len(update_data) > 1:
        await prayers_collection.update_one(
            {"_id": ObjectId(prayer_id)},
            {"$set": update_data},
        )


@router.post("/", response_model=PrayerResponse, status_code=status.HTTP_201_CREATED)
async def create_prayer(
    prayer: PrayerCreate,
    current_user: dict = Depends(get_current_user),
):
    """Create prayer with AI analysis and text quality checks."""
    db = mongodb.get_database()
    prayers_collection = db["prayers"]

    prayer_data = PrayerModel(
        user_id=str(current_user["_id"]),
        title=prayer.title,
        content=prayer.content,
        themes=prayer.themes or [],
        urgency=prayer.urgency,
        reminder_enabled=prayer.reminder_enabled,
        reminder_time=prayer.reminder_time,
    )

    result = await prayers_collection.insert_one(prayer_data.model_dump(by_alias=True))

    await _refresh_prayer_analysis(
        prayers_collection=prayers_collection,
        prayer_id=str(result.inserted_id),
        user_id=str(current_user["_id"]),
        content=prayer.content,
        fallback_urgency=prayer.urgency,
    )

    updated_prayer = await prayers_collection.find_one({"_id": result.inserted_id})
    return _build_prayer_response(updated_prayer)


@router.get("/", response_model=List[PrayerResponse])
async def list_prayers(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status: Optional[str] = None,
    theme: Optional[str] = None,
    urgency: Optional[str] = None,
    is_answered: Optional[bool] = None,
    current_user: dict = Depends(get_current_user),
):
    """List all prayers for the current user with pagination and filters."""
    db = mongodb.get_database()
    prayers_collection = db["prayers"]

    query = {
        "user_id": str(current_user["_id"]),
        "is_deleted": False,
    }

    if status:
        query["status"] = status

    if theme:
        query["themes"] = theme

    if urgency:
        query["urgency"] = urgency

    if is_answered is not None:
        query["is_answered"] = is_answered

    skip = (page - 1) * page_size
    cursor = prayers_collection.find(query).sort("created_at", -1).skip(skip).limit(page_size)
    prayers = await cursor.to_list(length=page_size)

    return [_build_prayer_response(prayer) for prayer in prayers]


@router.get("/analytics/summary")
async def get_prayer_analytics(
    current_user: dict = Depends(get_current_user),
):
    """Get analytics summary for prayers."""
    db = mongodb.get_database()
    prayers_collection = db["prayers"]

    user_id = str(current_user["_id"])

    total_count = await prayers_collection.count_documents(
        {
            "user_id": user_id,
            "is_deleted": False,
        }
    )

    answered_count = await prayers_collection.count_documents(
        {
            "user_id": user_id,
            "is_deleted": False,
            "is_answered": True,
        }
    )

    pending_count = await prayers_collection.count_documents(
        {
            "user_id": user_id,
            "is_deleted": False,
            "is_answered": False,
        }
    )

    pipeline = [
        {"$match": {"user_id": user_id, "is_deleted": False}},
        {"$unwind": "$themes"},
        {"$group": {"_id": "$themes", "count": {"$sum": 1}}},
    ]

    cursor = prayers_collection.aggregate(pipeline)
    themes_breakdown = await cursor.to_list(length=100)

    answer_rate = (answered_count / total_count * 100) if total_count > 0 else 0
    avg_duration_days = 0

    return {
        "total_count": total_count,
        "answered_count": answered_count,
        "pending_count": pending_count,
        "answer_rate": round(answer_rate, 2),
        "avg_duration_days": avg_duration_days,
        "themes_breakdown": [
            {"theme": item["_id"], "count": item["count"]}
            for item in themes_breakdown
        ],
    }


@router.get("/{prayer_id}", response_model=PrayerResponse)
async def get_prayer(
    prayer_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Get a specific prayer by ID."""
    db = mongodb.get_database()
    prayers_collection = db["prayers"]

    prayer = await prayers_collection.find_one(
        {
            "_id": ObjectId(prayer_id),
            "user_id": str(current_user["_id"]),
            "is_deleted": False,
        }
    )

    if not prayer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Prayer not found",
        )

    return _build_prayer_response(prayer)


@router.put("/{prayer_id}", response_model=PrayerResponse)
async def update_prayer(
    prayer_id: str,
    prayer_update: PrayerUpdate,
    current_user: dict = Depends(get_current_user),
):
    """Update a prayer and refresh analysis when content changes."""
    db = mongodb.get_database()
    prayers_collection = db["prayers"]

    update_data = prayer_update.model_dump(exclude_unset=True)
    update_data["updated_at"] = datetime.utcnow()

    if prayer_update.is_answered is True:
        update_data["status"] = "answered"
        update_data["answered_at"] = datetime.utcnow()
        update_data["answered_date"] = datetime.utcnow()

    result = await prayers_collection.update_one(
        {
            "_id": ObjectId(prayer_id),
            "user_id": str(current_user["_id"]),
            "is_deleted": False,
        },
        {"$set": update_data},
    )

    if result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Prayer not found",
        )

    prayer = await prayers_collection.find_one({"_id": ObjectId(prayer_id)})

    if "content" in update_data:
        await _refresh_prayer_analysis(
            prayers_collection=prayers_collection,
            prayer_id=prayer_id,
            user_id=str(current_user["_id"]),
            content=prayer["content"],
            fallback_urgency=prayer.get("urgency", "normal"),
        )
        prayer = await prayers_collection.find_one({"_id": ObjectId(prayer_id)})

    return _build_prayer_response(prayer)


@router.delete("/{prayer_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_prayer(
    prayer_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Soft delete a prayer (GDPR compliance)."""
    db = mongodb.get_database()
    prayers_collection = db["prayers"]

    result = await prayers_collection.update_one(
        {
            "_id": ObjectId(prayer_id),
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
            detail="Prayer not found",
        )


@router.post("/{prayer_id}/mark-answered", response_model=PrayerResponse)
async def mark_prayer_answered(
    prayer_id: str,
    answer_note: Optional[str] = None,
    current_user: dict = Depends(get_current_user),
):
    """Mark a prayer as answered."""
    db = mongodb.get_database()
    prayers_collection = db["prayers"]

    update_data = {
        "is_answered": True,
        "status": "answered",
        "answered_at": datetime.utcnow(),
        "answered_date": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
    }

    if answer_note:
        update_data["answer_note"] = answer_note

    result = await prayers_collection.update_one(
        {
            "_id": ObjectId(prayer_id),
            "user_id": str(current_user["_id"]),
            "is_deleted": False,
        },
        {"$set": update_data},
    )

    if result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Prayer not found",
        )

    prayer = await prayers_collection.find_one({"_id": ObjectId(prayer_id)})
    return _build_prayer_response(prayer)
