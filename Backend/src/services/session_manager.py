"""
Session Manager - Create, validate, and revoke sessions
"""

from datetime import datetime
from typing import Optional
from src.models.session import SessionModel
from src.core.security import security


class SessionManager:
    """Manage user sessions in MongoDB"""
    
    def __init__(self, db):
        self.db = db
        self.sessions = db["sessions"]
    
    async def create_session(
        self,
        user_id: str,
        access_token: str,
        refresh_token: str,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None
    ) -> str:
        """Create new session"""
        
        # Hash tokens before storing
        session = SessionModel(
            user_id=user_id,
            access_token_hash=security.hash_token(access_token),
            refresh_token_hash=security.hash_token(refresh_token),
            ip_address=ip_address,
            user_agent=user_agent
        )
        
        result = await self.sessions.insert_one(session.model_dump(by_alias=True))
        return str(result.inserted_id)
    
    async def verify_session(self, token: str, token_type: str = "access") -> bool:
        """Verify if session exists and is valid"""
        
        token_hash = security.hash_token(token)
        field = f"{token_type}_token_hash"
        
        session = await self.sessions.find_one({
            field: token_hash,
            "is_active": True,
            "revoked": False
        })
        
        if not session:
            return False
        
        # Check if expired
        if datetime.utcnow() > session["expires_at"]:
            return False
        
        # Update last used
        await self.sessions.update_one(
            {"_id": session["_id"]},
            {"$set": {"last_used_at": datetime.utcnow()}}
        )
        
        return True
    
    async def revoke_session(self, token: str):
        """Revoke a session (logout)"""
        
        token_hash = security.hash_token(token)
        
        await self.sessions.update_one(
            {"access_token_hash": token_hash},
            {
                "$set": {
                    "is_active": False,
                    "revoked": True,
                    "revoked_at": datetime.utcnow()
                }
            }
        )
    
    async def revoke_all_user_sessions(self, user_id: str):
        """Revoke all sessions for a user"""
        
        await self.sessions.update_many(
            {"user_id": user_id},
            {
                "$set": {
                    "is_active": False,
                    "revoked": True,
                    "revoked_at": datetime.utcnow()
                }
            }
        )
    
    async def rotate_refresh_token(
        self,
        old_refresh_token: str,
        new_refresh_token: str
    ):
        """Rotate refresh token (security best practice)"""
        
        old_hash = security.hash_token(old_refresh_token)
        new_hash = security.hash_token(new_refresh_token)
        
        # Revoke old token
        await self.sessions.update_one(
            {"refresh_token_hash": old_hash},
            {
                "$set": {
                    "is_active": False,
                    "revoked": True,
                    "revoked_at": datetime.utcnow()
                }
            }
        )
        
