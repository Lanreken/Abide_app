"""
Complete Bible Book Mapping
All 66 books (39 Old Testament + 27 New Testament)
Location: ai-ml-service/src/services/bible_book_mapping.py
"""

# Complete mapping of Bible book names to API format
BIBLE_BOOKS = {
    # ═══ OLD TESTAMENT ═══
    
    # Torah / Pentateuch (5 books)
    "genesis": {"name": "Genesis", "chapters": 50, "testament": "old"},
    "exodus": {"name": "Exodus", "chapters": 40, "testament": "old"},
    "leviticus": {"name": "Leviticus", "chapters": 27, "testament": "old"},
    "numbers": {"name": "Numbers", "chapters": 36, "testament": "old"},
    "deuteronomy": {"name": "Deuteronomy", "chapters": 34, "testament": "old"},
    
    # Historical Books (12 books)
    "joshua": {"name": "Joshua", "chapters": 24, "testament": "old"},
    "judges": {"name": "Judges", "chapters": 21, "testament": "old"},
    "ruth": {"name": "Ruth", "chapters": 4, "testament": "old"},
    "1-samuel": {"name": "1 Samuel", "chapters": 31, "testament": "old"},
    "2-samuel": {"name": "2 Samuel", "chapters": 24, "testament": "old"},
    "1-kings": {"name": "1 Kings", "chapters": 22, "testament": "old"},
    "2-kings": {"name": "2 Kings", "chapters": 25, "testament": "old"},
    "1-chronicles": {"name": "1 Chronicles", "chapters": 29, "testament": "old"},
    "2-chronicles": {"name": "2 Chronicles", "chapters": 36, "testament": "old"},
    "ezra": {"name": "Ezra", "chapters": 10, "testament": "old"},
    "nehemiah": {"name": "Nehemiah", "chapters": 13, "testament": "old"},
    "esther": {"name": "Esther", "chapters": 10, "testament": "old"},
    
    # Wisdom / Poetry (5 books)
    "job": {"name": "Job", "chapters": 42, "testament": "old"},
    "psalms": {"name": "Psalms", "chapters": 150, "testament": "old"},
    "proverbs": {"name": "Proverbs", "chapters": 31, "testament": "old"},
    "ecclesiastes": {"name": "Ecclesiastes", "chapters": 12, "testament": "old"},
    "song-of-songs": {"name": "Song of Songs", "chapters": 8, "testament": "old"},
    
    # Major Prophets (5 books)
    "isaiah": {"name": "Isaiah", "chapters": 66, "testament": "old"},
    "jeremiah": {"name": "Jeremiah", "chapters": 52, "testament": "old"},
    "lamentations": {"name": "Lamentations", "chapters": 5, "testament": "old"},
    "ezekiel": {"name": "Ezekiel", "chapters": 48, "testament": "old"},
    "daniel": {"name": "Daniel", "chapters": 12, "testament": "old"},
    
    # Minor Prophets (12 books)
    "hosea": {"name": "Hosea", "chapters": 14, "testament": "old"},
    "joel": {"name": "Joel", "chapters": 3, "testament": "old"},
    "amos": {"name": "Amos", "chapters": 9, "testament": "old"},
    "obadiah": {"name": "Obadiah", "chapters": 1, "testament": "old"},
    "jonah": {"name": "Jonah", "chapters": 4, "testament": "old"},
    "micah": {"name": "Micah", "chapters": 7, "testament": "old"},
    "nahum": {"name": "Nahum", "chapters": 3, "testament": "old"},
    "habakkuk": {"name": "Habakkuk", "chapters": 3, "testament": "old"},
    "zephaniah": {"name": "Zephaniah", "chapters": 3, "testament": "old"},
    "haggai": {"name": "Haggai", "chapters": 2, "testament": "old"},
    "zechariah": {"name": "Zechariah", "chapters": 14, "testament": "old"},
    "malachi": {"name": "Malachi", "chapters": 4, "testament": "old"},
    
    # ═══ NEW TESTAMENT ═══
    
    # Gospels (4 books)
    "matthew": {"name": "Matthew", "chapters": 28, "testament": "new"},
    "mark": {"name": "Mark", "chapters": 16, "testament": "new"},
    "luke": {"name": "Luke", "chapters": 24, "testament": "new"},
    "john": {"name": "John", "chapters": 21, "testament": "new"},
    
    # History (1 book)
    "acts": {"name": "Acts", "chapters": 28, "testament": "new"},
    
    # Paul's Letters (13 books)
    "romans": {"name": "Romans", "chapters": 16, "testament": "new"},
    "1-corinthians": {"name": "1 Corinthians", "chapters": 16, "testament": "new"},
    "2-corinthians": {"name": "2 Corinthians", "chapters": 13, "testament": "new"},
    "galatians": {"name": "Galatians", "chapters": 6, "testament": "new"},
    "ephesians": {"name": "Ephesians", "chapters": 6, "testament": "new"},
    "philippians": {"name": "Philippians", "chapters": 4, "testament": "new"},
    "colossians": {"name": "Colossians", "chapters": 4, "testament": "new"},
    "1-thessalonians": {"name": "1 Thessalonians", "chapters": 5, "testament": "new"},
    "2-thessalonians": {"name": "2 Thessalonians", "chapters": 3, "testament": "new"},
    "1-timothy": {"name": "1 Timothy", "chapters": 6, "testament": "new"},
    "2-timothy": {"name": "2 Timothy", "chapters": 4, "testament": "new"},
    "titus": {"name": "Titus", "chapters": 3, "testament": "new"},
    "philemon": {"name": "Philemon", "chapters": 1, "testament": "new"},
    
    # General Letters (8 books)
    "hebrews": {"name": "Hebrews", "chapters": 13, "testament": "new"},
    "james": {"name": "James", "chapters": 5, "testament": "new"},
    "1-peter": {"name": "1 Peter", "chapters": 5, "testament": "new"},
    "2-peter": {"name": "2 Peter", "chapters": 3, "testament": "new"},
    "1-john": {"name": "1 John", "chapters": 5, "testament": "new"},
    "2-john": {"name": "2 John", "chapters": 1, "testament": "new"},
    "3-john": {"name": "3 John", "chapters": 1, "testament": "new"},
    "jude": {"name": "Jude", "chapters": 1, "testament": "new"},
    
    # Prophecy (1 book)
    "revelation": {"name": "Revelation", "chapters": 22, "testament": "new"},
}

