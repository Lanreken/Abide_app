"""
Bible reference parser and scan service.
Location: ai-ml-service/src/services/bible_reference_parser.py
"""

import re
from typing import List, Dict, Optional

from src.services.bible_book_mapping import normalize_book_name, get_book_info

REFERENCE_PATTERN = re.compile(
    r"\b(?P<book>(?:[1-3](?:st|nd|rd)?\s*)?(?:[A-Za-z]+(?:[\.\s-]*[A-Za-z]+)*))\s*(?P<chapter>\d{1,3})(?::(?P<verse>\d{1,3})(?:-(?P<end_verse>\d{1,3}))?)?\b",
    re.IGNORECASE,
)


class BibleReferenceParser:
    """Detect and normalize Bible references inside freeform text."""

    def find_references(self, text: str) -> List[Dict[str, Optional[str]]]:
        matches: List[Dict[str, Optional[str]]] = []

        for match in REFERENCE_PATTERN.finditer(text):
            raw_book = match.group("book") or ""
            raw_chapter = match.group("chapter") or ""
            raw_verse = match.group("verse")
            raw_end_verse = match.group("end_verse")

            normalized_book = normalize_book_name(raw_book.replace(".", "").strip())
            book_info = get_book_info(normalized_book)
            if not book_info:
                continue

            book_name = book_info.get("name", normalized_book.title())
            chapter = int(raw_chapter)
            verse = int(raw_verse) if raw_verse else None
            end_verse = int(raw_end_verse) if raw_end_verse else None

            reference = f"{book_name} {chapter}"
            if verse is not None:
                reference += f":{verse}"
                if end_verse is not None:
                    reference += f"-{end_verse}"

            matches.append({
                "reference": reference,
                "normalized_reference": f"{normalized_book} {chapter}" + (f":{verse}" if verse is not None else ""),
                "book": book_name,
                "normalized_book": normalized_book,
                "chapter": chapter,
                "verse": verse,
                "end_verse": end_verse,
                "start": match.start(),
                "end": match.end(),
            })

        return matches


bible_reference_parser = BibleReferenceParser()
