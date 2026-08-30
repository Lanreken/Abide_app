"""
Security utilities - Password hashing, token hashing
"""

from passlib.context import CryptContext
import hashlib
import secrets
import re

# Password hashing context (bcrypt)
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


class SecurityUtils:
    """Security utility functions"""
    
    @staticmethod
    def hash_password(password: str) -> str:
        """Hash password with bcrypt"""
        return pwd_context.hash(password)
    
    @staticmethod
    def verify_password(plain_password: str, hashed_password: str) -> bool:
        """Verify password against hash"""
        return pwd_context.verify(plain_password, hashed_password)
    
    @staticmethod
    def validate_password(password: str) -> None:
        """Validate password strength and raise ValueError on failure."""
        if not password or len(password) < 12:
            raise ValueError("Password must be at least 12 characters long.")
        if " " in password:
            raise ValueError("Password cannot contain spaces.")
        if not re.search(r"[a-z]", password):
            raise ValueError("Password must include at least one lowercase letter.")
        if not re.search(r"[A-Z]", password):
            raise ValueError("Password must include at least one uppercase letter.")
        if not re.search(r"\d", password):
            raise ValueError("Password must include at least one number.")
        if not re.search(r"[!@#$%^&*()_+\-=[\]{};':\"\\|,.<>/?]", password):
            raise ValueError("Password must include at least one special character.")
    
    @staticmethod
    def hash_token(token: str) -> str:
        """Hash token with SHA-256"""
        return hashlib.sha256(token.encode()).hexdigest()
    
    @staticmethod
    def generate_random_string(length: int = 32) -> str:
        """Generate secure random string"""
        return secrets.token_urlsafe(length)


# Export instance
security = SecurityUtils()