"""
Rate Limiting Middleware
Prevent brute force attacks
"""

from fastapi import Request, HTTPException, status
from datetime import datetime, timedelta, timezone
from collections import defaultdict
from typing import Dict, Optional
import asyncio

class RateLimiter:
    """In-memory rate limiter (use Redis in production)"""
    
    def __init__(self):
        # Store: {ip_address: [timestamps]}
        self.requests: Dict[str, list] = defaultdict(list)
        self.max_requests = 100  # Max requests per window
        self.window_seconds = 60  # Time window in seconds
        self.cleanup_interval = 300  # Cleanup every 5 minutes
        self._cleanup_task: Optional[asyncio.Task] = None
        
    async def start_cleanup_task(self):
        """Starts the background cleanup task safely after the event loop is running"""
        if self._cleanup_task is None:
            self._cleanup_task = asyncio.create_task(self._cleanup_old_requests())

    async def check_rate_limit(self, request: Request):
        """Check if request exceeds rate limit"""
        client_ip = request.client.host
        
        # Python 3.12 compatible UTC time
        now = datetime.now(timezone.utc)
        window_start = now - timedelta(seconds=self.window_seconds)
        
        # Clean old requests for this IP
        self.requests[client_ip] = [
            req_time for req_time in self.requests[client_ip]
            if req_time.replace(tzinfo=timezone.utc) > window_start
        ]
        
        # Check rate limit
        if len(self.requests[client_ip]) >= self.max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please try again later."
            )
        
        # Add current request
        self.requests[client_ip].append(now)
    
    async def _cleanup_old_requests(self):
        """Background task to cleanup old requests"""
        while True:
            await asyncio.sleep(self.cleanup_interval)
            
            now = datetime.now(timezone.utc)
            window_start = now - timedelta(seconds=self.window_seconds)
            
            # Clean all IPs
            for ip in list(self.requests.keys()):
                self.requests[ip] = [
                    req_time for req_time in self.requests[ip]
                    if req_time.replace(tzinfo=timezone.utc) > window_start
                ]
                
                # Remove IP if no recent requests
                if not self.requests[ip]:
                    del self.requests[ip]

# Export single instance
rate_limiter = RateLimiter()