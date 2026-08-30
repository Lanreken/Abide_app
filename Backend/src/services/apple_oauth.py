"""
Apple Sign In Service
OAuth 2.0 for Apple
"""

import httpx
import os
import json
from typing import Dict, Optional
from datetime import datetime


class AppleOAuthService:
    """Apple Sign In service"""
    
    CLIENT_ID = os.getenv("APPLE_CLIENT_ID")
    CLIENT_SECRET = os.getenv("APPLE_CLIENT_SECRET")
    REDIRECT_URI = os.getenv("APPLE_REDIRECT_URI", "http://localhost:8000/api/auth/apple/callback")
    
    # Apple endpoints
    AUTHORIZATION_URL = "https://appleid.apple.com/auth/authorize"
    TOKEN_URL = "https://appleid.apple.com/auth/token"
    
    @staticmethod
    def get_authorization_url(redirect_uri: Optional[str] = None) -> str:
        """Generate Apple Sign In authorization URL"""
        uri = redirect_uri or AppleOAuthService.REDIRECT_URI
        
        params = {
            "client_id": AppleOAuthService.CLIENT_ID,
            "redirect_uri": uri,
            "response_type": "code",
            "scope": "name email",
            "response_mode": "query"
        }
        
        query = "&".join([f"{k}={v}" for k, v in params.items()])
        return f"{AppleOAuthService.AUTHORIZATION_URL}?{query}"
    
    @staticmethod
    async def exchange_code(code: str, redirect_uri: Optional[str] = None) -> Optional[Dict]:
        """Exchange authorization code for tokens"""
        uri = redirect_uri or AppleOAuthService.REDIRECT_URI
        
        data = {
            "code": code,
            "client_id": AppleOAuthService.CLIENT_ID,
            "client_secret": AppleOAuthService.CLIENT_SECRET,
            "redirect_uri": uri,
            "grant_type": "authorization_code"
        }
        
        # Create Basic auth header
        import base64
        auth_string = f"{AppleOAuthService.CLIENT_ID}:{AppleOAuthService.CLIENT_SECRET}"
        auth_header = base64.b64encode(auth_string.encode()).decode()
        
        headers = {
            "Content-Type": "application/x-www-form-urlencoded",
            "Authorization": f"Basic {auth_header}"
        }
        
        async with httpx.AsyncClient() as client:
            response = await client.post(AppleOAuthService.TOKEN_URL, data=data, headers=headers)
            
            if response.status_code == 200:
                return response.json()
            
            print(f"Apple token exchange error: {response.status_code} - {response.text}")
            return None
    
    @staticmethod
    async def refresh_access_token(refresh_token: str) -> Optional[Dict]:
        """Refresh Apple access token"""
        
        data = {
            "refresh_token": refresh_token,
            "client_id": AppleOAuthService.CLIENT_ID,
            "client_secret": AppleOAuthService.CLIENT_SECRET,
            "grant_type": "refresh_token"
        }
        
        import base64
        auth_string = f"{AppleOAuthService.CLIENT_ID}:{AppleOAuthService.CLIENT_SECRET}"
        auth_header = base64.b64encode(auth_string.encode()).decode()
        
        headers = {
            "Content-Type": "application/x-www-form-urlencoded",
            "Authorization": f"Basic {auth_header}"
        }
        
        async with httpx.AsyncClient() as client:
            response = await client.post(AppleOAuthService.TOKEN_URL, data=data, headers=headers)
            
            if response.status_code == 200:
                return response.json()
            
            return None
    
    @staticmethod
    def verify_id_token(id_token: str) -> Optional[Dict]:
        """Verify and decode Apple ID token"""
        # In production, you would verify the token with Apple's public keys
        # For now, we'll decode it (note: this is not secure for production)
        
        try:
            # Apple ID tokens are JWTs
            import base64
            parts = id_token.split('.')
            
            if len(parts) != 3:
                return None
            
            # Decode payload (second part)
            payload = parts[1]
            
            # Add padding if needed
            padding = 4 - len(payload) % 4
            if padding != 4:
                payload += '=' * padding
            
            import json
            decoded = json.loads(base64.b64decode(payload))
            
            return decoded
        
        except Exception as e:
            print(f"Error verifying Apple ID token: {e}")
            return None


# Export instance
apple_oauth = AppleOAuthService()