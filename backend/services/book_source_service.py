"""Free public-domain and open-access book discovery (Gutendex + Open Library + Curated STEM)."""

from __future__ import annotations

import asyncio
import html
import re
from typing import Any, Dict, List, Optional

import httpx

GUTENDEX_SEARCH_URL = "https://gutendex.com/books/"
OPENLIBRARY_SEARCH_URL = "https://openlibrary.org/search.json"

CURATED_STARTER_BOOKS: List[Dict[str, Any]] = [
    {
        "id": "curated:think-python",
        "title": "Think Python",
        "author": "Allen B. Downey",
        "cover_url": None,
        "source": "curated",
        "has_full_text": False,
        "text_url": None,
        "subjects": ["Python", "Computer Science", "Programming"],
    },
    {
        "id": "gutenberg:132",
        "title": "The Art of War",
        "author": "Sun Tzu",
        "cover_url": "https://www.gutenberg.org/cache/epub/132/pg132.cover.medium.jpg",
        "source": "gutenberg",
        "has_full_text": True,
        "text_url": "https://www.gutenberg.org/cache/epub/132/pg132.txt",
        "subjects": ["Strategy", "Philosophy", "Classics"],
    },
    {
        "id": "gutenberg:2680",
        "title": "Meditations",
        "author": "Marcus Aurelius",
        "cover_url": "https://www.gutenberg.org/cache/epub/2680/pg2680.cover.medium.jpg",
        "source": "gutenberg",
        "has_full_text": True,
        "text_url": "https://www.gutenberg.org/cache/epub/2680/pg2680.txt",
        "subjects": ["Stoicism", "Philosophy", "Classics"],
    },
    {
        "id": "curated:byte-of-python",
        "title": "A Byte of Python",
        "author": "Swaroop C H",
        "cover_url": None,
        "source": "curated",
        "has_full_text": False,
        "text_url": None,
        "subjects": ["Python", "Tech & AI", "Beginner Coding"],
    },
    {
        "id": "curated:algorithms-concepts",
        "title": "Introduction to Algorithms Concepts",
        "author": "Open STEM Series",
        "cover_url": None,
        "source": "curated",
        "has_full_text": False,
        "text_url": None,
        "subjects": ["Algorithms", "Data Structures", "Tech & AI"],
    },
    {
        "id": "gutenberg:5001",
        "title": "Relativity: The Special and General Theory",
        "author": "Albert Einstein",
        "cover_url": "https://www.gutenberg.org/cache/epub/5001/pg5001.cover.medium.jpg",
        "source": "gutenberg",
        "has_full_text": True,
        "text_url": "https://www.gutenberg.org/cache/epub/5001/pg5001.txt",
        "subjects": ["Physics", "Science", "Classics"],
    },
    {
        "id": "gutenberg:1497",
        "title": "The Republic",
        "author": "Plato",
        "cover_url": "https://www.gutenberg.org/cache/epub/1497/pg1497.cover.medium.jpg",
        "source": "gutenberg",
        "has_full_text": True,
        "text_url": "https://www.gutenberg.org/cache/epub/1497/pg1497.txt",
        "subjects": ["Philosophy", "History", "Classics"],
    },
]


def _pick_gutenberg_text_url(formats: Dict[str, Any]) -> Optional[str]:
    preferred_keys = (
        "text/plain; charset=utf-8",
        "text/plain; charset=us-ascii",
        "text/plain",
        "text/html; charset=utf-8",
        "text/html",
    )
    for key in preferred_keys:
        val = formats.get(key)
        if isinstance(val, str) and val.startswith("http") and not val.endswith(".zip"):
            return val
    for key, val in formats.items():
        if key.startswith("text/plain") and isinstance(val, str) and val.startswith("http") and not val.endswith(".zip"):
            return val
    return None


async def search_gutendex(query: str, client: httpx.AsyncClient) -> List[Dict[str, Any]]:
    """Query Project Gutenberg books via Gutendex API."""
    try:
        resp = await client.get(GUTENDEX_SEARCH_URL, params={"search": query}, timeout=12.0)
        resp.raise_for_status()
        data = resp.json()
        results: List[Dict[str, Any]] = []
        for item in (data.get("results") or [])[:12]:
            formats = item.get("formats") or {}
            text_url = _pick_gutenberg_text_url(formats)
            authors = item.get("authors") or []
            author_name = authors[0].get("name", "Unknown Author") if authors else "Unknown Author"
            # Normalize "Last, First" -> "First Last" when unambiguous
            if ", " in author_name:
                parts = [p.strip() for p in author_name.split(",", 1)]
                if len(parts) == 2 and parts[1]:
                    author_name = f"{parts[1]} {parts[0]}"
            cover_url = formats.get("image/jpeg")
            results.append(
                {
                    "id": f"gutenberg:{item.get('id')}",
                    "title": str(item.get("title") or "Untitled").strip(),
                    "author": author_name,
                    "cover_url": cover_url if isinstance(cover_url, str) else None,
                    "source": "gutenberg",
                    "has_full_text": bool(text_url),
                    "text_url": text_url,
                    "subjects": [str(s) for s in (item.get("subjects") or [])[:4]],
                }
            )
        return results
    except Exception:
        return []


