"""
Audit Log Model
Location: src/models/audit_log.py
Tracks: who did what, when, to which resource
"""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field
from bson import ObjectId
from src.models.user import PyObjectId


class AuditLogModel(BaseModel):
    """Audit log database model"""

    id: Optional[PyObjectId] = Field(default_factory=PyObjectId, alias="_id")

    # Who
    user_id: Optional[str] = None  # None for system actions

    # What
    action: str          # e.g. "profile_updated", "prayer_created", "account_deleted"
    resource_type: str   # e.g. "user", "prayer", "reflection"
    resource_id: str     # The ID of the affected document

    # Context
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    details: Optional[dict] = None  # Extra context

    # When
    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        populate_by_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}