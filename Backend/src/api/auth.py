"""
Authentication API Endpoints
FIXED: ObjectId bug, session wiring, account lockout,
       logout invalidation, refresh token body, Apple callback
"""

from fastapi import APIRouter, HTTPException, status, Depends, Request, Query
from fastapi.responses import RedirectResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr
from datetime import datetime, timedelta
from typing import Optional
from bson import ObjectId
import asyncio
import base64
import os
from urllib.parse import quote_plus

from src.core.database import mongodb
from src.services.google_oauth import google_oauth
from src.services.apple_oauth import apple_oauth
from src.services.jwt_service import jwt_service
from src.services.session_manager import SessionManager
from src.services.account_lockout import AccountLockoutService
from src.core.security import security
from src.models.user import UserModel, UserResponse
from src.services.email_service import email_service

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
security = HTTPBearer()


class RefreshRequest(BaseModel):
    """Refresh token must come in request body — never query params"""
    refresh_token: str


class AuthRequest(BaseModel):
    email: EmailStr
    password: str


class RegisterRequest(AuthRequest):
    name: Optional[str] = None


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class PasswordResetRequest(BaseModel):
    token: str
    new_password: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str


class OAuthCallbackRequest(BaseModel):
    code: str
    redirect_uri: Optional[str] = None


def _encode_state(value: str) -> str:
    return base64.urlsafe_b64encode(value.encode()).decode().rstrip("=")


def _decode_state(value: str) -> str:
    padding = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(value + padding).decode()


def _build_password_reset_link(token: str) -> str:
    frontend_url = os.getenv("FRONTEND_PASSWORD_RESET_URL", "http://localhost:19006/reset-password")
    return f"{frontend_url}?token={quote_plus(token)}"


@router.get("/google/login")
async def google_login(redirect_uri: Optional[str] = Query(None, description="Optional redirect URI for OAuth flow")):
    app_redirect = redirect_uri or "sanctuary://oauth"
    auth_url = google_oauth.get_authorization_url(state=app_redirect)
    return {"auth_url": auth_url}


@router.get("/google/callback")
async def google_callback(code: Optional[str] = Query(None), state: Optional[str] = Query(None), error: Optional[str] = Query(None)):
    if error:
        raise HTTPException(status_code=400, detail=f"Google OAuth error: {error}")

    if not code:
        raise HTTPException(status_code=400, detail="Missing code from Google callback")

    app_redirect = "sanctuary://oauth"
    if state:
        try:
            app_redirect = _decode_state(state)
        except Exception:
            app_redirect = "sanctuary://oauth"

    redirect_url = f"{app_redirect}?code={quote_plus(code)}"
    return RedirectResponse(url=redirect_url)


@router.post("/oauth/google")
async def google_oauth_callback(body: OAuthCallbackRequest, request: Request):
    db = mongodb.get_database()
    lockout_service = AccountLockoutService(db)
    session_mgr = SessionManager(db)

    tokens = await google_oauth.exchange_code(body.code, body.redirect_uri)
    if not tokens:
        raise HTTPException(status_code=400, detail="Failed to exchange code with Google")

    user_info = await google_oauth.get_user_info(tokens["access_token"])
    if not user_info:
        raise HTTPException(status_code=400, detail="Failed to get user info from Google")

    users_collection = db["users"]
    user = await users_collection.find_one({"google_id": user_info["id"]})

    if not user:
        user_data = UserModel(
            email=user_info["email"],
            name=user_info.get("name"),
            google_id=user_info["id"],
            profile_picture_url=user_info.get("picture"),
            email_verified=True,
            last_login_at=datetime.utcnow()
        )
        result = await users_collection.insert_one(user_data.model_dump(by_alias=True))
        asyncio.create_task(
            email_service.send_welcome_email(
                to_email=user_info["email"],
                name=user_info.get("name", "")
            )
        )
        user_id = str(result.inserted_id)
    else:
        user_id = str(user["_id"])
        is_locked = await lockout_service.is_account_locked(user_id)
        if is_locked:
            raise HTTPException(
                status_code=423,
                detail="Account temporarily locked. Try again later."
            )

        await users_collection.update_one(
            {"_id": ObjectId(user_id)},
            {"$set": {"last_login_at": datetime.utcnow()}}
        )
        await lockout_service.reset_failed_attempts(user_id)

    jwt_tokens = jwt_service.create_token_pair(user_id, user_info["email"])
    await session_mgr.create_session(
        user_id=user_id,
        access_token=jwt_tokens["access_token"],
        refresh_token=jwt_tokens["refresh_token"],
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent")
    )

    return {
        **jwt_tokens,
        "user": {
            "id": user_id,
            "email": user_info["email"],
            "name": user_info.get("name"),
            "profile_picture_url": user_info.get("picture")
        }
}


