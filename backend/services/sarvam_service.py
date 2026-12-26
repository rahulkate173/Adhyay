"""Unified Sarvam AI service integrating all 7 Sarvam products for GranthVerse 3D.

1. Document AI (sarvam-vision-v1 / doc_ai.parse) -> PDF chapter Markdown extraction
2. Sarvam 105B (sarvam-105b, reasoning_effort=None) -> Procedural 3D Book World Blueprint JSON
3. Sarvam 105B Conversations (sarvam-105b-conversations) -> In-character Boss taunts & Socratic hints
4. Saaras V4 (saaras:v4) -> Voice Boss Fight STT across 22 Indian languages + code-mix
5. Bulbul V4 Flash (bulbul:v4-flash) -> Hash-cached WAV narration (0 credits on replay)
6. Sarvam Prism (sarvam-prism via decisions.create) -> Calibrated mastery & Boss Damage scoring
7. Mayura / Sarvam Translate -> Cached translation across 11 Indian languages
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import re
from typing import Any, Dict, List, Optional, Tuple

from sarvamai import AsyncSarvamAI
from sarvamai.core.api_error import ApiError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from config import LANGUAGE_MAP, get_sarvam_api_key, is_sarvam_configured
from models import AudioCache, TranslationCache


class SarvamConfigError(Exception):
    """Raised when SARVAM_API_KEY is missing or still set to placeholder."""


class SarvamAPIError(Exception):
    """Raised when an upstream Sarvam API request fails."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.status_code = status_code


def _get_client() -> AsyncSarvamAI:
    if not is_sarvam_configured():
        raise SarvamConfigError(
            "SARVAM_API_KEY is not configured. Add your key to .env on the backend to unlock live Sarvam AI features."
        )
    return AsyncSarvamAI(api_subscription_key=get_sarvam_api_key())


def _raise_api_error(context: str, exc: Exception) -> None:
    if isinstance(exc, SarvamConfigError):
        raise exc
    if isinstance(exc, ApiError):
        status = getattr(exc, "status_code", None) or 502
        body = getattr(exc, "body", None)
        detail = str(body) if body else str(exc)
        raise SarvamAPIError(f"{context} failed (Sarvam HTTP {status}): {detail}", status_code=status) from exc
    raise SarvamAPIError(f"{context} failed: {exc}", status_code=502) from exc


def _xml_escape(text: str) -> str:
    return (
        (text or "")
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
        .replace("'", "&apos;")
    )


def _safe_hex(hex_str: str, fallback: str) -> str:
    return hex_str if re.match(r"^#[0-9a-fA-F]{6}$", (hex_str or "").strip()) else fallback


def _render_concept_svg(accent_hex: str, badge: str, title: str, node_a: str, node_b: str, caption: str) -> str:
    """Render a crisp, high-contrast Excalidraw-style inline SVG concept diagram."""
    accent = _safe_hex(accent_hex, "#EA580C")
    b = _xml_escape((badge or "IDEA")[:10])
    t = _xml_escape((title or "Concept")[:36])
    na = _xml_escape((node_a or "Input / Action")[:20])
    nb = _xml_escape((node_b or "Result / Insight")[:20])
    cap = _xml_escape((caption or "Core chapter takeaway")[:54])
    return (
        f'<svg viewBox="0 0 440 210" xmlns="http://www.w3.org/2000/svg" font-family="Inter, system-ui, sans-serif">'
        f'<rect width="440" height="210" rx="14" fill="#FFFFFF" stroke="#000000" stroke-width="2.5"/>'
        f'<rect x="18" y="14" width="84" height="24" rx="12" fill="{accent}" fill-opacity="0.14" stroke="{accent}" stroke-width="1.5"/>'
        f'<text x="60" y="30" text-anchor="middle" font-size="11" font-weight="800" fill="{accent}">{b}</text>'
        f'<text x="242" y="31" text-anchor="middle" font-size="14" font-weight="800" fill="#000000">{t}</text>'
        f'<defs><marker id="gv-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">'
        f'<path d="M 0 1 L 10 5 L 0 9 z" fill="{accent}"/></marker></defs>'
        f'<rect x="24" y="64" width="150" height="72" rx="12" fill="#FAFAFA" stroke="#000000" stroke-width="2.5"/>'
        f'<text x="99" y="104" text-anchor="middle" font-size="13" font-weight="700" fill="#000000">{na}</text>'
        f'<line x1="176" y1="100" x2="256" y2="100" stroke="{accent}" stroke-width="3" marker-end="url(#gv-arr)"/>'
        f'<rect x="266" y="64" width="150" height="72" rx="12" fill="{accent}" fill-opacity="0.12" stroke="{accent}" stroke-width="2.5"/>'
        f'<text x="341" y="104" text-anchor="middle" font-size="13" font-weight="800" fill="#000000">{nb}</text>'
        f'<text x="220" y="176" text-anchor="middle" font-size="12" font-weight="600" fill="#52525B">{cap}</text>'
        f"</svg>"
    )


