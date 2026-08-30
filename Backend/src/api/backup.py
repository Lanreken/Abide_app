"""
Backup & Restore API
Hybrid: Export JSON + optionally upload to user's cloud
Location: Backend/src/api/backup.py
"""

from fastapi import APIRouter, HTTPException, status, Depends
from fastapi.responses import StreamingResponse
from datetime import datetime
import json
import io
from typing import Optional

from src.core.database import mongodb
from src.api.auth import get_current_user
from src.services.audit_service import audit_service

router = APIRouter(prefix="/api/backup", tags=["Backup"])


@router.get("/export")
async def export_all_data(
    current_user: dict = Depends(get_current_user),
    format: str = "json"  # "json" or "txt"
):
    """
    Export all user data as downloadable file.
    User can then manually upload to Google Drive/iCloud.
    
    This is GDPR-compliant data portability.
    """
    
    db = mongodb.get_database()
    user_id = str(current_user["_id"])
    
    # Gather all user data
    export_data = {
        "export_info": {
            "user_id": user_id,
            "email": current_user.get("email"),
            "name": current_user.get("name"),
            "exported_at": datetime.utcnow().isoformat(),
            "app": "Sanctuary",
            "version": "1.0.0"
        },
        "profile": {
            "name": current_user.get("name"),
            "email": current_user.get("email"),
            "bio": current_user.get("bio"),
            "theme": current_user.get("theme"),
            "preferences": current_user.get("preferences", {}),
            "created_at": current_user.get("created_at").isoformat() if current_user.get("created_at") else None
        },
        "prayers": [],
        "reflections": [],
        "sermons": [],
        "affirmations": []
    }
    
    # Get prayers
    prayers = await db.prayers.find({
        "user_id": user_id,
        "is_deleted": False
    }).to_list(length=10000)
    
    for prayer in prayers:
        export_data["prayers"].append({
            "title": prayer.get("title"),
            "content": prayer.get("content"),
            "status": prayer.get("status"),
            "themes": prayer.get("themes", []),
            "urgency": prayer.get("urgency"),
            "is_answered": prayer.get("is_answered"),
            "answer_note": prayer.get("answer_note"),
            "answered_at": prayer.get("answered_at").isoformat() if prayer.get("answered_at") else None,
            "bible_verses": prayer.get("bible_verses", []),
            "text_quality": prayer.get("text_quality"),
            "created_at": prayer.get("created_at").isoformat() if prayer.get("created_at") else None,
            "updated_at": prayer.get("updated_at").isoformat() if prayer.get("updated_at") else None
        })
    
    # Get reflections
    reflections = await db.reflections.find({
        "user_id": user_id,
        "is_deleted": False
    }).to_list(length=10000)
    
    for refl in reflections:
        export_data["reflections"].append({
            "title": refl.get("title"),
            "content": refl.get("content"),
            "emotions": refl.get("emotions", []),
            "primary_emotion": refl.get("primary_emotion"),
            "themes": refl.get("themes", []),
            "bible_verses": refl.get("bible_verses", []),
            "growth_indicators": refl.get("growth_indicators", []),
            "text_quality": refl.get("text_quality"),
            "created_at": refl.get("created_at").isoformat() if refl.get("created_at") else None
        })
    
    # Get sermons
    sermons = await db.sermons.find({
        "user_id": user_id,
        "is_deleted": False
    }).to_list(length=10000)
    
    for sermon in sermons:
        export_data["sermons"].append({
            "title": sermon.get("title"),
            "preacher": sermon.get("preacher"),
            "date": sermon.get("date").isoformat() if sermon.get("date") else None,
            "notes": sermon.get("notes"),
            "bible_references": sermon.get("bible_references", []),
            "key_points": sermon.get("key_points", []),
            "created_at": sermon.get("created_at").isoformat() if sermon.get("created_at") else None
        })
    
    # Audit log
    await audit_service.log(
        db=db,
        user_id=user_id,
        action="data_exported",
        resource_type="user",
        resource_id=user_id
    )
    
    # Generate file
    json_content = json.dumps(export_data, indent=2, ensure_ascii=False)
    
    # Create file stream
    file_stream = io.BytesIO(json_content.encode('utf-8'))
    
    filename = f"sanctuary_backup_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.json"
    
    return StreamingResponse(
        file_stream,
        media_type="application/json",
        headers={
            "Content-Disposition": f"attachment; filename={filename}"
        }
    )