async def search_openlibrary(query: str, client: httpx.AsyncClient) -> List[Dict[str, Any]]:
    """Query modern non-fiction, tech, and academic books via Open Library Search API."""
    try:
        resp = await client.get(
            OPENLIBRARY_SEARCH_URL,
            params={"q": query, "limit": 12},
            timeout=12.0,
        )
        resp.raise_for_status()
        data = resp.json()
        results: List[Dict[str, Any]] = []
        for idx, doc in enumerate(data.get("docs") or []):
            title = str(doc.get("title") or "").strip()
            if not title:
                continue
            authors = doc.get("author_name") or []
            author_name = str(authors[0]) if authors else "Unknown Author"
            cover_i = doc.get("cover_i")
            cover_url = f"https://covers.openlibrary.org/b/id/{cover_i}-M.jpg" if cover_i else None
            key = str(doc.get("key") or f"ol-{idx}")
            results.append(
                {
                    "id": f"openlibrary:{key}",
                    "title": title,
                    "author": author_name,
                    "cover_url": cover_url,
                    "source": "openlibrary",
                    "has_full_text": False,
                    "text_url": None,
                    "subjects": [str(s) for s in (doc.get("subject") or [])[:4]],
                }
            )
        return results
    except Exception:
        return []


async def search_free_books(query: str, source: str = "all") -> List[Dict[str, Any]]:
    """Search free books across Gutendex, Open Library, and Curated STEM picks."""
    clean_q = (query or "").strip()
    src = (source or "all").lower()

    if not clean_q:
        if src == "gutenberg":
            return [b for b in CURATED_STARTER_BOOKS if b["source"] == "gutenberg"]
        if src == "openlibrary":
            return [b for b in CURATED_STARTER_BOOKS if b["source"] == "curated"]
        return list(CURATED_STARTER_BOOKS)

    async with httpx.AsyncClient(follow_redirects=True) as client:
        tasks = []
        if src in ("all", "gutenberg"):
            tasks.append(search_gutendex(clean_q, client))
        if src in ("all", "openlibrary"):
            tasks.append(search_openlibrary(clean_q, client))

        batches = await asyncio.gather(*tasks) if tasks else []

    combined: List[Dict[str, Any]] = []
    # Interleave results so both Gutenberg full-text and Open Library modern titles appear near top
    if len(batches) == 2:
        g_list, ol_list = batches
        max_len = max(len(g_list), len(ol_list))
        for i in range(max_len):
            if i < len(g_list):
                combined.append(g_list[i])
            if i < len(ol_list):
                combined.append(ol_list[i])
    elif len(batches) == 1:
        combined.extend(batches[0])

    # Include matching curated starter picks if external results are sparse
    q_lower = clean_q.lower()
    seen_titles = {item["title"].lower() for item in combined}
    for starter in CURATED_STARTER_BOOKS:
        haystack = f"{starter['title']} {starter['author']} {' '.join(starter['subjects'])}".lower()
        if q_lower in haystack and starter["title"].lower() not in seen_titles:
            combined.insert(0, starter)
            seen_titles.add(starter["title"].lower())

    return combined[:24]


def clean_gutenberg_text(raw_text: str, max_chars: int = 20000) -> str:
    """Strip Gutenberg header/footer boilerplate and sample balanced chapter content."""
    text = raw_text or ""

    # Strip HTML if text_url pointed to an HTML edition
    if "<html" in text[:1000].lower() or "<body" in text[:2000].lower():
        text = re.sub(r"<script\b[^>]*>.*?</script>", " ", text, flags=re.IGNORECASE | re.DOTALL)
        text = re.sub(r"<style\b[^>]*>.*?</style>", " ", text, flags=re.IGNORECASE | re.DOTALL)
        text = re.sub(r"<[^>]+>", " ", text)
        text = html.unescape(text)

    # Remove Project Gutenberg start/end boilerplate markers
    start_match = re.search(r"\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK.*?\*\*\*", text, re.IGNORECASE)
    if start_match:
        text = text[start_match.end() :]
    end_match = re.search(r"\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK.*", text, re.IGNORECASE)
    if end_match:
        text = text[: end_match.start()]

    text = re.sub(r"\r\n", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text).strip()

    if len(text) <= max_chars:
        return text

    # Try splitting by chapter headings to give Sarvam 105B balanced coverage across chapters
    chapter_splits = re.split(r"(?im)^(?=(?:chapter|book|part|letter)\s+(?:[ivxlcdm]+|\d+)\b)", text)
    meaningful = [chunk.strip() for chunk in chapter_splits if len(chunk.strip()) > 350]
    if len(meaningful) >= 4:
        per_chunk = max(1800, max_chars // min(6, len(meaningful)))
        sampled = [chunk[:per_chunk] for chunk in meaningful[:6]]
        return "\n\n---\n\n".join(sampled)[:max_chars]

    return text[:max_chars]


async def fetch_gutenberg_text(text_url: str) -> str:
    """Download and clean full text from Project Gutenberg via backend httpx."""
    async with httpx.AsyncClient(follow_redirects=True, timeout=20.0) as client:
        resp = await client.get(text_url)
        resp.raise_for_status()
        cleaned = clean_gutenberg_text(resp.text)
        if not cleaned or len(cleaned) < 100:
            raise ValueError("Downloaded book text was empty or too short.")
        return cleaned