def _extract_json_payload(raw_text: str) -> Dict[str, Any]:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
        if not match:
            raise
        return json.loads(match.group(0))


def _trim_for_tts(text: str, max_chars: int = 1200) -> str:
    cleaned = re.sub(r"\s+", " ", text or "").strip()
    if len(cleaned) <= max_chars:
        return cleaned
    clipped = cleaned[:max_chars]
    last_stop = max(clipped.rfind("."), clipped.rfind("।"), clipped.rfind("?"), clipped.rfind("!"))
    if last_stop > max_chars // 2:
        return clipped[: last_stop + 1]
    return clipped + "..."


# ---------------------------------------------------------------------------
# 1. Document AI (sarvam-vision-v1 / doc_ai.parse)
# ---------------------------------------------------------------------------
async def extract_pdf_text(
    pdf_bytes: bytes,
    filename: str,
    language: str = "en-IN",
    poll_timeout_seconds: int = 120,
) -> str:
    """Extract clean chapter Markdown/text from an uploaded PDF using Sarvam Document AI."""
    client = _get_client()
    try:
        job = await client.doc_ai.parse(
            file=[(filename, pdf_bytes, "application/pdf")],
            language=language,
            output_format="md",
            model="sarvam-vision-v1",
        )
        job_id = job.job_id

        elapsed = 0.0
        interval = 2.0
        terminal = {"completed", "partially_completed", "failed", "rejected"}
        status_resp = await client.doc_ai.get_status(job_id)

        while status_resp.status not in terminal and elapsed < poll_timeout_seconds:
            await asyncio.sleep(interval)
            elapsed += interval
            status_resp = await client.doc_ai.get_status(job_id)

        if status_resp.status in ("failed", "rejected"):
            err_msg = getattr(status_resp.error, "message", None) if status_resp.error else status_resp.status
            raise SarvamAPIError(f"Sarvam Document AI job {status_resp.status}: {err_msg}", status_code=502)

        if status_resp.status not in ("completed", "partially_completed"):
            raise SarvamAPIError("Sarvam Document AI timed out while parsing PDF.", status_code=504)

        results = await client.doc_ai.get_results(job_id, format="json")
        chunks: List[str] = []
        for doc in getattr(results, "documents", None) or []:
            for page in getattr(doc, "pages", None) or []:
                blocks = sorted(getattr(page, "blocks", None) or [], key=lambda b: getattr(b, "reading_order", 0) or 0)
                page_text = "\n".join((b.text or "").strip() for b in blocks if (b.text or "").strip())
                if page_text:
                    chunks.append(page_text)

        extracted = "\n\n".join(chunks).strip()
        if not extracted:
            raise SarvamAPIError("Sarvam Document AI returned no readable text blocks.", status_code=422)
        return extracted
    except Exception as exc:
        _raise_api_error("Sarvam Document AI (PDF Parse)", exc)
        raise


