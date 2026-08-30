"""
Text quality analysis service.
Provides grammar/spelling issues with offsets for editor underlines.
"""

from __future__ import annotations

import os
import re
from typing import Dict, List, Optional
from pathlib import Path

import spacy

from src.services.text_intent_extractor import text_intent_extractor

try:
    import language_tool_python
except ImportError:  # pragma: no cover - optional dependency
    language_tool_python = None

try:
    from spellchecker import SpellChecker
except ImportError:  # pragma: no cover - optional dependency
    SpellChecker = None

try:
    from langdetect import LangDetectException, detect
except ImportError:  # pragma: no cover - optional dependency
    LangDetectException = Exception
    detect = None


class TextCheckService:
    """Layered text checking with graceful fallbacks."""

    def __init__(self):
        self._nlp = None
        self._language_tool = None
        self._language_tool_mode = None
        self._spellchecker = None
        self._language_tool_download_version = os.getenv("LANGUAGE_TOOL_DOWNLOAD_VERSION", "6.7")

    def _get_nlp(self):
        if self._nlp is None:
            try:
                self._nlp = spacy.load("en_core_web_sm")
            except Exception:
                self._nlp = spacy.blank("en")
        return self._nlp

    def _get_language_tool(self):
        if self._language_tool is False:
            return None

        if self._language_tool is None:
            if language_tool_python is None:
                self._language_tool = False
            else:
                if self._has_local_language_tool_files():
                    self._configure_bundled_java()
                    try:
                        self._language_tool = language_tool_python.LanguageTool(
                            "en-US",
                            language_tool_download_version=self._language_tool_download_version,
                        )
                        self._language_tool_mode = "local"
                    except Exception:
                        self._language_tool = None

                if self._language_tool is None:
                    try:
                        self._language_tool = language_tool_python.LanguageToolPublicAPI("en-US")
                        self._language_tool_mode = "public_api"
                    except Exception:
                        self._language_tool = False

        return None if self._language_tool is False else self._language_tool

    def _get_spellchecker(self):
        if self._spellchecker is False:
            return None

        if self._spellchecker is None:
            if SpellChecker is None:
                self._spellchecker = False
            else:
                try:
                    self._spellchecker = SpellChecker(distance=1)
                except Exception:
                    self._spellchecker = False

        return None if self._spellchecker is False else self._spellchecker

    def check_text(
        self,
        text: str,
        include_phrases: bool = True,
        include_intents: bool = True
    ) -> Dict:
        nlp = self._get_nlp()
        doc = nlp(text)
        language = self._detect_language(text)
        issues: List[Dict] = []
        warnings: List[str] = []
        occupied_ranges = set()

        language_tool = self._get_language_tool()
        if language_tool is not None and language in [None, "en"]:
            try:
                issues.extend(self._collect_language_tool_issues(text, language_tool, occupied_ranges))
            except Exception:
                warnings.append("Grammar engine unavailable; using heuristic grammar fallback.")
                issues.extend(self._collect_heuristic_grammar_issues(text, occupied_ranges))
        elif language not in [None, "en"]:
            warnings.append("Grammar check currently supports English best; non-English spell-check was skipped.")
        else:
            warnings.append("Grammar engine unavailable; using heuristic grammar fallback.")
            issues.extend(self._collect_heuristic_grammar_issues(text, occupied_ranges))

        spellchecker = self._get_spellchecker()
        if spellchecker is not None and language in [None, "en"]:
            issues.extend(self._collect_spelling_issues(doc, text, spellchecker, occupied_ranges))
        elif spellchecker is None:
            warnings.append("Spell-check fallback unavailable.")

        issues.sort(key=lambda issue: (issue["start"], issue["end"]))

        spelling_issue_count = sum(1 for issue in issues if issue["category"] == "spelling")
        grammar_issue_count = sum(1 for issue in issues if issue["category"] != "spelling")

        return {
            "original_text": text,
            "language": language,
            "issues": issues,
            "phrases": self._extract_phrases(doc) if include_phrases else [],
            "intents": text_intent_extractor.extract_intents(text) if include_intents else [],
            "issue_count": len(issues),
            "spelling_issue_count": spelling_issue_count,
            "grammar_issue_count": grammar_issue_count,
            "provider_status": {
                "language_tool": language_tool is not None,
                "language_tool_mode": self._language_tool_mode,
                "heuristic_grammar": language_tool is None and language in [None, "en"],
                "pyspellchecker": spellchecker is not None,
                "spacy_model": nlp.meta.get("name", "blank-en")
            },
            "warnings": self._dedupe(warnings),
        }

    def _configure_bundled_java(self):
        """Prepend a bundled JRE to PATH when available."""
        if os.environ.get("CODEX_BUNDLED_JAVA_READY") == "1":
            return

        java_bin = self._find_bundled_java_bin()
        if java_bin is None:
            return

        current_path = os.environ.get("PATH", "")
        java_bin_str = str(java_bin)
        if java_bin_str not in current_path.split(os.pathsep):
            os.environ["PATH"] = os.pathsep.join([java_bin_str, current_path]) if current_path else java_bin_str

        os.environ.setdefault("JAVA_HOME", str(java_bin.parent))
        os.environ["CODEX_BUNDLED_JAVA_READY"] = "1"

    def _find_bundled_java_bin(self) -> Optional[Path]:
        repo_root = Path(__file__).resolve().parents[2]
        candidate_paths = [
            repo_root / ".runtime" / "jre" / "bin",
            repo_root / ".tools" / "jre" / "bin",
            repo_root / ".runtime" / "java" / "bin",
            repo_root / ".tools" / "java" / "bin",
        ]

        for candidate in candidate_paths:
            java_path = candidate / "java"
            if java_path.exists():
                return candidate

        runtime_root = repo_root / ".runtime"
        if runtime_root.exists():
            for java_path in runtime_root.glob("**/bin/java"):
                return java_path.parent

        tools_root = repo_root / ".tools"
        if tools_root.exists():
            for java_path in tools_root.glob("**/bin/java"):
                return java_path.parent

        return None

    def _has_local_language_tool_files(self) -> bool:
        jar_dir_env = os.environ.get("LTP_JAR_DIR_PATH")
        if jar_dir_env and Path(jar_dir_env).exists():
            return True

        cache_root = Path(os.environ.get("LTP_PATH", str(Path.home() / ".cache" / "language_tool_python")))
        if cache_root.exists():
            for candidate in cache_root.glob("LanguageTool-*"):
                if candidate.is_dir():
                    return True

        return False

    def _collect_language_tool_issues(self, text: str, tool, occupied_ranges: set) -> List[Dict]:
        issues = []

        for match in tool.check(text):
            start = match.offset
            end = match.offset + match.errorLength
            if end <= start:
                continue

            span = (start, end)
            occupied_ranges.add(span)
            category = self._normalize_language_tool_category(match)
            rule_id = getattr(match, "ruleId", None)
            if rule_id is not None:
                rule_id = str(rule_id).strip()
            issues.append({
                "start": start,
                "end": end,
                "text": text[start:end],
                "message": match.message,
                "category": category,
                "suggestions": [item for item in match.replacements[:5] if item],
                "source": "language_tool",
                "rule_id": rule_id,
            })

        return issues

    def _collect_spelling_issues(self, doc, text: str, spellchecker, occupied_ranges: set) -> List[Dict]:
        issues = []
        candidates = []

        for token in doc:
            if token.is_space or token.is_punct or token.like_num:
                continue
            if not token.text.isalpha():
                continue
            if len(token.text) < 3:
                continue
            if token.is_stop:
                continue
            if token.text.isupper():
                continue
            candidates.append(token)

        unknown_words = spellchecker.unknown([token.text.lower() for token in candidates])

        for token in candidates:
            lowered = token.text.lower()
            if lowered not in unknown_words:
                continue

            start = token.idx
            end = start + len(token.text)
            if self._range_overlaps((start, end), occupied_ranges):
                continue

            corrections = list(spellchecker.candidates(lowered))[:5]
            issues.append({
                "start": start,
                "end": end,
                "text": token.text,
                "message": f"Possible misspelling: '{token.text}'",
                "category": "spelling",
                "suggestions": sorted(corrections),
                "source": "pyspellchecker",
                "rule_id": None,
            })
            occupied_ranges.add((start, end))

        return issues

    def _collect_heuristic_grammar_issues(self, text: str, occupied_ranges: set) -> List[Dict]:
        issues = []

        pattern_specs = [
            (
                r"\bI\s+has\b",
                lambda match: (match.start() + match.group(0).lower().rfind("has"), match.start() + len(match.group(0))),
                "Use 'have' with 'I'.",
                ["have"],
            ),
            (
                r"\b(this|that|it)\s+are\b",
                lambda match: (match.end() - 3, match.end()),
                "Use 'is' with a singular subject.",
                ["is"],
            ),
            (
                r"\b(these|those|we|they|you)\s+is\b",
                lambda match: (match.end() - 2, match.end()),
                "Use 'are' with a plural subject.",
                ["are"],
            ),
            (
                r"\ba\s+([aeiouAEIOU]\w*)\b",
                lambda match: (match.start(), match.start() + 1),
                "Use 'an' before a vowel sound.",
                ["an"],
            ),
        ]

        for pattern, span_builder, message, suggestions in pattern_specs:
            for match in re.finditer(pattern, text):
                start, end = span_builder(match)
                if self._range_overlaps((start, end), occupied_ranges):
                    continue
                issues.append({
                    "start": start,
                    "end": end,
                    "text": text[start:end],
                    "message": message,
                    "category": "grammar",
                    "suggestions": suggestions,
                    "source": "heuristic",
                    "rule_id": None,
                })
                occupied_ranges.add((start, end))

        sentence_starts = list(re.finditer(r"(^|[.!?]\s+)([a-z])", text))
        for match in sentence_starts:
            start = match.start(2)
            end = start + 1
            if self._range_overlaps((start, end), occupied_ranges):
                continue
            issues.append({
                "start": start,
                "end": end,
                "text": text[start:end],
                "message": "Capitalize the start of the sentence.",
                "category": "grammar",
                "suggestions": [text[start:end].upper()],
                "source": "heuristic",
                "rule_id": None,
            })
            occupied_ranges.add((start, end))

        return issues

    def _extract_phrases(self, doc) -> List[str]:
        phrases = []
        seen = set()

        try:
            for chunk in doc.noun_chunks:
                phrase = chunk.text.strip()
                normalized = phrase.lower()
                if len(phrase) < 3 or normalized in seen:
                    continue
                seen.add(normalized)
                phrases.append(phrase)
        except Exception:
            pass

        if phrases:
            return phrases[:10]

        for token in doc:
            if token.is_stop or token.is_punct or not token.text.isalpha():
                continue
            if len(token.text) < 4:
                continue

            normalized = token.lemma_.lower() if token.lemma_ else token.text.lower()
            if normalized in seen:
                continue
            seen.add(normalized)
            phrases.append(token.text)

        return phrases[:10]

    def _detect_language(self, text: str) -> Optional[str]:
        if detect is None:
            return None

        try:
            return detect(text)
        except LangDetectException:
            return None

    def _normalize_language_tool_category(self, match) -> str:
        issue_type = getattr(match, "ruleIssueType", "") or ""
        category_name = ""
        if getattr(match, "category", None) is not None:
            category_name = getattr(match.category, "id", "") or getattr(match.category, "name", "") or ""

        normalized = f"{issue_type} {category_name}".lower()
        if "misspell" in normalized or "typo" in normalized:
            return "spelling"
        if "punct" in normalized:
            return "punctuation"
        if "style" in normalized:
            return "style"
        return "grammar"

    def _range_overlaps(self, candidate: tuple[int, int], existing_ranges: set) -> bool:
        start, end = candidate
        for existing_start, existing_end in existing_ranges:
            if start < existing_end and end > existing_start:
                return True
        return False

    def _dedupe(self, values: List[str]) -> List[str]:
        deduped = []
        seen = set()
        for value in values:
            if not value or value in seen:
                continue
            seen.add(value)
            deduped.append(value)
        return deduped


text_check_service = TextCheckService()