@router.get("/apple/login")
async def apple_login(redirect_uri: Optional[str] = Query(None, description="Optional redirect URI for OAuth flow")):
    auth_url = apple_oauth.get_authorization_url(redirect_uri)
    return {"auth_url": auth_url}


@router.post("/oauth/apple")
async def apple_oauth_callback(body: OAuthCallbackRequest, request: Request):
    db = mongodb.get_database()
    session_mgr = SessionManager(db)
    lockout_service = AccountLockoutService(db)

    tokens = await apple_oauth.exchange_code(body.code, body.redirect_uri)
    if not tokens:
        raise HTTPException(status_code=400, detail="Failed to exchange code with Apple")

    token_to_verify = tokens.get("id_token")
    if not token_to_verify:
        raise HTTPException(status_code=400, detail="No ID token returned by Apple")

    user_info = apple_oauth.verify_id_token(token_to_verify)
    if not user_info:
        raise HTTPException(status_code=400, detail="Failed to verify Apple ID token")

    apple_user_id = user_info.get("sub")
    email = user_info.get("email")
    if not apple_user_id or not email:
        raise HTTPException(status_code=400, detail="Insufficient user info from Apple")

    users_collection = db["users"]
    user = await users_collection.find_one({"apple_id": apple_user_id})

    if not user:
        user_data = UserModel(
            email=email,
            apple_id=apple_user_id,
            email_verified=True,
            last_login_at=datetime.utcnow()
        )
        result = await users_collection.insert_one(user_data.model_dump(by_alias=True))
        user_id = str(result.inserted_id)
    else:
        user_id = str(user["_id"])
        is_locked = await lockout_service.is_account_locked(user_id)
        if is_locked:
            raise HTTPException(status_code=423, detail="Account temporarily locked.")

        await users_collection.update_one(
            {"_id": ObjectId(user_id)},
            {"$set": {"last_login_at": datetime.utcnow()}}
        )
        await lockout_service.reset_failed_attempts(user_id)

    jwt_tokens = jwt_service.create_token_pair(user_id, email)
    await session_mgr.create_session(
        user_id=user_id,
        access_token=jwt_tokens["access_token"],
        refresh_token=jwt_tokens["refresh_token"],
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent")
    )

    return {
        **jwt_tokens,
        "user": {
            "id": user_id,
            "email": email,
            "name": user_info.get("name") if isinstance(user_info.get("name"), str) else None
        }
    }


@router.post("/register")
async def register_user(body: RegisterRequest, request: Request):
    db = mongodb.get_database()
    users_collection = db["users"]

    existing = await users_collection.find_one({"email": body.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email is already registered")

    try:
        security.validate_password(body.password)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    password_hash = security.hash_password(body.password)
    user_data = UserModel(
        email=body.email,
        name=body.name,
        password_hash=password_hash,
        email_verified=False,
        last_login_at=datetime.utcnow()
    )
    result = await users_collection.insert_one(user_data.model_dump(by_alias=True))
    user_id = str(result.inserted_id)

    jwt_tokens = jwt_service.create_token_pair(user_id, body.email)
    session_mgr = SessionManager(db)
    await session_mgr.create_session(
        user_id=user_id,
        access_token=jwt_tokens["access_token"],
        refresh_token=jwt_tokens["refresh_token"],
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent")
    )

    return {
        **jwt_tokens,
        "user": {
            "id": user_id,
            "email": body.email,
            "name": body.name,
            "created_at": datetime.utcnow(),
            "last_login_at": datetime.utcnow()
        }
    }


@router.post("/login")
async def password_login(body: AuthRequest, request: Request):
    db = mongodb.get_database()
    users_collection = db["users"]
    session_mgr = SessionManager(db)
    lockout_service = AccountLockoutService(db)

    user = await users_collection.find_one({"email": body.email})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    user_id = str(user["_id"])
    if await lockout_service.is_account_locked(user_id):
        raise HTTPException(status_code=423, detail="Account temporarily locked. Try again later.")

    if not user.get("password_hash") or not security.verify_password(body.password, user["password_hash"]):
        await lockout_service.record_failed_attempt(user_id)
        raise HTTPException(status_code=401, detail="Invalid email or password")

    await users_collection.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"last_login_at": datetime.utcnow(), "is_locked": False}}
    )
    await lockout_service.reset_failed_attempts(user_id)

    jwt_tokens = jwt_service.create_token_pair(user_id, body.email)
    await session_mgr.create_session(
        user_id=user_id,
        access_token=jwt_tokens["access_token"],
        refresh_token=jwt_tokens["refresh_token"],
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent")
    )

    return {
        **jwt_tokens,
        "user": {
            "id": user_id,
            "email": user["email"],
            "name": user.get("name"),
            "profile_picture_url": user.get("profile_picture_url"),
            "created_at": user.get("created_at"),
            "last_login_at": user.get("last_login_at")
        }
    }