# Reverse mapping for user input normalization
BOOK_ALIASES = {
    # Common variations
    "1 sam": "1-samuel",
    "2 sam": "2-samuel",
    "1 kgs": "1-kings",
    "2 kgs": "2-kings",
    "1 chr": "1-chronicles",
    "2 chr": "2-chronicles",
    "song of solomon": "song-of-songs",
    "song": "song-of-songs",
    "psalm": "psalms",
    "1 cor": "1-corinthians",
    "2 cor": "2-corinthians",
    "1 thess": "1-thessalonians",
    "2 thess": "2-thessalonians",
    "1 tim": "1-timothy",
    "2 tim": "2-timothy",
    "1 pet": "1-peter",
    "2 pet": "2-peter",
    "rev": "revelation",
    "mat": "matthew",
    "matt": "matthew",
    "mt": "matthew",
    "mrk": "mark",
    "mk": "mark",
    "luke": "luke",
    "luk": "luke",
    "lk": "luke",
    "jn": "john",
    "jhn": "john",
    "ps": "psalms",
    "psalm": "psalms",
    "song": "song-of-songs",
    "sos": "song-of-songs",
    "sgs": "song-of-songs",
    "isa": "isaiah",
    "jer": "jeremiah",
    "ezr": "ezra",
    "neh": "nehemiah",
    "hab": "habakkuk",
    "zeph": "zephaniah",
    "hagg": "haggai",
    "zec": "zechariah",
    "mal": "malachi",
    "rom": "romans",
    "1 cor": "1-corinthians",
    "2 cor": "2-corinthians",
    "1 corinthians": "1-corinthians",
    "2 corinthians": "2-corinthians",
    "1 thess": "1-thessalonians",
    "2 thess": "2-thessalonians",
    "1 tim": "1-timothy",
    "2 tim": "2-timothy",
    "1 pet": "1-peter",
    "2 pet": "2-peter",
    "1 john": "1-john",
    "2 john": "2-john",
    "3 john": "3-john",
    
    # Full names
    "first samuel": "1-samuel",
    "second samuel": "2-samuel",
    "first kings": "1-kings",
    "second kings": "2-kings",
    "first chronicles": "1-chronicles",
    "second chronicles": "2-chronicles",
    "first corinthians": "1-corinthians",
    "second corinthians": "2-corinthians",
    "first thessalonians": "1-thessalonians",
    "second thessalonians": "2-thessalonians",
    "first timothy": "1-timothy",
    "second timothy": "2-timothy",
    "first peter": "1-peter",
    "second peter": "2-peter",
    "first john": "1-john",
    "second john": "2-john",
    "third john": "3-john",
}


def normalize_book_name(book_input: str) -> str:
    """
    Normalize any book name variation to API format.
    
    Examples:
    - "Psalm" → "psalms"
    - "1 Cor" → "1-corinthians"
    - "Song of Solomon" → "song-of-songs"
    """
    book_lower = book_input.lower().strip()
    
    # Check aliases first
    if book_lower in BOOK_ALIASES:
        return BOOK_ALIASES[book_lower]
    
    # Check exact match
    if book_lower in BIBLE_BOOKS:
        return book_lower
    
    # Return as-is if not found (will error later)
    return book_lower


def get_book_info(book: str) -> dict:
    """Get metadata about a book"""
    normalized = normalize_book_name(book)
    return BIBLE_BOOKS.get(normalized, {})