# ---------------------------------------------------------------------------
# 2. Sarvam 105B (sarvam-105b, reasoning_effort=None) -> 3D Book World Blueprint
# ---------------------------------------------------------------------------
WORLD_BLUEPRINT_SCHEMA: Dict[str, Any] = {
    "type": "object",
    "properties": {
        "book_title": {"type": "string"},
        "author": {"type": "string"},
        "description": {"type": "string"},
        "chapters": {
            "type": "array",
            "minItems": 4,
            "maxItems": 4,
            "items": {
                "type": "object",
                "properties": {
                    "chapter_number": {"type": "integer"},
                    "title": {"type": "string"},
                    "world_theme": {
                        "type": "object",
                        "properties": {
                            "sky_hex": {"type": "string"},
                            "ground_hex": {"type": "string"},
                            "accent_hex": {"type": "string"},
                            "prop_style": {
                                "type": "string",
                                "enum": ["zen_pillars", "cyber_nodes", "ancient_ruins", "crystal_spires"],
                            },
                        },
                        "required": ["sky_hex", "ground_hex", "accent_hex", "prop_style"],
                        "additionalProperties": False,
                    },
                    "knowledge_shards": {
                        "type": "array",
                        "minItems": 3,
                        "maxItems": 3,
                        "items": {
                            "type": "object",
                            "properties": {
                                "title": {"type": "string"},
                                "summary": {"type": "string"},
                                "narration_script": {"type": "string"},
                                "diagram_badge": {"type": "string"},
                                "diagram_from": {"type": "string"},
                                "diagram_to": {"type": "string"},
                            },
                            "required": [
                                "title",
                                "summary",
                                "narration_script",
                                "diagram_badge",
                                "diagram_from",
                                "diagram_to",
                            ],
                            "additionalProperties": False,
                        },
                    },
                    "task_gate": {
                        "type": "object",
                        "properties": {
                            "scenario": {"type": "string"},
                            "options": {
                                "type": "array",
                                "minItems": 3,
                                "maxItems": 4,
                                "items": {"type": "string"},
                            },
                            "correct_index": {"type": "integer"},
                            "explanation": {"type": "string"},
                        },
                        "required": ["scenario", "options", "correct_index", "explanation"],
                        "additionalProperties": False,
                    },
                    "boss": {
                        "type": "object",
                        "properties": {
                            "name": {"type": "string"},
                            "title": {"type": "string"},
                            "intro_speech": {"type": "string"},
                            "challenge_question": {"type": "string"},
                            "grading_rubric": {
                                "type": "array",
                                "minItems": 3,
                                "maxItems": 4,
                                "items": {"type": "string"},
                            },
                        },
                        "required": ["name", "title", "intro_speech", "challenge_question", "grading_rubric"],
                        "additionalProperties": False,
                    },
                },
                "required": ["chapter_number", "title", "world_theme", "knowledge_shards", "task_gate", "boss"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["book_title", "author", "description", "chapters"],
    "additionalProperties": False,
}

DEFAULT_THEMES = [
    {"sky_hex": "#EEF2FF", "ground_hex": "#F8FAFC", "accent_hex": "#EA580C", "prop_style": "zen_pillars"},
    {"sky_hex": "#EFF6FF", "ground_hex": "#F8FAFC", "accent_hex": "#2563EB", "prop_style": "cyber_nodes"},
    {"sky_hex": "#ECFDF5", "ground_hex": "#F8FAFC", "accent_hex": "#16A34A", "prop_style": "ancient_ruins"},
    {"sky_hex": "#F5F3FF", "ground_hex": "#F8FAFC", "accent_hex": "#7C3AED", "prop_style": "crystal_spires"},
]


async def generate_world_blueprint(
    book_name: Optional[str],
    extracted_text: Optional[str],
    language_code: str = "en-IN",
) -> Dict[str, Any]:
    """Use `sarvam-105b` (reasoning_effort=None) to build a 4-island 3D book world blueprint."""
    client = _get_client()
    lang_name = LANGUAGE_MAP.get(language_code, {}).get("name", "English (India)")

    source_context = ""
    if book_name:
        source_context += f"Book Title: {book_name.strip()}\n"
    if extracted_text:
        source_context += f"Extracted Book Text:\n{extracted_text[:16000]}\n"

    system_prompt = (
        "You are a 3D educational game architect for GranthVerse 3D. "
        "Convert the given book title or PDF text into a 4-island playable 3D adventure (Chapter 1 to Final Boss Chapter 4). "
        "For EACH chapter:\n"
        "- `world_theme`: light atmospheric `sky_hex` (e.g. #EEF2FF), clean `ground_hex` (e.g. #F8FAFC), bold `accent_hex` (#EA580C/#2563EB/#16A34A/#7C3AED), "
        "and `prop_style` (one of zen_pillars, cyber_nodes, ancient_ruins, crystal_spires).\n"
        "- `knowledge_shards`: EXACTLY 3 shards, each with `title`, 2-sentence `summary`, conversational `narration_script`, "
        "short `diagram_badge` (2-8 chars), `diagram_from` (short cause/input label), and `diagram_to` (short effect/output label).\n"
        "- `task_gate`: practical `scenario`, 3 concise `options`, 0-based `correct_index`, and 1-sentence `explanation`.\n"
        "- `boss`: thematic Boss with `name`, `title`, 1-sentence `intro_speech`, conceptual `challenge_question`, and 3 `grading_rubric` items.\n"
        f"Write all user-facing text in {lang_name} ({language_code}). Output strictly valid JSON matching the schema."
    )

    try:
        payload: Optional[Dict[str, Any]] = None
        last_err: Optional[Exception] = None
        for attempt_idx in range(2):
            response = await client.chat.completions(
                model="sarvam-105b",
                reasoning_effort=None,  # Disable reasoning traces so tokens aren't wasted
                temperature=0.35 if attempt_idx == 0 else 0.2,
                max_tokens=8192,
                response_format={
                    "type": "json_schema",
                    "json_schema": {
                        "name": "granthverse_3d_blueprint",
                        "strict": True,
                        "schema": WORLD_BLUEPRINT_SCHEMA,
                    },
                },
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": source_context},
                ],
            )
            raw_content = response.choices[0].message.content or ""
            try:
                payload = _extract_json_payload(raw_content)
                break
            except json.JSONDecodeError as je:
                last_err = je
                continue

        if payload is None:
            raise SarvamAPIError(f"Sarvam 105B returned malformed JSON: {last_err}", status_code=502)

        raw_chapters = payload.get("chapters") or []
        if not raw_chapters:
            raise SarvamAPIError("Sarvam 105B returned zero chapters.", status_code=422)

        chapters: List[Dict[str, Any]] = []
        valid_props = {"zen_pillars", "cyber_nodes", "ancient_ruins", "crystal_spires"}
        for idx, ch in enumerate(raw_chapters[:5], start=1):
            fallback_theme = DEFAULT_THEMES[(idx - 1) % len(DEFAULT_THEMES)]
            raw_theme = ch.get("world_theme") or {}
            prop_style = str(raw_theme.get("prop_style") or fallback_theme["prop_style"])
            if prop_style not in valid_props:
                prop_style = fallback_theme["prop_style"]

            accent_hex = _safe_hex(str(raw_theme.get("accent_hex") or ""), fallback_theme["accent_hex"])
            theme = {
                "sky_hex": _safe_hex(str(raw_theme.get("sky_hex") or ""), fallback_theme["sky_hex"]),
                "ground_hex": _safe_hex(str(raw_theme.get("ground_hex") or ""), fallback_theme["ground_hex"]),
                "accent_hex": accent_hex,
                "prop_style": prop_style,
            }

            raw_shards = ch.get("knowledge_shards") or []
            shards: List[Dict[str, Any]] = []
            for s_idx in range(3):
                src = raw_shards[s_idx] if s_idx < len(raw_shards) else {}
                s_title = str(src.get("title") or f"Shard {s_idx + 1}").strip()
                s_summary = str(src.get("summary") or "Core insight from this chapter.").strip()
                s_narr = str(src.get("narration_script") or s_summary).strip()
                shards.append(
                    {
                        "title": s_title,
                        "summary": s_summary,
                        "narration_script": s_narr,
                        "concept_svg": _render_concept_svg(
                            accent_hex=accent_hex,
                            badge=str(src.get("diagram_badge") or f"SHARD {s_idx + 1}"),
                            title=s_title,
                            node_a=str(src.get("diagram_from") or "Core Idea"),
                            node_b=str(src.get("diagram_to") or "Mastery"),
                            caption=s_summary,
                        ),
                    }
                )

            raw_gate = ch.get("task_gate") or {}
            options = [str(o).strip() for o in (raw_gate.get("options") or []) if str(o).strip()]
            if len(options) < 2:
                options = ["Apply the chapter principle", "Ignore the system", "Skip practice"]
            correct_idx = int(raw_gate.get("correct_index") or 0)
            if correct_idx < 0 or correct_idx >= len(options):
                correct_idx = 0

            raw_boss = ch.get("boss") or {}
            boss_name = str(raw_boss.get("name") or f"Chapter {idx} Guardian").strip()
            rubric = [str(r).strip() for r in (raw_boss.get("grading_rubric") or []) if str(r).strip()]
            if not rubric:
                rubric = ["Explains the core concept clearly", "Uses chapter reasoning"]

            chapters.append(
                {
                    "chapter_number": idx,
                    "title": str(ch.get("title") or f"Chapter {idx}").strip(),
                    "world_theme": theme,
                    "knowledge_shards": shards,
                    "task_gate": {
                        "scenario": str(raw_gate.get("scenario") or "Solve this challenge to lower the Boss shield.").strip(),
                        "options": options[:4],
                        "correct_index": correct_idx,
                        "explanation": str(raw_gate.get("explanation") or "Applying the concept unlocks mastery.").strip(),
                    },
                    "boss": {
                        "name": boss_name,
                        "title": str(raw_boss.get("title") or f"Guardian of Chapter {idx}").strip(),
                        "intro_speech": str(raw_boss.get("intro_speech") or f"I am {boss_name}! Prove your mastery!").strip(),
                        "challenge_question": str(raw_boss.get("challenge_question") or "Explain the core lesson of this island.").strip(),
                        "grading_rubric": rubric[:4],
                    },
                    "xp_reward": 150,
                }
            )

        return {
            "book_title": str(payload.get("book_title") or book_name or "Untitled 3D Book World").strip(),
            "author": str(payload.get("author") or "Unknown Author").strip(),
            "description": str(payload.get("description") or "A procedurally generated 3D GranthVerse world.").strip(),
            "chapters": chapters,
        }
    except Exception as exc:
        _raise_api_error("Sarvam 105B (3D World Blueprint)", exc)
        raise


# ---------------------------------------------------------------------------
# 3. Sarvam 105B Conversations -> Dynamic In-Character Boss Taunt / Hint
# ---------------------------------------------------------------------------
async def generate_boss_hint(
    chapter_title: str,
    boss_name: str,
    boss_title: str,
    knowledge_shards: List[Dict[str, Any]],
    challenge_question: str,
    grading_rubric: List[str],
    user_transcript: str,
    verdict: str,
    language_code: str = "en-IN",
) -> str:
    """Generate a dynamic in-character Boss taunt & Socratic hint pointing to Knowledge Shards."""
    client = _get_client()
    lang_name = LANGUAGE_MAP.get(language_code, {}).get("name", "English (India)")
    shard_titles = ", ".join(str(s.get("title", "")) for s in knowledge_shards if s.get("title"))

    system_prompt = (
        f"You are {boss_name} ({boss_title}), a dramatic yet fair 3D Island Boss in GranthVerse 3D. "
        f"Speak in natural {lang_name} ({language_code}) suitable for TTS (2 short sentences, no markdown). "
        "Acknowledge the player's attempt, reference one of the Knowledge Shards on the island, and give a helpful hint without revealing the complete answer."
    )
    user_prompt = (
        f"Chapter Island: {chapter_title}\n"
        f"Knowledge Shards: {shard_titles}\n"
        f"Challenge Question: {challenge_question}\n"
        f"Rubric: {'; '.join(grading_rubric)}\n"
        f"Player's Spoken Answer: \"{user_transcript}\"\n"
        f"Prism Verdict: {verdict}\n"
        "Respond in character now."
    )

    try:
        response = await client.chat.completions(
            model="sarvam-105b-conversations",
            temperature=0.65,
            max_tokens=160,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        )
        return (response.choices[0].message.content or "").strip()
    except Exception as exc:
        _raise_api_error("Sarvam 105B Conversations (Boss Hint)", exc)
        raise


# ---------------------------------------------------------------------------
# 4. Saaras V4 (saaras:v4) -> Speech-to-Text
# ---------------------------------------------------------------------------
ALLOWED_STT_MIMES = {
    "audio/mpeg",
    "audio/mp3",
    "audio/mpeg3",
    "audio/x-mpeg-3",
    "audio/x-mp3",
    "audio/wav",
    "audio/x-wav",
    "audio/wave",
    "audio/pcm_s16le",
    "audio/l16",
    "audio/raw",
    "application/octet-stream",
    "audio/aac",
    "audio/x-aac",
    "audio/aiff",
    "audio/x-aiff",
    "audio/ogg",
    "audio/opus",
    "audio/flac",
    "audio/x-flac",
    "audio/mp4",
    "audio/x-m4a",
    "audio/amr",
    "audio/x-ms-wma",
    "audio/webm",
    "video/webm",
}


def _normalize_audio_mime(mime_type: Optional[str], filename: str) -> str:
    """Strip `;codecs=...` parameters rejected by Sarvam STT multipart validation."""
    base = (mime_type or "").split(";")[0].strip().lower()
    if base in ALLOWED_STT_MIMES:
        return base
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    return {
        "webm": "audio/webm",
        "ogg": "audio/ogg",
        "opus": "audio/opus",
        "wav": "audio/wav",
        "mp3": "audio/mpeg",
        "mp4": "audio/mp4",
        "m4a": "audio/x-m4a",
    }.get(ext, "audio/webm")


async def transcribe_audio(
    audio_bytes: bytes,
    filename: str = "boss_attack.webm",
    mime_type: str = "audio/webm",
    language_code: str = "en-IN",
) -> Tuple[str, Optional[str]]:
    """Transcribe Boss Fight voice answers using `saaras:v4`."""
    client = _get_client()
    mode = "codemix" if language_code != "en-IN" else "transcribe"
    clean_mime = _normalize_audio_mime(mime_type, filename)
    try:
        response = await client.speech_to_text.transcribe(
            file=(filename, audio_bytes, clean_mime),
            model="saaras:v4",
            mode=mode,
            language_code=language_code,
        )
        transcript = (response.transcript or "").strip()
        detected = getattr(response, "language_code", None) or language_code
        return transcript, detected
    except Exception as exc:
        _raise_api_error("Saaras V4 (Speech-to-Text)", exc)
        raise


# ---------------------------------------------------------------------------
# 5. Bulbul V4 Flash (bulbul:v4-flash) -> Hash-Cached WAV TTS (0 credits on replay)
# ---------------------------------------------------------------------------
async def synthesize_speech_cached(
    text: str,
    language_code: str,
    db: AsyncSession,
) -> Tuple[str, bool]:
    """Synthesize speech via `bulbul:v4-flash` with local hash-based SQLite AudioCache."""
    lang_meta = LANGUAGE_MAP.get(language_code, LANGUAGE_MAP["en-IN"])
    speaker = lang_meta["speaker"]
    safe_text = _trim_for_tts(text)
    if not safe_text:
        raise SarvamAPIError("Cannot synthesize empty narration text.", status_code=400)

    digest = hashlib.sha256(f"{language_code}::{speaker}::{safe_text}".encode("utf-8")).hexdigest()
    cached = (await db.execute(select(AudioCache).where(AudioCache.cache_key == digest))).scalar_one_or_none()
    if cached:
        return cached.audio_base64, True

    client = _get_client()
    try:
        response = await client.text_to_speech.convert(
            text=safe_text,
            language_code=language_code,
            model="bulbul:v4-flash",
            speaker=speaker,
            output_audio_codec="wav",
            enable_preprocessing=True,
        )
        if not response.audios:
            raise SarvamAPIError("Bulbul V4 Flash returned empty audio.", status_code=502)
        audio_b64 = response.audios[0]
    except Exception as exc:
        _raise_api_error("Bulbul V4 Flash (Text-to-Speech)", exc)
        raise

    db.add(
        AudioCache(
            cache_key=digest,
            language_code=language_code,
            speaker=speaker,
            audio_base64=audio_b64,
        )
    )
    await db.commit()
    return audio_b64, False


# ---------------------------------------------------------------------------
# 6. Sarvam Prism (sarvam-prism via decisions.create) -> Combat Grader
# ---------------------------------------------------------------------------
async def evaluate_boss_attack_with_prism(
    challenge_question: str,
    grading_rubric: List[str],
    user_transcript: str,
    chapter_context: str,
) -> Dict[str, Any]:
    """Score spoken Boss Fight answers with Sarvam Prism calibrated probabilities."""
    client = _get_client()
    rubric_lines = "\n".join(f"- {item}" for item in grading_rubric)
    state_text = (
        f"Chapter Island Context:\n{chapter_context}\n\n"
        f"Boss Challenge Question:\n{challenge_question}\n\n"
        f"Grading Rubric:\n{rubric_lines}\n\n"
        f"Player's Spoken Answer:\n\"{user_transcript}\""
    )

    try:
        response = await client.decisions.create(
            model="sarvam-prism",
            state=state_text,
            questions={
                "mastery_tier": {
                    "type": "choice",
                    "instructions": (
                        "Evaluate how well the player's spoken answer satisfies the grading rubric. "
                        "Code-mixed Indian English (Hinglish, Tanglish, etc.) is completely valid if the concept is accurate."
                    ),
                    "criteria": {
                        "Mastered": "Clearly and accurately explains the core concept and covers almost all rubric points.",
                        "Partial": "Shows partial understanding or hits some rubric points, but misses key reasoning.",
                        "Needs Hint": "Off-topic, very incomplete, factually wrong, or too vague.",
                    },
                },
                "rubric_coverage": {
                    "type": "score",
                    "instructions": "Rate mastery from 0 (none) to 4 (complete).",
                    "criteria": ["0", "1", "2", "3", "4"],
                },
            },
        )

        tier_ans = response.answers["mastery_tier"]
        score_ans = response.answers["rubric_coverage"]
        probs = dict(getattr(tier_ans, "probabilities", {}) or {})
        mastered_prob = float(probs.get("Mastered", 0.0))
        partial_prob = float(probs.get("Partial", 0.0))

        calibrated = round(min(1.0, max(0.0, mastered_prob + 0.5 * partial_prob)), 4)
        if calibrated >= 0.70 or (getattr(tier_ans, "choice", "") == "Mastered" and mastered_prob >= 0.65):
            verdict = "Mastered"
            confidence = round(max(mastered_prob, calibrated), 4)
        elif calibrated >= 0.40 or getattr(tier_ans, "choice", "") == "Partial":
            verdict = "Partial"
            confidence = round(calibrated, 4)
        else:
            verdict = "Needs Hint"
            confidence = round(calibrated, 4)

        return {
            "verdict": verdict,
            "confidence": confidence,
            "probabilities": {
                "Mastered": round(float(probs.get("Mastered", 0.0)), 4),
                "Partial": round(float(probs.get("Partial", 0.0)), 4),
                "Needs Hint": round(float(probs.get("Needs Hint", 0.0)), 4),
            },
            "rubric_score": float(getattr(score_ans, "score", 0.0)),
        }
    except Exception as exc:
        _raise_api_error("Sarvam Prism (Boss Grading)", exc)
        raise


# ---------------------------------------------------------------------------
# 7. Mayura / Sarvam Translate -> Cached Multilingual Translation
# ---------------------------------------------------------------------------
async def translate_text_cached(
    text: str,
    target_language_code: str,
    db: AsyncSession,
    source_language_code: str = "en-IN",
) -> str:
    """Translate text via Mayura / Sarvam Translate with SQLite caching."""
    clean_text = (text or "").strip()
    if not clean_text or target_language_code == source_language_code:
        return clean_text

    digest = hashlib.sha256(
        f"{source_language_code}::{target_language_code}::{clean_text}".encode("utf-8")
    ).hexdigest()

    cached = (
        await db.execute(select(TranslationCache).where(TranslationCache.cache_key == digest))
    ).scalar_one_or_none()
    if cached:
        return cached.translated_text

    client = _get_client()
    translated: Optional[str] = None
    last_exc: Optional[Exception] = None
    for model_name, mode_name in (("mayura:v1", "modern-colloquial"), ("sarvam-translate:v1", "formal")):
        try:
            resp = await client.text.translate(
                input=clean_text,
                source_language_code=source_language_code,
                target_language_code=target_language_code,
                model=model_name,
                mode=mode_name,
            )
            translated = (resp.translated_text or "").strip()
            if translated:
                break
        except Exception as exc:
            last_exc = exc
            continue

    if not translated:
        assert last_exc is not None
        _raise_api_error("Mayura / Sarvam Translate", last_exc)

    db.add(
        TranslationCache(
            cache_key=digest,
            source_language_code=source_language_code,
            target_language_code=target_language_code,
            translated_text=translated,
        )
    )
    await db.commit()
    return translated