# ── GOOGLE OAUTH ──────────────────────────────

# ── TOKEN REFRESH (with full rotation) ────────

@router.post("/refresh")
async def refresh_token(body: RefreshRequest, request: Request):
    """FIXED: Body not query param. Full token rotation."""
    payload = jwt_service.verify_token(body.refresh_token)

    if not payload or payload.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")

    user_id = payload["sub"]
    db = mongodb.get_database()
    session_mgr = SessionManager(db)

    # Verify session is still active in DB
    session_valid = await session_mgr.verify_session(body.refresh_token, "refresh")
    if not session_valid:
        raise HTTPException(status_code=401, detail="Session expired. Please log in again.")

    # FIXED: ObjectId lookup
    users_collection = db["users"]
    user = await users_collection.find_one({"_id": ObjectId(user_id)})

    if not user or not user.get("is_active", True):
        raise HTTPException(status_code=404, detail="User not found or inactive")

    new_tokens = jwt_service.create_token_pair(user_id, user["email"])

    # Rotate: revoke old, create new session
    await session_mgr.rotate_refresh_token(body.refresh_token, new_tokens["refresh_token"])
    await session_mgr.create_session(
        user_id=user_id,
        access_token=new_tokens["access_token"],
        refresh_token=new_tokens["refresh_token"],
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent")
    )

    return new_tokens


# ── GET CURRENT USER (dependency) ─────────────

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
) -> dict:
    """FIXED: ObjectId lookup + session DB check."""
    token = credentials.credentials
    payload = jwt_service.verify_token(token)

    if not payload or payload.get("type") != "access":
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired access token",
            headers={"WWW-Authenticate": "Bearer"}
        )

    user_id = payload["sub"]
    db = mongodb.get_database()
    session_mgr = SessionManager(db)

    # Catches tokens that were logged out
    session_valid = await session_mgr.verify_session(token, "access")
    if not session_valid:
        raise HTTPException(
            status_code=401,
            detail="Session expired or logged out. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"}
        )

    # FIXED: ObjectId
    users_collection = db["users"]
    user = await users_collection.find_one({"_id": ObjectId(user_id)})

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Account deactivated")

    return user


# ── ME ENDPOINT ───────────────────────────────

@router.get("/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        id=str(current_user["_id"]),
        email=current_user["email"],
        name=current_user.get("name"),
        profile_picture_url=current_user.get("profile_picture_url"),
        theme=current_user.get("theme", "light"),
        created_at=current_user["created_at"]
    )


# ── LOGOUT (actually invalidates token) ───────

@router.post("/logout")
async def logout(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    current_user: dict = Depends(get_current_user)
):
    """FIXED: Revokes the session so token cannot be reused."""
    db = mongodb.get_database()
    session_mgr = SessionManager(db)
    await session_mgr.revoke_session(credentials.credentials)
    return {"message": "Logged out successfully"}


@router.post("/logout/all")
async def logout_all_devices(current_user: dict = Depends(get_current_user)):
    """Logout from all devices."""
    db = mongodb.get_database()
    session_mgr = SessionManager(db)
    await session_mgr.revoke_all_user_sessions(str(current_user["_id"]))
    return {"message": "Logged out from all devices"}