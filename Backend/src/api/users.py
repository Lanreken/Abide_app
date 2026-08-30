"""
User Profile API Endpoints
FIXED: Real Cloudinary upload, request body for profile update
Location: src/api/users.py
"""

from fastapi import APIRouter, HTTPException, status, Depends, UploadFile, File
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from bson import ObjectId

from src.core.database import mongodb
from src.api.auth import get_current_user
from src.services.cloudinary_service import cloudinary_service
from src.services.audit_service import audit_service
from src.services.session_manager import SessionManager
from src.core.security import security

router = APIRouter(prefix="/api/users", tags=["Users"])


# ── REQUEST SCHEMAS ────────────────────────────

class ProfileUpdateRequest(BaseModel):
    """FIXED: Profile update uses request body, not query params"""
    name: Optional[str] = None
    bio: Optional[str] = None
    theme: Optional[str] = None
    belief_type: Optional[str] = None
    church_attendance: Optional[str] = None
    spiritual_preference: Optional[str] = None
    current_mood: Optional[list[str] | str] = None
    major_need: Optional[str] = None
    issue_description: Optional[str] = None
    goal_description: Optional[str] = None
    seasons: Optional[list[str]] = None
    affirmation_preference: Optional[str] = None
    preferences: Optional[dict] = None


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


# ── PROFILE ────────────────────────────────────

@router.get("/me")
async def get_user_profile(current_user: dict = Depends(get_current_user)):
    """Get current user profile"""
    return {
        "id": str(current_user["_id"]),
        "email": current_user["email"],
        "name": current_user.get("name"),
        "profile_picture_url": current_user.get("profile_picture_url"),
        "bio": current_user.get("bio"),
        "theme": current_user.get("theme", "light"),
        "preferences": current_user.get("preferences", {}),
        "created_at": current_user.get("created_at"),
        "last_login_at": current_user.get("last_login_at")
    }


@router.put("/me")
async def update_user_profile(
    body: ProfileUpdateRequest,  # FIXED: request body not query params
    current_user: dict = Depends(get_current_user)
):
    """Update current user profile"""
    db = mongodb.get_database()
    users_collection = db["users"]

    update_data = {"updated_at": datetime.utcnow()}

    if body.name is not None:
        update_data["name"] = body.name

    if body.bio is not None:
        update_data["bio"] = body.bio

    if body.theme is not None:
        if body.theme not in ["light", "dark", "blue"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid theme. Must be: light, dark, or blue"
            )
        update_data["theme"] = body.theme

    existing_preferences = current_user.get("preferences", {}) or {}

    if body.preferences is not None:
        existing_preferences.update(body.preferences)

    if body.belief_type is not None:
        existing_preferences["belief_type"] = body.belief_type.strip().lower()

    if body.church_attendance is not None:
        existing_preferences["church_attendance"] = body.church_attendance.strip().lower()

    if body.spiritual_preference is not None:
        existing_preferences["spiritual_preference"] = body.spiritual_preference.strip().lower()

    if body.current_mood is not None:
        if isinstance(body.current_mood, list):
            existing_preferences["current_mood"] = [
                mood.strip().lower() for mood in body.current_mood if isinstance(mood, str) and mood.strip()
            ]
        else:
            existing_preferences["current_mood"] = body.current_mood.strip().lower()

    if body.major_need is not None:
        existing_preferences["major_need"] = body.major_need.strip()

    if body.issue_description is not None:
        existing_preferences["issue_description"] = body.issue_description.strip()

    if body.goal_description is not None:
        existing_preferences["goal_description"] = body.goal_description.strip()

    if body.seasons is not None:
        if not isinstance(body.seasons, list):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid seasons format. Must be a list of season labels."
            )
        seasons = [season.strip().lower() for season in body.seasons if isinstance(season, str) and season.strip()]
        if len(seasons) < 3:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Please select at least three life seasons to personalize your affirmation."
            )
        existing_preferences["seasons"] = seasons

    if body.affirmation_preference is not None:
        if body.affirmation_preference not in ["both", "spiritual", "general"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid affirmation preference. Must be: both, spiritual, or general"
            )
        update_data["affirmation_preference"] = body.affirmation_preference

    update_data["preferences"] = existing_preferences

    await users_collection.update_one(
        {"_id": current_user["_id"]},
        {"$set": update_data}
    )

    # Audit log
    await audit_service.log(
        db=db,
        user_id=str(current_user["_id"]),
        action="profile_updated",
        resource_type="user",
        resource_id=str(current_user["_id"]),
        details={"fields_updated": list(update_data.keys())}
    )

    user = await users_collection.find_one({"_id": current_user["_id"]})

    return {
        "id": str(user["_id"]),
        "email": user["email"],
        "name": user.get("name"),
        "profile_picture_url": user.get("profile_picture_url"),
        "bio": user.get("bio"),
        "theme": user.get("theme", "light"),
        "preferences": user.get("preferences", {}),
        "updated_at": user.get("updated_at")
    }


