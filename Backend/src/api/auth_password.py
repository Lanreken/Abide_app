"""
Password Management Endpoints
Routes: forgot-password, reset-password
Location: src/api/auth_password.py
"""

from fastapi import APIRouter, HTTPException, Depends, Request
from pydantic import BaseModel, EmailStr
from datetime import datetime, timedelta
import asyncio
import os
from urllib.parse import quote_plus

from src.core.database import mongodb
from src.core.security import security
from src.services.email_service import email_service
from src.services.session_manager import SessionManager
from src.api.auth import get_current_user

router = APIRouter(prefix="/api/auth", tags=["Password Management"])


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class PasswordResetRequest(BaseModel):
    token: str
    new_password: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


def _build_password_reset_link(token: str) -> str:
    """Build frontend reset password link with token"""
    frontend_url = os.getenv(
        "FRONTEND_PASSWORD_RESET_URL",
        "http://localhost:19006/reset-password"
    )
    return f"{frontend_url}?token={quote_plus(token)}"


@router.post("/forgot-password")
async def forgot_password(body: ForgotPasswordRequest):
    """
    Request password reset email.
    Returns success message regardless of whether email exists (security).
    """
    db = mongodb.get_database()
    users_collection = db["users"]
    
    user = await users_collection.find_one({"email": body.email})

    if user and user.get("password_hash"):
        # User has password auth (not OAuth-only)
        token = security.generate_random_string(48)
        token_hash = security.hash_token(token)
        expires_at = datetime.utcnow() + timedelta(hours=1)

        await users_collection.update_one(
            {"_id": user["_id"]},
            {
                "$set": {
                    "password_reset_token_hash": token_hash,
                    "password_reset_expires_at": expires_at,
                    "password_reset_requested_at": datetime.utcnow()
                }
            }
        )

        reset_link = _build_password_reset_link(token)
        asyncio.create_task(
            email_service.send_password_reset(
                to_email=body.email,
                name=user.get("name", "Friend"),
                reset_link=reset_link
            )
        )

    # Always return success (prevents email enumeration)
    return {
        "message": "If that email is registered, a password reset link has been sent."
    }


@router.post("/reset-password")
async def reset_password(body: PasswordResetRequest):
    """
    Reset password using token from email.
    Token is valid for 60 minutes.
    """
    db = mongodb.get_database()
    users_collection = db["users"]
    session_mgr = SessionManager(db)
    
    token_hash = security.hash_token(body.token)

    user = await users_collection.find_one({
        "password_reset_token_hash": token_hash
    })
    
    if not user:
        raise HTTPException(
            status_code=400,
            detail="Invalid or expired password reset token."
        )

    # Check expiration
    expires_at = user.get("password_reset_expires_at")
    if not expires_at or datetime.utcnow() > expires_at:
        raise HTTPException(
            status_code=400,
            detail="Invalid or expired password reset token."
        )

    # Validate new password
    try:
        security.validate_password(body.new_password)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    # Hash new password
    new_hash = security.hash_password(body.new_password)

    # Update password and clear reset fields
    await users_collection.update_one(
        {"_id": user["_id"]},
        {
            "$set": {
                "password_hash": new_hash,
                "updated_at": datetime.utcnow(),
                "last_login_at": datetime.utcnow(),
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

    # Revoke all sessions (force re-login)
    await session_mgr.revoke_all_user_sessions(str(user["_id"]))

    return {
        "message": "Password reset successfully. Please log in with your new password."
    }


@router.post("/change-password")
async def change_password(
    body: ChangePasswordRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Change password while logged in.
    Requires current password verification.
    """
    db = mongodb.get_database()
    users_collection = db["users"]
    session_mgr = SessionManager(db)

    # Check user has password auth
    if not current_user.get("password_hash"):
        raise HTTPException(
            status_code=400,
            detail="Password change is not available for this account (OAuth-only)."
        )

    # Verify current password
    if not security.verify_password(
        body.current_password,
        current_user["password_hash"]
    ):
        raise HTTPException(
            status_code=401,
            detail="Current password is incorrect."
        )

    # Validate new password
    try:
        security.validate_password(body.new_password)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    # Don't allow reusing same password
    if body.current_password == body.new_password:
        raise HTTPException(
            status_code=400,
            detail="Please choose a different password than your current one."
        )

    # Hash and update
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

    # Revoke all sessions to force re-login
    await session_mgr.revoke_all_user_sessions(str(current_user["_id"]))

    return {
        "message": "Password changed successfully. Please log in again."
    }
