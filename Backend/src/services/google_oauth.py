"""
Google OAuth Service
"""

import base64
import httpx
import os
from typing import Dict, Optional
from urllib.parse import quote_plus


class GoogleOAuthService:
    """Google OAuth 2.0 service"""
    
    CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
    CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")
    REDIRECT_URI = os.getenv("GOOGLE_REDIRECT_URI", "http://localhost:8000/api/auth/google/callback")
    
    @staticmethod
    def _encode_state(value: str) -> str:
        return base64.urlsafe_b64encode(value.encode()).decode().rstrip("=")

    @staticmethod
    def _decode_state(value: str) -> str:
        padding = "=" * (-len(value) % 4)
        return base64.urlsafe_b64decode(value + padding).decode()

    @staticmethod
    def get_authorization_url(redirect_uri: Optional[str] = None, state: Optional[str] = None) -> str:
        """Generate Google OAuth authorization URL"""
        base_url = "https://accounts.google.com/o/oauth2/v2/auth"
        uri = redirect_uri or GoogleOAuthService.REDIRECT_URI
        
        params = {
            "client_id": GoogleOAuthService.CLIENT_ID,
            "redirect_uri": uri,
            "response_type": "code",
            "scope": "openid email profile",
            "access_type": "offline",
            "prompt": "consent"
        }
        if state:
            params["state"] = GoogleOAuthService._encode_state(state)

        query = "&".join([f"{k}={quote_plus(v)}" for k, v in params.items()])
        return f"{base_url}?{query}"
    
    @staticmethod
    async def exchange_code(code: str, redirect_uri: Optional[str] = None) -> Optional[Dict]:
        """Exchange authorization code for tokens"""
        token_url = "https://oauth2.googleapis.com/token"
        uri = redirect_uri or GoogleOAuthService.REDIRECT_URI
        
        data = {
            "code": code,
            "client_id": GoogleOAuthService.CLIENT_ID,
            "client_secret": GoogleOAuthService.CLIENT_SECRET,
            "redirect_uri": uri,
            "grant_type": "authorization_code"
        }
        
        async with httpx.AsyncClient() as client:
            response = await client.post(token_url, data=data)
            
            if response.status_code == 200:
                return response.json()
            
            return None
    
    @staticmethod
    async def get_user_info(access_token: str) -> Optional[Dict]:
        """Get user info from Google"""
        userinfo_url = "https://www.googleapis.com/oauth2/v2/userinfo"
        
        headers = {"Authorization": f"Bearer {access_token}"}
        
        async with httpx.AsyncClient() as client:
            response = await client.get(userinfo_url, headers=headers)
            
            if response.status_code == 200:
                return response.json()
            
            return None


# Export instance
google_oauth = GoogleOAuthService()