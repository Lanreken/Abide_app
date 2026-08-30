"""
Backend proxy client for AI/ML Bible services.
"""

from typing import Any, Dict, List, Optional
import os
import httpx


class BibleClient:
    def __init__(self):
        self.base_url = os.getenv("AI_ML_SERVICE_URL", "http://localhost:8001")

    async def _request(
        self,
        method: str,
        path: str,
        params: Optional[Dict[str, Any]] = None,
        json: Optional[Dict[str, Any]] = None,
        timeout: float = 30.0,
    ) -> Optional[Any]:
        try:
            async with httpx.AsyncClient() as client:
                response = await client.request(
                    method,
                    f"{self.base_url}{path}",
                    params=params,
                    json=json,
                    timeout=timeout,
                )
        except Exception as exc:
            print(f"Bible service request failed for {path}: {exc}")
            return None

        if response.status_code != 200:
            print(f"Bible service returned {response.status_code} for {path}: {response.text}")
            return None

        try:
            return response.json()
        except Exception as exc:
            print(f"Bible service JSON decode failed for {path}: {exc}")
            return None

    async def get_book_list(self) -> Optional[List[Dict[str, Any]]]:
        return await self._request("GET", "/api/bible/books")

    async def get_available_versions(self) -> Optional[List[Dict[str, Any]]]:
        return await self._request("GET", "/api/bible/versions")

    async def detect_references(self, text: str) -> Optional[Dict[str, Any]]:
        return await self._request("POST", "/api/bible/references", json={"text": text})

    async def get_verse(
        self,
        reference: str,
        version: str = "KJV",
        versions: Optional[List[str]] = None,
    ) -> Optional[Dict[str, Any]]:
        params = {"reference": reference, "version": version}
        if versions:
            params["versions"] = ",".join(versions)
        return await self._request("GET", "/api/bible/verse", params=params)

    async def get_chapter(
        self,
        book: str,
        chapter: int,
        version: str = "KJV",
    ) -> Optional[Dict[str, Any]]:
        return await self._request(
            "GET",
            "/api/bible/chapter",
            params={"book": book, "chapter": chapter, "version": version},
        )


bible_client = BibleClient()