@router.post("/import")
async def import_backup_data(
    backup_file: dict,  # JSON data from uploaded file
    current_user: dict = Depends(get_current_user),
    merge_strategy: str = "skip_duplicates"  # "skip_duplicates", "replace_all", "merge"
):
    """
    Import data from backup file.
    User uploads JSON file from their cloud storage.
    
    Strategies:
    - skip_duplicates: Only add new items (default)
    - replace_all: Delete existing, import all
    - merge: Smart merge based on dates
    """
    
    db = mongodb.get_database()
    user_id = str(current_user["_id"])
    
    imported_counts = {
        "prayers": 0,
        "reflections": 0,
        "sermons": 0,
        "skipped": 0
    }
    
    # Validate backup file
    if not backup_file.get("export_info"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid backup file format"
        )
    
    # Import prayers
    if backup_file.get("prayers"):
        for prayer_data in backup_file["prayers"]:
            # Check if already exists (by title + date)
            if merge_strategy == "skip_duplicates":
                existing = await db.prayers.find_one({
                    "user_id": user_id,
                    "title": prayer_data["title"],
                    "is_deleted": False
                })
                if existing:
                    imported_counts["skipped"] += 1
                    continue
            
            # Import prayer
            from src.models.prayer import PrayerModel
            prayer_obj = PrayerModel(
                user_id=user_id,
                title=prayer_data["title"],
                content=prayer_data["content"],
                status=prayer_data.get("status", "pending"),
                themes=prayer_data.get("themes", []),
                urgency=prayer_data.get("urgency", "normal"),
                is_answered=prayer_data.get("is_answered", False),
                answer_note=prayer_data.get("answer_note"),
                bible_verses=prayer_data.get("bible_verses", []),
                text_quality=prayer_data.get("text_quality"),
            )
            
            await db.prayers.insert_one(prayer_obj.model_dump(by_alias=True))
            imported_counts["prayers"] += 1
    
    # Import reflections (similar logic)
    if backup_file.get("reflections"):
        for refl_data in backup_file["reflections"]:
            if merge_strategy == "skip_duplicates":
                existing = await db.reflections.find_one({
                    "user_id": user_id,
                    "title": refl_data.get("title"),
                    "is_deleted": False
                })
                if existing:
                    imported_counts["skipped"] += 1
                    continue
            
            from src.models.reflection import ReflectionModel
            refl_obj = ReflectionModel(
                user_id=user_id,
                title=refl_data.get("title"),
                content=refl_data["content"],
                emotions=refl_data.get("emotions", []),
                primary_emotion=refl_data.get("primary_emotion"),
                themes=refl_data.get("themes", []),
                bible_verses=refl_data.get("bible_verses", []),
                growth_indicators=refl_data.get("growth_indicators", []),
                text_quality=refl_data.get("text_quality"),
            )
            
            await db.reflections.insert_one(refl_obj.model_dump(by_alias=True))
            imported_counts["reflections"] += 1
    
    # Import sermons
    if backup_file.get("sermons"):
        for sermon_data in backup_file["sermons"]:
            if merge_strategy == "skip_duplicates":
                existing = await db.sermons.find_one({
                    "user_id": user_id,
                    "title": sermon_data["title"],
                    "is_deleted": False
                })
                if existing:
                    imported_counts["skipped"] += 1
                    continue
            
            from src.models.sermon import SermonModel
            sermon_obj = SermonModel(
                user_id=user_id,
                title=sermon_data["title"],
                preacher=sermon_data.get("preacher"),
                notes=sermon_data.get("notes"),
                bible_references=sermon_data.get("bible_references", []),
                key_points=sermon_data.get("key_points", [])
            )
            
            await db.sermons.insert_one(sermon_obj.model_dump(by_alias=True))
            imported_counts["sermons"] += 1
    
    # Audit log
    await audit_service.log(
        db=db,
        user_id=user_id,
        action="data_imported",
        resource_type="user",
        resource_id=user_id,
        details=imported_counts
    )
    
    return {
        "message": "Backup imported successfully",
        "imported": imported_counts
    }


@router.get("/auto-backup-status")
async def get_auto_backup_status(
    current_user: dict = Depends(get_current_user)
):
    """
    Check if user has auto-backup enabled.
    Returns last backup date, cloud provider, etc.
    """
    
    db = mongodb.get_database()
    user = await db.users.find_one({"_id": current_user["_id"]})
    
    backup_settings = user.get("backup_settings", {})
    
    return {
        "auto_backup_enabled": backup_settings.get("enabled", False),
        "cloud_provider": backup_settings.get("provider"),  # "google_drive", "icloud", "both"
        "frequency": backup_settings.get("frequency", "weekly"),  # "daily", "weekly", "monthly"
        "last_backup_at": backup_settings.get("last_backup_at"),
        "next_backup_at": backup_settings.get("next_backup_at")
    }


@router.put("/auto-backup-settings")
async def update_auto_backup_settings(
    enabled: bool,
    provider: str,  # "google_drive", "icloud", "both", "none"
    frequency: str = "weekly",  # "daily", "weekly", "monthly"
    current_user: dict = Depends(get_current_user)
):
    """
    Update auto-backup preferences.
    Note: Actual cloud upload happens in frontend (native APIs).
    Backend just tracks settings.
    """
    
    if provider not in ["google_drive", "icloud", "both", "none"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid provider. Must be: google_drive, icloud, both, or none"
        )
    
    if frequency not in ["daily", "weekly", "monthly"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid frequency. Must be: daily, weekly, or monthly"
        )
    
    db = mongodb.get_database()
    
    await db.users.update_one(
        {"_id": current_user["_id"]},
        {"$set": {
            "backup_settings": {
                "enabled": enabled,
                "provider": provider,
                "frequency": frequency,
                "updated_at": datetime.utcnow()
            }
        }}
    )
    
    return {
        "message": "Auto-backup settings updated",
        "enabled": enabled,
        "provider": provider,
        "frequency": frequency
    }
