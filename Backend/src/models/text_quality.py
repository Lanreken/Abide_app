"""
Shared text quality response models.
"""

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class TextIssueResponse(BaseModel):
    start: int
    end: int
    text: str
    message: str
    category: str
    suggestions: List[str] = Field(default_factory=list)
    source: str
    rule_id: Optional[str] = None


class TextQualityResponse(BaseModel):
    original_text: str
    language: Optional[str] = None
    issues: List[TextIssueResponse] = Field(default_factory=list)
    phrases: List[str] = Field(default_factory=list)
    intents: List[str] = Field(default_factory=list)
    issue_count: int = 0
    spelling_issue_count: int = 0
    grammar_issue_count: int = 0
    provider_status: Dict[str, Any] = Field(default_factory=dict)
    warnings: List[str] = Field(default_factory=list)
