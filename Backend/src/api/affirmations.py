"""
Affirmations API - SMART VERSION
Works whether user has 0, 1, 2, or all 3 types of content
"""

from fastapi import APIRouter, HTTPException, status, Depends
from datetime import datetime
import httpx
import os

from src.core.database import mongodb
from src.api.auth import get_current_user

router = APIRouter(prefix="/api/affirmations", tags=["Affirmations"])



@router.get("/daily")
async def get_daily_affirmation(current_user: dict = Depends(get_current_user)):
    """Get AI-generated personalized affirmation"""

    db = mongodb.get_database()
    user_id = str(current_user["_id"])

    # Get user preference
    user = await db.users.find_one({"_id": current_user["_id"]})
    preference = user.get("affirmation_preference", "both") if user else "both"
    profile = user.get("preferences", {}) if user else {}
    belief_type = str(profile.get("belief_type", "")).lower() or None

    # Call AI/ML service
    ai_ml_url = os.getenv("AI_ML_SERVICE_URL", "http://localhost:8001")

    print(f"🤖 Calling AI/ML for affirmation: {ai_ml_url}")

    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{ai_ml_url}/api/analyze/affirmations/generate",
                json={
                    "user_id": user_id,
                    "preference": preference,
                    "force_regenerate": False,
                    "profile": profile
                },
                timeout=30.0
            )

            print(f"   Response: {response.status_code}")

            if response.status_code == 200:
                data = response.json()
                print(f"   ✅ Generated affirmation(s)")
                return data

    except Exception as e:
        print(f"   ❌ Exception: {e}")

    # Fallback: return the same shape as the AI/ML service.
    today = datetime.utcnow().strftime("%Y-%m-%d")
    result = {
        "date": today,
        "user_preference": preference,
        "belief_type": belief_type or "unknown"
    }

    if preference in ["both", "spiritual"] and belief_type not in ["general", "secular", "none"]:
        result["spiritual"] = {
            "affirmation": "God is with you today. Trust in His perfect plan for your life.",
            "verse_reference": "Jeremiah 29:11",
            "verse_text": None,
            "type": "spiritual",
            "based_on_themes": ["hope"],
            "generated_by": "fallback"
        }

    if preference in ["both", "general"] or belief_type in ["general", "secular", "none"]:
        result["general"] = {
            "affirmation": "You are capable, resilient, and ready for today.",
            "verse_reference": None,
            "verse_text": None,
            "type": "general",
            "based_on_themes": ["growth"],
            "generated_by": "fallback"
        }

    if belief_type in ["general", "secular", "none"]:
        result["user_preference"] = "general"
        result.pop("spiritual", None)

    if "spiritual" not in result and "general" not in result:
        result["general"] = {
            "affirmation": "You are capable, resilient, and ready for today.",
            "verse_reference": None,
            "verse_text": None,
            "type": "general",
            "based_on_themes": ["growth"],
            "generated_by": "fallback"
        }

    return result


@router.put("/preference")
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

    await db.users.update_one(
        {"_id": current_user["_id"]},
        {"$set": {
            "affirmation_preference": preference,
            "updated_at": datetime.utcnow()
        }}
    )

    return {
        "affirmation_preference": preference,
        "message": "Preference updated successfully"
    }