@router.put("/me/password")
async def change_user_password(
    body: ChangePasswordRequest,
    current_user: dict = Depends(get_current_user)
):
    db = mongodb.get_database()
    users_collection = db["users"]
    session_mgr = SessionManager(db)

    if not current_user.get("password_hash"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Password change is not available for this account.")

    if not security.verify_password(body.current_password, current_user["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Current password is incorrect.")

    try:
        security.validate_password(body.new_password)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    if body.current_password == body.new_password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please choose a different password than your current one.")

    new_hash = security.hash_password(body.new_password)
    await users_collection.update_one(
        {"_id": current_user["_id"]},
        {
            "$set": {
                "password_hash": new_hash,
                "updated_at": datetime.utcnow(),
                "is_locked": False,
                "failed_login_attempts": 0,
                "locked_until": None
            },
            "$unset": {
                "password_reset_token_hash": "",
                "password_reset_expires_at": "",
                "password_reset_requested_at": ""
            }
        }
    )

    await session_mgr.revoke_all_user_sessions(str(current_user["_id"]))

    return {"message": "Password changed successfully. Please log in again."}


@router.put("/me/theme")
async def update_user_theme(
    theme: str,
    current_user: dict = Depends(get_current_user)
):
    """Update user theme preference"""
    if theme not in ["light", "dark", "blue"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid theme. Must be: light, dark, or blue"
        )

    db = mongodb.get_database()
    users_collection = db["users"]

    await users_collection.update_one(
        {"_id": current_user["_id"]},
        {"$set": {"theme": theme, "updated_at": datetime.utcnow()}}
    )

    return {"theme": theme}


# ── PROFILE PICTURE (FIXED: real Cloudinary) ──

@router.post("/me/profile-picture")
async def upload_profile_picture(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user)
):
    """
    Upload profile picture to Cloudinary.
    FIXED: Now actually uploads — was placeholder before.
    Accepts: JPEG, PNG, WEBP, GIF — max 5MB
    Auto-crops to 400x400 square with face detection
    """
    user_id = str(current_user["_id"])

    # Upload to Cloudinary
    image_url = await cloudinary_service.upload_profile_picture(file, user_id)

    # Save URL to user profile
    db = mongodb.get_database()
    users_collection = db["users"]

    await users_collection.update_one(
        {"_id": current_user["_id"]},
        {"$set": {
            "profile_picture_url": image_url,
            "updated_at": datetime.utcnow()
        }}
    )

    # Audit log
    await audit_service.log(
        db=db,
        user_id=user_id,
        action="profile_picture_updated",
        resource_type="user",
        resource_id=user_id
    )

    return {"profile_picture_url": image_url}


@router.delete("/me/profile-picture")
async def delete_profile_picture(current_user: dict = Depends(get_current_user)):
    """Remove profile picture"""
    user_id = str(current_user["_id"])

    await cloudinary_service.delete_profile_picture(user_id)

    db = mongodb.get_database()
    users_collection = db["users"]

    await users_collection.update_one(
        {"_id": current_user["_id"]},
        {"$set": {"profile_picture_url": None, "updated_at": datetime.utcnow()}}
    )

    return {"message": "Profile picture removed"}


# ── STATS ──────────────────────────────────────

@router.get("/me/stats")
async def get_user_statistics(current_user: dict = Depends(get_current_user)):
    """Get user statistics"""
    db = mongodb.get_database()
    user_id = str(current_user["_id"])

    reflections_count = await db["reflections"].count_documents(
        {"user_id": user_id, "is_deleted": False}
    )
    prayers_count = await db["prayers"].count_documents(
        {"user_id": user_id, "is_deleted": False}
    )
    answered_prayers = await db["prayers"].count_documents(
        {"user_id": user_id, "is_deleted": False, "is_answered": True}
    )
    sermons_count = await db["sermons"].count_documents(
        {"user_id": user_id, "is_deleted": False}
    )

    return {
        "reflections_count": reflections_count,
        "prayers_count": prayers_count,
        "answered_prayers": answered_prayers,
        "prayer_answer_rate": round(
            answered_prayers / prayers_count * 100, 2
        ) if prayers_count > 0 else 0,
        "sermons_count": sermons_count
    }


# ── GDPR ───────────────────────────────────────

@router.get("/me/export")
async def export_user_data(current_user: dict = Depends(get_current_user)):
    """Export all user data (GDPR compliance)"""
    db = mongodb.get_database()
    user_id = str(current_user["_id"])

    export_data = {
        "export_date": datetime.utcnow().isoformat(),
        "user": {
            "email": current_user["email"],
            "name": current_user.get("name"),
            "bio": current_user.get("bio"),
            "theme": current_user.get("theme"),
            "preferences": current_user.get("preferences", {}),
            "created_at": current_user.get("created_at").isoformat()
            if current_user.get("created_at") else None
        }
    }

    reflections = await db["reflections"].find(
        {"user_id": user_id, "is_deleted": False}
    ).to_list(length=1000)

    export_data["reflections"] = [
        {
            "title": r.get("title"),
            "content": r.get("content"),
            "emotions": r.get("emotions", []),
            "created_at": r.get("created_at").isoformat()
            if r.get("created_at") else None
        }
        for r in reflections
    ]

    prayers = await db["prayers"].find(
        {"user_id": user_id, "is_deleted": False}
    ).to_list(length=1000)

    export_data["prayers"] = [
        {
            "title": p.get("title"),
            "content": p.get("content"),
            "status": p.get("status"),
            "is_answered": p.get("is_answered"),
            "created_at": p.get("created_at").isoformat()
            if p.get("created_at") else None
        }
        for p in prayers
    ]

    sermons = await db["sermons"].find(
        {"user_id": user_id, "is_deleted": False}
    ).to_list(length=1000)

    export_data["sermons"] = [
        {
            "title": s.get("title"),
            "preacher": s.get("preacher"),
            "notes": s.get("notes"),
            "created_at": s.get("created_at").isoformat()
            if s.get("created_at") else None
        }
        for s in sermons
    ]

    await audit_service.log(
        db=db,
        user_id=user_id,
        action="data_exported",
        resource_type="user",
        resource_id=user_id
    )

    return export_data


@router.delete("/me")
async def delete_user_account(current_user: dict = Depends(get_current_user)):
    """Delete user account (GDPR - Right to be forgotten)"""
    db = mongodb.get_database()
    user_id = str(current_user["_id"])

    # Delete profile picture from Cloudinary
    await cloudinary_service.delete_profile_picture(user_id)

    # Anonymize user
    await db["users"].update_one(
        {"_id": current_user["_id"]},
        {
            "$set": {
                "email": f"deleted_{user_id}@deleted.com",
                "name": "Deleted User",
                "profile_picture_url": None,
                "bio": None,
                "preferences": {},
                "is_active": False,
                "deleted_at": datetime.utcnow(),
                "google_id": None,
                "apple_id": None
            },
            "$unset": {"last_login_at": ""}
        }
    )

    # Soft delete all content
    for collection in ["reflections", "prayers", "sermons", "affirmations"]:
        await db[collection].update_many(
            {"user_id": user_id},
            {"$set": {"is_deleted": True, "deleted_at": datetime.utcnow()}}
        )

    # Revoke all sessions
    await db["sessions"].update_many(
        {"user_id": user_id},
        {"$set": {
            "is_active": False,
            "revoked": True,
            "revoked_at": datetime.utcnow()
        }}
    )

    await audit_service.log(
        db=db,
        user_id=user_id,
        action="account_deleted",
        resource_type="user",
        resource_id=user_id
    )

    return {"message": "Account deleted successfully"}


@router.put("/me/affirmation-preference")
async def update_affirmation_preference(
    preference: str,  # "both", "spiritual", "general"
    current_user: dict = Depends(get_current_user)
):
    """Update user's affirmation preference"""
    
    if preference not in ["both", "spiritual", "general"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid preference. Must be: both, spiritual, or general"
        )
    
    db = mongodb.get_database()
    users_collection = db["users"]
    
    await users_collection.update_one(
        {"_id": current_user["_id"]},
        {"$set": {
            "affirmation_preference": preference,
            "updated_at": datetime.utcnow()
        }}
    )
    
    return {"affirmation_preference": preference}
