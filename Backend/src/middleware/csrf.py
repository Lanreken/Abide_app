"""
CSRF Protection Middleware
Location: src/middleware/csrf.py
Protects against Cross-Site Request Forgery attacks
"""

from fastapi import Request, HTTPException, status
import secrets
import os

# These methods actually change data — protect them
PROTECTED_METHODS = {"POST", "PUT", "DELETE", "PATCH"}

# These paths are intentionally public (OAuth callbacks use POST)
CSRF_EXEMPT_PATHS = {
    "/api/auth/google/callback",
    "/api/auth/oauth/google",
    "/api/auth/apple/callback",
    "/api/auth/oauth/apple",
    "/api/auth/register",
    "/api/auth/login",
    "/api/auth/forgot-password",
    "/api/auth/reset-password",
    "/health",
    "/docs",
    "/openapi.json"
}


class CSRFMiddleware:
    """
    Double-Submit Cookie CSRF Protection.
    How it works:
    1. Client gets a CSRF token from /api/auth/csrf-token
    2. Client sends it in both a cookie AND the X-CSRF-Token header
    3. Middleware checks they match — forged requests can't read cookies
    """

    def __init__(self):
        self.secret = os.getenv("CSRF_SECRET", secrets.token_hex(32))

    def generate_token(self) -> str:
        """Generate a new CSRF token"""
        return secrets.token_urlsafe(32)

    async def validate_request(self, request: Request):
        """Validate CSRF token on state-changing requests"""

        # Skip non-state-changing methods
        if request.method not in PROTECTED_METHODS:
            return

        # Skip exempt paths
        if request.url.path in CSRF_EXEMPT_PATHS:
            return

        # Skip if it's a mobile app (Bearer token = API client, not browser)
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            return  # Mobile apps with JWT are not CSRF-vulnerable

        # For browser clients: check double-submit cookie pattern
        cookie_token = request.cookies.get("csrf_token")
        header_token = request.headers.get("X-CSRF-Token")

        if not cookie_token or not header_token:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="CSRF token missing"
            )

        if not secrets.compare_digest(cookie_token, header_token):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="CSRF token invalid"
            )


# Export instance
csrf_middleware = CSRFMiddleware()