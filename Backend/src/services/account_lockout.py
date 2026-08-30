"""
Account Lockout Service
FIXED: ObjectId used in all DB queries
"""

from datetime import datetime, timedelta
from bson import ObjectId  # FIXED


class AccountLockoutService:

    def __init__(self, db):
        self.db = db
        self.max_attempts = 5
        self.lockout_duration = 3600  # 1 hour

    async def record_failed_attempt(self, user_id: str):
        users = self.db["users"]
        user = await users.find_one({"_id": ObjectId(user_id)})  # FIXED
        if not user:
            return

        failed_attempts = user.get("failed_login_attempts", 0) + 1
        update_data = {
            "failed_login_attempts": failed_attempts,
            "last_failed_attempt": datetime.utcnow()
        }

        if failed_attempts >= self.max_attempts:
            locked_until = datetime.utcnow() + timedelta(seconds=self.lockout_duration)
            update_data["locked_until"] = locked_until
            update_data["is_locked"] = True

        await users.update_one(
            {"_id": ObjectId(user_id)},  # FIXED
            {"$set": update_data}
        )

    async def reset_failed_attempts(self, user_id: str):
        users = self.db["users"]
        await users.update_one(
            {"_id": ObjectId(user_id)},  # FIXED
            {"$set": {
                "failed_login_attempts": 0,
                "last_failed_attempt": None,
                "is_locked": False,
                "locked_until": None
            }}
        )

    async def is_account_locked(self, user_id: str) -> bool:
        users = self.db["users"]
        user = await users.find_one({"_id": ObjectId(user_id)})  # FIXED
        if not user:
            return False

        if not user.get("is_locked", False):
            return False

        locked_until = user.get("locked_until")
        if locked_until and datetime.utcnow() > locked_until:
            await self.reset_failed_attempts(user_id)
            return False

        return True