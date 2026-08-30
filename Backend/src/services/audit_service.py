"""
Audit Service
Location: src/services/audit_service.py
Call audit_service.log() from any endpoint to record actions
"""

from datetime import datetime
from typing import Optional
from src.models.audit_log import AuditLogModel


class AuditService:
    """Records audit trail for GDPR and security compliance"""

    async def log(
        self,
        db,
        action: str,
        resource_type: str,
        resource_id: str,
        user_id: Optional[str] = None,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
        details: Optional[dict] = None
    ):
        """
        Write an audit log entry.

        Usage from any endpoint:
            await audit_service.log(
                db=db,
                user_id=str(current_user["_id"]),
                action="prayer_created",
                resource_type="prayer",
                resource_id=str(new_prayer_id)
            )
        """
        try:
            log_entry = AuditLogModel(
                user_id=user_id,
                action=action,
                resource_type=resource_type,
                resource_id=resource_id,
                ip_address=ip_address,
                user_agent=user_agent,
                details=details
            )
            await db["audit_logs"].insert_one(
                log_entry.model_dump(by_alias=True)
            )
        except Exception as e:
            # Audit log failure should NEVER break the main request
            print(f"Audit log failed (non-critical): {e}")


# Export instance
audit_service = AuditService()