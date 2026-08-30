"""
Multi-LLM Integration Service
Integrates: Gemini Flash, Groq, Mistral, Hugging Face
Location: ai-ml-service/src/services/llm_integrations.py
"""

import httpx
import json
import os
from typing import Optional, Dict
from datetime import datetime


class LLMIntegrations:
    """
    Manages multiple LLM providers with automatic fallback.
    Priority: Groq → Gemini → Mistral → Hugging Face
    """
    
    def __init__(self):
        # API Keys
        self.gemini_key = os.getenv("GEMINI_API_KEY")
        self.groq_key = os.getenv("GROQ_API_KEY")
        self.mistral_key = os.getenv("MISTRAL_API_KEY")
        self.hf_key = os.getenv("HUGGINGFACE_API_KEY")
        
        # Rate limit tracking (in-memory, could move to Redis)
        self.rate_limits = {
            "groq": {"limit": 14400, "used": 0, "reset_time": None},
            "gemini": {"limit": 1500, "used": 0, "reset_time": None},
            "mistral": {"limit": 10000, "used": 0, "reset_time": None},
            "huggingface": {"limit": float('inf'), "used": 0, "reset_time": None}
        }
    
    def _build_prompt(self, text: str, analysis_type: str = "prayer") -> str:
        """Build standardized prompt for all LLMs"""
        
        return f"""Analyze this {analysis_type} and return ONLY valid JSON (no markdown, no explanation):

{{
  "emotions": [
    {{"emotion": "emotion_name", "confidence": 0.0-1.0}}
  ],
  "themes": ["theme1", "theme2"],
  "intention": "petition|thanksgiving|confession|intercession|worship",
  "urgency": "urgent|high|normal|low",
  "bible_verses": ["Psalm 23:1", "John 3:16"],
  "primary_emotion": "emotion_name",
  "explanation": "brief explanation of analysis"
}}

{analysis_type.capitalize()} text:
"{text}"

Return ONLY the JSON object."""
    
    async def call_groq(self, text: str, analysis_type: str = "prayer") -> Optional[Dict]:
        """
        Call Groq with Llama 3.1 70B.
        Fastest option, highest free tier.
        """
        
        if not self.groq_key:
            return None
        
        # Check rate limit
        if self.rate_limits["groq"]["used"] >= self.rate_limits["groq"]["limit"]:
            return None
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {self.groq_key}",
                        "Content-Type": "application/json"
                    },
                    json={
                        "model": "llama-3.1-70b-versatile",
                        "messages": [
                            {
                                "role": "system",
                                "content": "You are a spiritual analyst. Always return valid JSON only."
                            },
                            {
                                "role": "user",
                                "content": self._build_prompt(text, analysis_type)
                            }
                        ],
                        "temperature": 0.3,
                        "max_tokens": 500
                    },
                    timeout=10.0
                )
                
                if response.status_code == 200:
                    data = response.json()
                    content = data["choices"][0]["message"]["content"]
                    
                    # Parse JSON from response
                    # Remove markdown code blocks if present
                    content = content.strip()
                    if content.startswith("```"):
                        content = content.split("```")[1]
                        if content.startswith("json"):
                            content = content[4:]
                    
                    result = json.loads(content)
                    
                    # Track usage
                    self.rate_limits["groq"]["used"] += 1
                    
                    return {
                        "analysis": result,
                        "provider": "groq",
                        "model": "llama-3.1-70b"
                    }
                
                return None
        
        except Exception as e:
            print(f"Groq error: {e}")
            return None
    
    async def call_gemini(self, text: str, analysis_type: str = "prayer") -> Optional[Dict]:
        """
        Call Google Gemini Flash 2.0.
        Best for theological/spiritual content.
        """
        
        if not self.gemini_key:
            return None
        
        # Check rate limit
        if self.rate_limits["gemini"]["used"] >= self.rate_limits["gemini"]["limit"]:
            return None
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key={self.gemini_key}",
                    headers={"Content-Type": "application/json"},
                    json={
                        "contents": [{
                            "parts": [{
                                "text": self._build_prompt(text, analysis_type)
                            }]
                        }],
                        "generationConfig": {
                            "temperature": 0.3,
                            "maxOutputTokens": 500
                        }
                    },
                    timeout=10.0
                )
                
                if response.status_code == 200:
                    data = response.json()
                    content = data["candidates"][0]["content"]["parts"][0]["text"]
                    
                    # Parse JSON
                    content = content.strip()
                    if content.startswith("```"):
                        content = content.split("```")[1]
                        if content.startswith("json"):
                            content = content[4:]
                    
                    result = json.loads(content)
                    
                    self.rate_limits["gemini"]["used"] += 1
                    
                    return {
                        "analysis": result,
                        "provider": "gemini",
                        "model": "gemini-2.0-flash"
                    }
                
                return None
        
        except Exception as e:
            print(f"Gemini error: {e}")
            return None
    
    async def call_mistral(self, text: str, analysis_type: str = "prayer") -> Optional[Dict]:
        """
        Call Mistral AI Small.
        Good at structured JSON, multilingual.
        """
        
        if not self.mistral_key:
            return None
        
        if self.rate_limits["mistral"]["used"] >= self.rate_limits["mistral"]["limit"]:
            return None
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    "https://api.mistral.ai/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {self.mistral_key}",
                        "Content-Type": "application/json"
                    },
                    json={
                        "model": "mistral-small-latest",
                        "messages": [
                            {
                                "role": "system",
                                "content": "You are a spiritual analyst. Return only valid JSON."
                            },
                            {
                                "role": "user",
                                "content": self._build_prompt(text, analysis_type)
                            }
                        ],
                        "temperature": 0.3,
                        "max_tokens": 500
                    },
                    timeout=10.0
                )
                
                if response.status_code == 200:
                    data = response.json()
                    content = data["choices"][0]["message"]["content"]
                    
                    content = content.strip()
                    if content.startswith("```"):
                        content = content.split("```")[1]
                        if content.startswith("json"):
                            content = content[4:]
                    
                    result = json.loads(content)
                    
                    self.rate_limits["mistral"]["used"] += 1
                    
                    return {
                        "analysis": result,
                        "provider": "mistral",
                        "model": "mistral-small"
                    }
                
                return None
        
        except Exception as e:
            print(f"Mistral error: {e}")
            return None
    
    async def call_huggingface(self, text: str, analysis_type: str = "prayer") -> Optional[Dict]:
        """
        Call Hugging Face Inference API.
        Slowest but unlimited and free.
        """
        
        if not self.hf_key:
            return None
        
        try:
            # Using Mistral-7B-Instruct via HF (free)
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    "https://api-inference.huggingface.co/models/mistralai/Mistral-7B-Instruct-v0.2",
                    headers={"Authorization": f"Bearer {self.hf_key}"},
                    json={
                        "inputs": self._build_prompt(text, analysis_type),
                        "parameters": {
                            "max_new_tokens": 500,
                            "temperature": 0.3
                        }
                    },
                    timeout=20.0  # HF can be slow
                )
                
                if response.status_code == 200:
                    data = response.json()
                    content = data[0]["generated_text"] if isinstance(data, list) else data["generated_text"]
                    
                    # Extract JSON from response
                    # HF returns full conversation, extract just the assistant's JSON
                    if "{" in content:
                        json_start = content.index("{")
                        json_end = content.rindex("}") + 1
                        json_str = content[json_start:json_end]
                        result = json.loads(json_str)
                        
                        self.rate_limits["huggingface"]["used"] += 1
                        
                        return {
                            "analysis": result,
                            "provider": "huggingface",
                            "model": "mistral-7b-instruct"
                        }
                
                return None
        
        except Exception as e:
            print(f"Hugging Face error: {e}")
            return None
    
    async def analyze_with_fallback(
        self,
        text: str,
        analysis_type: str = "prayer",
        prefer_provider: Optional[str] = None
    ) -> Optional[Dict]:
        """
        Call LLMs with automatic fallback.
        Tries providers in order until one succeeds.
        
        Default priority: Groq → Gemini → Mistral → HuggingFace
        """
        
        # Determine priority order
        if prefer_provider == "gemini":
            # For theological content, prefer Gemini first
            providers = ["gemini", "groq", "mistral", "huggingface"]
        else:
            # Default: fastest first
            providers = ["groq", "gemini", "mistral", "huggingface"]
        
        # Try each provider
        for provider in providers:
            if provider == "groq":
                result = await self.call_groq(text, analysis_type)
            elif provider == "gemini":
                result = await self.call_gemini(text, analysis_type)
            elif provider == "mistral":
                result = await self.call_mistral(text, analysis_type)
            elif provider == "huggingface":
                result = await self.call_huggingface(text, analysis_type)
            else:
                continue
            
            if result:
                return result
        
        # All providers failed
        return None


# Export instance
llm_integrations = LLMIntegrations()