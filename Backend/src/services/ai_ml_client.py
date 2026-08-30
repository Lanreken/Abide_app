"""
Backend client for the AI/ML service.
"""

from typing import Any, Dict, Optional

import httpx
import os


class AIMLClient:
    """Small wrapper around the AI/ML HTTP API."""

    def __init__(self):
        self.base_url = os.getenv("AI_ML_SERVICE_URL", "http://localhost:8001")

    async def _post(
        self,
        path: str,
        json: Dict[str, Any],
        params: Optional[Dict[str, Any]] = None,
        timeout: float = 30.0,
    ) -> Optional[Dict[str, Any]]:
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"{self.base_url}{path}",
                    json=json,
                    params=params,
                    timeout=timeout,
                )
        except Exception as exc:
            print(f"AI/ML request failed for {path}: {exc}")
            return None

        if response.status_code != 200:
            print(f"AI/ML returned {response.status_code} for {path}: {response.text}")
            return None

        try:
            return response.json()
        except Exception as exc:
            print(f"AI/ML JSON decode failed for {path}: {exc}")
            return None

    async def analyze_reflection(
        self,
        user_id: str,
        reflection_id: Optional[str],
        text: str,
        emotions: Optional[list[str]] = None,
    ) -> Optional[Dict[str, Any]]:
        return await self._post(
            "/api/analyze/reflection",
            json={
                "text": text,
                "emotions": emotions or [],
            },
            params={
                "user_id": user_id,
                "reflection_id": reflection_id,
            },
        )

    async def analyze_prayer(
        self,
        user_id: str,
        prayer_id: Optional[str],
        text: str,
    ) -> Optional[Dict[str, Any]]:
        return await self._post(
            "/api/analyze/prayer",
            json={"text": text},
            params={
                "user_id": user_id,
                "prayer_id": prayer_id,
            },
        )

    async def analyze_sermon(
        self,
        user_id: str,
        sermon_id: Optional[str],
        text: str,
        title: Optional[str] = None,
        preacher: Optional[str] = None,
        church: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        params = {
            "user_id": user_id,
            "sermon_id": sermon_id,
        }
        return await self._post(
            "/api/analyze/sermon",
            json={
                "text": text,
                "title": title,
                "preacher": preacher,
                "church": church,
            },
            params=params,
        )

    async def check_text(
        self,
        text: str,
        include_phrases: bool = True,
        include_intents: bool = True,
    ) -> Optional[Dict[str, Any]]:
        return await self._post(
            "/api/analyze/text/check",
            json={
                "text": text,
                "include_phrases": include_phrases,
                "include_intents": include_intents,
            },
        )


ai_ml_client = AIMLClient()
