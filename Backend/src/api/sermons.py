"""
Sermons API Endpoints
CRUD operations for sermon notes
"""

import asyncio

from fastapi import APIRouter, HTTPException, status, Depends, Query
from typing import List, Optional
from datetime import datetime

from src.core.database import mongodb
from src.api.auth import get_current_user
from src.services.ai_ml_client import ai_ml_client
from src.models.sermon import (
    SermonModel,
    SermonCreate,
    SermonUpdate,
    SermonResponse
)

router = APIRouter(prefix="/api/sermons", tags=["Sermons"])


def _build_sermon_response(sermon: dict) -> SermonResponse:
    return SermonResponse(
        id=str(sermon["_id"]),
        user_id=sermon["user_id"],
        title=sermon["title"],
        preacher=sermon.get("preacher"),
        church=sermon.get("church"),
        date=sermon.get("date"),
        season=sermon.get("season"),
        notes=sermon.get("notes", ""),
        key_points=sermon.get("key_points", []),
        bible_references=sermon.get("bible_references", []),
        themes=sermon.get("themes", []),
        sentiment_score=sermon.get("sentiment_score"),
        bible_verses=sermon.get("bible_verses", []),
        text_quality=sermon.get("text_quality"),
        analysis_complete=sermon.get("analysis_complete", False),
        created_at=sermon["created_at"],
        updated_at=sermon["updated_at"],
    )


@router.post("/", response_model=SermonResponse, status_code=status.HTTP_201_CREATED)
async def create_sermon(
    sermon: SermonCreate,
    current_user: dict = Depends(get_current_user)
):
    """Create a new sermon note"""
    
    db = mongodb.get_database()
    sermons_collection = db["sermons"]
    user_id = str(current_user["_id"])

    # Idempotent create: use explicit key or identical sermon metadata
    existing_query = {
        "user_id": user_id,
        "is_deleted": False,
    }
    if sermon.idempotency_key:
        existing_query["idempotency_key"] = sermon.idempotency_key
    else:
        existing_query.update({
            "title": sermon.title,
            "date": sermon.date,
            "preacher": sermon.preacher,
            "church": sermon.church,
            "notes": sermon.notes,
        })

    existing_sermon = await sermons_collection.find_one(existing_query)
    if existing_sermon:
        return await _build_sermon_response(existing_sermon)

    theme_signature = "+".join(sorted(sermon.themes or [])) if sermon.themes else None
    sermon_data = SermonModel(
        user_id=user_id,
        title=sermon.title,
        preacher=sermon.preacher,
        church=sermon.church,
        date=sermon.date,
        season=sermon.season,
        notes=sermon.notes,
        key_points=sermon.key_points,
        bible_references=sermon.bible_references,
        themes=sermon.themes,
        theme_signature=theme_signature,
        idempotency_key=sermon.idempotency_key,
    )

    result = await sermons_collection.insert_one(
        sermon_data.model_dump(by_alias=True)
    )

    sermon_data.id = result.inserted_id

    # Enqueue analysis and quality checks in parallel, but return saved sermon immediately
    analysis_task = ai_ml_client.analyze_sermon(
        user_id=user_id,
        sermon_id=str(result.inserted_id),
        text=sermon.notes,
        title=sermon.title,
        preacher=sermon.preacher,
        church=sermon.church,
    )

    text_check_task = ai_ml_client.check_text(
        text=sermon.notes,
        include_phrases=True,
        include_intents=True,
    )

    analysis_result, text_quality = await asyncio.gather(analysis_task, text_check_task)

    update_data = {"updated_at": datetime.utcnow(), "analysis_complete": False}
    if analysis_result:
        update_data.update({
            "sentiment_score": analysis_result.get("sentiment", {}).get("compound") if isinstance(analysis_result.get("sentiment"), dict) else analysis_result.get("sentiment"),
            "themes": analysis_result.get("themes", sermon.themes),
            "bible_verses": [
                verse.get("reference") if isinstance(verse, dict) else verse
                for verse in analysis_result.get("bible_verses", [])
            ],
            "analysis_complete": True,
        })
    if text_quality:
        provider_status = text_quality.get("provider_status", {}) or {}
        provider_status["ai_ml_service"] = True
        text_quality["provider_status"] = provider_status
        update_data["text_quality"] = text_quality

    if len(update_data) > 1:
        await sermons_collection.update_one(
            {"_id": result.inserted_id},
            {"$set": update_data}
        )

    sermon_doc = await sermons_collection.find_one({"_id": result.inserted_id})
    return await _build_sermon_response(sermon_doc)


@router.get("/", response_model=List[SermonResponse])
async def list_sermons(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    preacher: Optional[str] = None,
    church: Optional[str] = None,
    theme: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    current_user: dict = Depends(get_current_user)
):
    """List all sermons for the current user with pagination and filters"""
    
    db = mongodb.get_database()
    sermons_collection = db["sermons"]
    
    # Build query
    query = {
        "user_id": str(current_user["_id"]),
        "is_deleted": False
    }
    
    # Add filters
    if preacher:
        query["preacher"] = preacher
    
    if church:
        query["church"] = church
    
    if theme:
        query["themes"] = theme
    
    if start_date or end_date:
        query["date"] = {}
        if start_date:
            query["date"]["$gte"] = start_date
        if end_date:
            query["date"]["$lte"] = end_date
    
    # Calculate skip
    skip = (page - 1) * page_size
    
    # Get sermons
    cursor = sermons_collection.find(query).sort("created_at", -1).skip(skip).limit(page_size)
    sermons = await cursor.to_list(length=page_size)
    
    # Build response
    return [await _build_sermon_response(sermon) for sermon in sermons]


@router.get("/{sermon_id}", response_model=SermonResponse)
async def get_sermon(
    sermon_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Get a specific sermon by ID"""
    
    db = mongodb.get_database()
    sermons_collection = db["sermons"]
    
    # Find sermon
    from bson import ObjectId
    sermon = await sermons_collection.find_one({
        "_id": ObjectId(sermon_id),
        "user_id": str(current_user["_id"]),
        "is_deleted": False
    })
    
    if not sermon:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sermon not found"
        )
    
    return await _build_sermon_response(sermon)


@router.put("/{sermon_id}", response_model=SermonResponse)
async def update_sermon(
    sermon_id: str,
    sermon_update: SermonUpdate,
    current_user: dict = Depends(get_current_user)
):
    """Update a sermon"""
    
    db = mongodb.get_database()
    sermons_collection = db["sermons"]
    
    # Build update data
    update_data = sermon_update.model_dump(exclude_unset=True)
    if "themes" in update_data:
        update_data["theme_signature"] = "+".join(sorted(update_data["themes"])) if update_data["themes"] else None
    update_data["updated_at"] = datetime.utcnow()
    
    # Update sermon
    from bson import ObjectId
    result = await sermons_collection.update_one(
        {
            "_id": ObjectId(sermon_id),
            "user_id": str(current_user["_id"]),
            "is_deleted": False
        },
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sermon not found"
        )
    
    sermon = await sermons_collection.find_one({"_id": ObjectId(sermon_id)})
    needs_analysis_refresh = any(
        field in update_data for field in {"notes", "title", "preacher", "church", "themes"}
    )

    if needs_analysis_refresh:
        analysis_result, text_quality = await asyncio.gather(
            ai_ml_client.analyze_sermon(
                user_id=str(current_user["_id"]),
                sermon_id=sermon_id,
                text=sermon.get("notes", ""),
                title=sermon.get("title"),
                preacher=sermon.get("preacher"),
                church=sermon.get("church"),
            ),
            ai_ml_client.check_text(
                text=sermon.get("notes", ""),
                include_phrases=True,
                include_intents=True,
            ),
        )

        update_payload = {"updated_at": datetime.utcnow()}
        if analysis_result:
            update_payload.update({
                "sentiment_score": analysis_result.get("sentiment", {}).get("compound") if isinstance(analysis_result.get("sentiment"), dict) else analysis_result.get("sentiment"),
                "themes": analysis_result.get("themes", sermon.get("themes", [])),
                "bible_verses": [
                    verse.get("reference") if isinstance(verse, dict) else verse
                    for verse in analysis_result.get("bible_verses", [])
                ],
                "analysis_complete": True,
            })
        if text_quality:
            provider_status = text_quality.get("provider_status", {}) or {}
            provider_status["ai_ml_service"] = True
            text_quality["provider_status"] = provider_status
            update_payload["text_quality"] = text_quality

        await sermons_collection.update_one(
            {"_id": ObjectId(sermon_id)},
            {"$set": update_payload}
        )
        sermon = await sermons_collection.find_one({"_id": ObjectId(sermon_id)})

    return await _build_sermon_response(sermon)


@router.delete("/{sermon_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_sermon(
    sermon_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Soft delete a sermon (GDPR compliance)"""
    
    db = mongodb.get_database()
    sermons_collection = db["sermons"]
    
    # Soft delete
    from bson import ObjectId
    result = await sermons_collection.update_one(
        {
            "_id": ObjectId(sermon_id),
            "user_id": str(current_user["_id"])
        },
        {
            "$set": {
                "is_deleted": True,
                "deleted_at": datetime.utcnow()
            }
        }
    )
    
    if result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sermon not found"
        )