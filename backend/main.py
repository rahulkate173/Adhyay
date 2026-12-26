"""GranthVerse 3D — FastAPI Backend Application."""

from __future__ import annotations

from contextlib import asynccontextmanager
import hashlib
import hmac
import secrets
from typing import Dict, List, Optional

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from config import CORS_ORIGINS, LANGUAGE_MAP, SUPPORTED_LANGUAGES, is_sarvam_configured
from database import AsyncSessionLocal, get_db, init_db
from models import Attempt, BookWorld, ChapterIsland, User, UserChapterProgress
from schemas import (
    AuthLoginIn,
    AuthRegisterIn,
    BossAttackResponse,
    BossAttackTextRequest,
    BossSchema,
    ChapterIslandOut,
    ChapterProgressIn,
    HealthOut,
    KnowledgeShardSchema,
    LanguageOut,
    LeaderboardEntryOut,
    LibraryBookOut,
    NarrateRequest,
    NarrateResponse,
    TaskGateSchema,
    TranslateBatchRequest,
    TranslateBatchResponse,
    UserOut,
    UserProfileIn,
    WorldDetailOut,
    WorldFromLibraryIn,
    WorldSummaryOut,
    WorldThemeSchema,
)
from seed_data import seed_database
from services.book_source_service import fetch_gutenberg_text, search_free_books
from services.sarvam_service import (
    SarvamAPIError,
    SarvamConfigError,
    evaluate_boss_attack_with_prism,
    extract_pdf_text,
    generate_boss_hint,
    generate_world_blueprint,
    synthesize_speech_cached,
    transcribe_audio,
    translate_text_cached,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await init_db()
    async with AsyncSessionLocal() as db:
        await seed_database(db)
    yield


app = FastAPI(
    title="GranthVerse 3D API",
    description="Turn any book or PDF into a playable 3D voice-first multi-island world powered by 7 Sarvam AI products.",
    version="3.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(SarvamConfigError)
async def sarvam_config_exception_handler(_request, exc: SarvamConfigError):
    return JSONResponse(status_code=503, content={"detail": str(exc), "error_type": "sarvam_config_error"})


@app.exception_handler(SarvamAPIError)
async def sarvam_api_exception_handler(_request, exc: SarvamAPIError):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": str(exc), "error_type": "sarvam_api_error"},
    )


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _validate_language(language_code: str) -> str:
    return language_code if language_code in LANGUAGE_MAP else "en-IN"


def _user_to_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        username=user.username,
        total_xp=user.total_xp,
        current_streak=user.current_streak,
        best_streak=user.best_streak,
        chapters_conquered=user.chapters_conquered,
        books_completed=user.books_completed,
        preferred_language=user.preferred_language,
    )


async def _get_or_create_user(db: AsyncSession, username: str, preferred_language: str = "en-IN") -> User:
    clean_name = username.strip()
    if len(clean_name) < 2:
        raise HTTPException(status_code=400, detail="Username must be at least 2 characters.")
    user = (await db.execute(select(User).where(User.username == clean_name))).scalar_one_or_none()
    if user:
        return user
    user = User(username=clean_name, preferred_language=_validate_language(preferred_language))
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


def _build_chapters_out(
    chapters: List[ChapterIsland],
    progress_map: Dict[int, UserChapterProgress],
) -> List[ChapterIslandOut]:
    result: List[ChapterIslandOut] = []
    previous_completed = True

    for ch in sorted(chapters, key=lambda x: x.chapter_number):
        prog = progress_map.get(ch.id)
        is_completed = bool(prog and prog.completed)
        if is_completed:
            status = "completed"
        elif previous_completed or ch.chapter_number == 1:
            status = "current"
        else:
            status = "locked"

        result.append(
            ChapterIslandOut(
                id=ch.id,
                world_id=ch.world_id,
                chapter_number=ch.chapter_number,
                title=ch.title,
                world_theme=WorldThemeSchema(**(ch.world_theme or {})),
                knowledge_shards=[KnowledgeShardSchema(**s) for s in (ch.knowledge_shards or [])],
                task_gate=TaskGateSchema(**(ch.task_gate or {})),
                boss=BossSchema(**(ch.boss or {})),
                xp_reward=ch.xp_reward,
                status=status,
                shards_collected=list(prog.shards_collected) if prog else [],
                task_completed=bool(prog.task_completed) if prog else False,
                boss_hp=prog.boss_hp if prog else 100,
                best_verdict=prog.best_verdict if prog else None,
                best_confidence=prog.best_confidence if prog else 0.0,
                xp_earned=prog.xp_earned if prog else 0,
            )
        )
        previous_completed = is_completed
    return result


async def _process_boss_attack(
    db: AsyncSession,
    user: User,
    chapter: ChapterIsland,
    transcript: str,
    detected_language: Optional[str],
    language_code: str,
) -> BossAttackResponse:
    """Shared Boss Combat pipeline: Saaras -> Sarvam Prism -> Boss HP/Explosion -> 105B Hint -> Bulbul TTS -> XP."""
    boss_data = dict(chapter.boss or {})
    boss_name = str(boss_data.get("name") or "Island Boss")
    boss_title = str(boss_data.get("title") or "Chapter Guardian")
    challenge_question = str(boss_data.get("challenge_question") or "")
    grading_rubric = list(boss_data.get("grading_rubric") or [])
    shard_context = "; ".join(
        f"{s.get('title', '')}: {s.get('summary', '')}" for s in (chapter.knowledge_shards or [])
    )

    prism_result = await evaluate_boss_attack_with_prism(
        challenge_question=challenge_question,
        grading_rubric=grading_rubric,
        user_transcript=transcript,
        chapter_context=f"{chapter.title}: {shard_context}",
    )

    verdict = prism_result["verdict"]
    confidence = prism_result["confidence"]
    probabilities = prism_result["probabilities"]
    rubric_score = prism_result.get("rubric_score")

    progress = (
        await db.execute(
            select(UserChapterProgress).where(
                UserChapterProgress.user_id == user.id,
                UserChapterProgress.chapter_id == chapter.id,
            )
        )
    ).scalar_one_or_none()

    if not progress:
        progress = UserChapterProgress(
            user_id=user.id,
            world_id=chapter.world_id,
            chapter_id=chapter.id,
            shards_collected=[0, 1, 2],
            task_completed=True,
            boss_hp=100,
            best_verdict="Not Started",
            best_confidence=0.0,
            attempts_count=0,
            completed=False,
            xp_earned=0,
        )
        db.add(progress)

    was_completed = progress.completed
    progress.attempts_count += 1
    if confidence > progress.best_confidence:
        progress.best_confidence = confidence

    boss_damage = 0
    xp_awarded = 0
    streak_bonus = 0
    unlocked_next = False
    book_just_completed = False

    if verdict == "Mastered":
        boss_damage = progress.boss_hp if progress.boss_hp > 0 else 100
        progress.boss_hp = 0
        user.current_streak += 1
        user.best_streak = max(user.best_streak, user.current_streak)
        streak_bonus = min(50, user.current_streak * 10)

        if not was_completed:
            target_xp = max(chapter.xp_reward, 150) + streak_bonus
            xp_awarded = max(0, target_xp - progress.xp_earned)
            progress.completed = True
            progress.best_verdict = "Mastered"
            progress.xp_earned += xp_awarded
            user.chapters_conquered += 1
            unlocked_next = True

            total_chapters = (
                await db.execute(
                    select(func.count(ChapterIsland.id)).where(ChapterIsland.world_id == chapter.world_id)
                )
            ).scalar_one()
            await db.flush()
            completed_chapters = (
                await db.execute(
                    select(func.count(UserChapterProgress.id)).where(
                        UserChapterProgress.user_id == user.id,
                        UserChapterProgress.world_id == chapter.world_id,
                        UserChapterProgress.completed.is_(True),
                    )
                )
            ).scalar_one()
            if completed_chapters >= total_chapters:
                user.books_completed += 1
                book_just_completed = True
        else:
            xp_awarded = 25
            progress.xp_earned += xp_awarded

        user.total_xp += xp_awarded
        victory_en = (
            f"Critical hit! You shattered {boss_name} and earned {xp_awarded} XP! "
            + ("You conquered the entire book world!" if book_just_completed else "The glowing bridge to the next island is now open!")
        )
        feedback_text = await translate_text_cached(victory_en, language_code, db, "en-IN")
    elif verdict == "Partial":
        boss_damage = 50
        progress.boss_hp = max(0, progress.boss_hp - 50)
        if not was_completed:
            progress.best_verdict = "Partial"

        if progress.boss_hp == 0 and not was_completed:
            xp_awarded = max(0, chapter.xp_reward - progress.xp_earned)
            progress.completed = True
            progress.xp_earned += xp_awarded
            user.total_xp += xp_awarded
            user.chapters_conquered += 1
            unlocked_next = True
            feedback_text = await translate_text_cached(
                f"Final strike! {boss_name} fell and you earned {xp_awarded} XP! The next island bridge is lit!",
                language_code,
                db,
                "en-IN",
            )
        else:
            if progress.xp_earned < 50:
                xp_awarded = 50 - progress.xp_earned
                progress.xp_earned += xp_awarded
                user.total_xp += xp_awarded
            feedback_text = await generate_boss_hint(
                chapter_title=chapter.title,
                boss_name=boss_name,
                boss_title=boss_title,
                knowledge_shards=list(chapter.knowledge_shards or []),
                challenge_question=challenge_question,
                grading_rubric=grading_rubric,
                user_transcript=transcript,
                verdict=verdict,
                language_code=language_code,
            )
    else:
        boss_damage = 0
        user.current_streak = 0
        if not was_completed and progress.best_verdict == "Not Started":
            progress.best_verdict = "Needs Hint"
        feedback_text = await generate_boss_hint(
            chapter_title=chapter.title,
            boss_name=boss_name,
            boss_title=boss_title,
            knowledge_shards=list(chapter.knowledge_shards or []),
            challenge_question=challenge_question,
            grading_rubric=grading_rubric,
            user_transcript=transcript,
            verdict=verdict,
            language_code=language_code,
        )

    audio_base64: Optional[str] = None
    audio_cache_hit = False
    try:
        audio_base64, audio_cache_hit = await synthesize_speech_cached(feedback_text, language_code, db)
    except (SarvamConfigError, SarvamAPIError):
        audio_base64 = None

    db.add(
        Attempt(
            user_id=user.id,
            chapter_id=chapter.id,
            language_code=language_code,
            transcript=transcript,
            verdict=verdict,
            confidence=confidence,
            probabilities_json=probabilities,
            boss_damage=boss_damage,
            hint_text=feedback_text,
            xp_awarded=xp_awarded,
        )
    )
    await db.commit()
    await db.refresh(user)

    return BossAttackResponse(
        transcript=transcript,
        detected_language=detected_language,
        verdict=verdict,
        confidence=confidence,
        probabilities=probabilities,
        rubric_score=rubric_score,
        boss_damage=boss_damage,
        boss_hp_remaining=progress.boss_hp,
        boss_defeated=progress.boss_hp == 0 or progress.completed,
        xp_awarded=xp_awarded,
        streak_bonus=streak_bonus,
        feedback_text=feedback_text,
        audio_base64=audio_base64,
        audio_mime_type="audio/wav",
        audio_cache_hit=audio_cache_hit,
        unlocked_next_chapter=unlocked_next,
        book_just_completed=book_just_completed,
        user=_user_to_out(user),
    )


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------
@app.get("/api/health", response_model=HealthOut)
async def health_check(db: AsyncSession = Depends(get_db)):
    worlds_count = (await db.execute(select(func.count(BookWorld.id)))).scalar_one()
    return HealthOut(
        status="ok",
        sarvam_configured=is_sarvam_configured(),
        database_connected=True,
        worlds_count=worlds_count,
        sarvam_products=[
            "Document AI (sarvam-vision-v1)",
            "Sarvam 105B (sarvam-105b)",
            "Sarvam 105B Conversations (sarvam-105b-conversations)",
            "Saaras V4 (saaras:v4)",
            "Bulbul V4 Flash (bulbul:v4-flash)",
            "Sarvam Prism (sarvam-prism)",
            "Mayura / Sarvam Translate",
        ],
    )


@app.get("/api/languages", response_model=List[LanguageOut])
async def list_languages():
    return [LanguageOut(**lang) for lang in SUPPORTED_LANGUAGES]


def _hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"pbkdf2_sha256${salt}${dk.hex()}"


def _verify_password(password: str, stored_hash: Optional[str]) -> bool:
    if not stored_hash or "$" not in stored_hash:
        return False
    parts = stored_hash.split("$", 2)
    if len(parts) != 3 or parts[0] != "pbkdf2_sha256":
        return False
    _, salt, expected_hex = parts
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return hmac.compare_digest(dk.hex(), expected_hex)


@app.post("/api/auth/register", response_model=UserOut)
async def register_user(payload: AuthRegisterIn, db: AsyncSession = Depends(get_db)):
    clean_name = payload.username.strip()
    if len(clean_name) < 2:
        raise HTTPException(status_code=400, detail="Username must be at least 2 characters.")
    existing = (await db.execute(select(User).where(User.username == clean_name))).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Username already exists. Please sign in instead.")

    user = User(
        username=clean_name,
        password_hash=_hash_password(payload.password),
        preferred_language=_validate_language(payload.preferred_language),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return _user_to_out(user)


@app.post("/api/auth/login", response_model=UserOut)
async def login_user(payload: AuthLoginIn, db: AsyncSession = Depends(get_db)):
    clean_name = payload.username.strip()
    user = (await db.execute(select(User).where(User.username == clean_name))).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid username or password.")
    if not user.password_hash:
        raise HTTPException(
            status_code=401,
            detail="This profile is a guest/demo profile with no password. Use Instant Judge Entry or register a new account.",
        )
    if not _verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid username or password.")
    return _user_to_out(user)


@app.post("/api/users/session", response_model=UserOut)
async def create_or_get_user(payload: UserProfileIn, db: AsyncSession = Depends(get_db)):
    user = await _get_or_create_user(db, payload.username, payload.preferred_language)
    valid_lang = _validate_language(payload.preferred_language)
    if user.preferred_language != valid_lang:
        user.preferred_language = valid_lang
        await db.commit()
        await db.refresh(user)
    return _user_to_out(user)


@app.get("/api/worlds", response_model=List[WorldSummaryOut])
async def list_worlds(username: Optional[str] = Query(default=None), db: AsyncSession = Depends(get_db)):
    worlds = (await db.execute(select(BookWorld).order_by(BookWorld.id.asc()))).scalars().all()
    completed_by_world: Dict[int, int] = {}

    if username:
        user = (await db.execute(select(User).where(User.username == username.strip()))).scalar_one_or_none()
        if user:
            rows = (
                await db.execute(
                    select(UserChapterProgress.world_id, func.count(UserChapterProgress.id))
                    .where(
                        UserChapterProgress.user_id == user.id,
                        UserChapterProgress.completed.is_(True),
                    )
                    .group_by(UserChapterProgress.world_id)
                )
            ).all()
            completed_by_world = {world_id: cnt for world_id, cnt in rows}

    return [
        WorldSummaryOut(
            id=w.id,
            title=w.title,
            author=w.author,
            description=w.description,
            source_type=w.source_type,
            accent_hex=w.accent_hex,
            total_chapters=w.total_chapters,
            completed_chapters=completed_by_world.get(w.id, 0),
            created_at=w.created_at,
        )
        for w in worlds
    ]


@app.get("/api/worlds/{world_id}", response_model=WorldDetailOut)
async def get_world_detail(
    world_id: int,
    username: Optional[str] = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    world = (
        await db.execute(select(BookWorld).options(selectinload(BookWorld.chapters)).where(BookWorld.id == world_id))
    ).scalar_one_or_none()
    if not world:
        raise HTTPException(status_code=404, detail="3D Book World not found.")

    progress_map: Dict[int, UserChapterProgress] = {}
    if username:
        user = (await db.execute(select(User).where(User.username == username.strip()))).scalar_one_or_none()
        if user:
            rows = (
                await db.execute(
                    select(UserChapterProgress).where(
                        UserChapterProgress.user_id == user.id,
                        UserChapterProgress.world_id == world.id,
                    )
                )
            ).scalars().all()
            progress_map = {row.chapter_id: row for row in rows}

    chapters_out = _build_chapters_out(world.chapters, progress_map)
    completed_chapters = sum(1 for ch in chapters_out if ch.status == "completed")

    return WorldDetailOut(
        id=world.id,
        title=world.title,
        author=world.author,
        description=world.description,
        source_type=world.source_type,
        accent_hex=world.accent_hex,
        total_chapters=world.total_chapters,
        completed_chapters=completed_chapters,
        created_at=world.created_at,
        chapters=chapters_out,
    )


@app.post("/api/worlds/create", response_model=WorldDetailOut)
async def create_world(
    book_name: Optional[str] = Form(default=None),
    author: Optional[str] = Form(default=None),
    language_code: str = Form(default="en-IN"),
    file: Optional[UploadFile] = File(default=None),
    db: AsyncSession = Depends(get_db),
):
    """Create a procedural 3D multi-island book world from either a book title or uploaded PDF."""
    clean_name = (book_name or "").strip()
    if not clean_name and not file:
        raise HTTPException(status_code=400, detail="Enter a book name or upload a PDF file.")

    valid_lang = _validate_language(language_code)
    extracted_text: Optional[str] = None
    source_filename: Optional[str] = None
    source_type = "book_name"

    if file and file.filename:
        filename = file.filename
        if not filename.lower().endswith(".pdf") and file.content_type != "application/pdf":
            raise HTTPException(status_code=400, detail="Please upload a valid PDF file.")
        pdf_bytes = await file.read()
        if not pdf_bytes:
            raise HTTPException(status_code=400, detail="Uploaded PDF is empty.")
        if len(pdf_bytes) > 25 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="PDF exceeds 25 MB limit.")

        source_filename = filename
        source_type = "pdf"
        extracted_text = await extract_pdf_text(pdf_bytes=pdf_bytes, filename=filename, language=valid_lang)
        if not clean_name:
            clean_name = filename.rsplit(".", 1)[0].replace("_", " ").replace("-", " ").title()

    blueprint = await generate_world_blueprint(
        book_name=clean_name,
        extracted_text=extracted_text,
        language_code=valid_lang,
    )

    chapters = blueprint["chapters"]
    accent = chapters[0]["world_theme"]["accent_hex"] if chapters else "#EA580C"

    world = BookWorld(
        title=clean_name or blueprint["book_title"],
        author=(author or "").strip() or blueprint["author"],
        description=blueprint["description"],
        source_type=source_type,
        source_filename=source_filename,
        extracted_text=(extracted_text or "")[:50000],
        accent_hex=accent,
        total_chapters=len(chapters),
    )
    db.add(world)
    await db.flush()

    created_chapters: List[ChapterIsland] = []
    for ch in chapters:
        island = ChapterIsland(
            world_id=world.id,
            chapter_number=ch["chapter_number"],
            title=ch["title"],
            world_theme=ch["world_theme"],
            knowledge_shards=ch["knowledge_shards"],
            task_gate=ch["task_gate"],
            boss=ch["boss"],
            xp_reward=ch["xp_reward"],
        )
        db.add(island)
        created_chapters.append(island)

    await db.commit()
    await db.refresh(world)
    for island in created_chapters:
        await db.refresh(island)

    return WorldDetailOut(
        id=world.id,
        title=world.title,
        author=world.author,
        description=world.description,
        source_type=world.source_type,
        accent_hex=world.accent_hex,
        total_chapters=world.total_chapters,
        completed_chapters=0,
        created_at=world.created_at,
        chapters=_build_chapters_out(created_chapters, {}),
    )


@app.get("/api/library/search", response_model=List[LibraryBookOut])
async def search_library(
    q: str = Query(default=""),
    source: str = Query(default="all"),
):
    """Search free books via Gutendex (Project Gutenberg), Open Library, and Curated STEM picks."""
    items = await search_free_books(query=q, source=source)
    return [LibraryBookOut(**item) for item in items]


@app.post("/api/worlds/from-library", response_model=WorldDetailOut)
async def create_world_from_library(payload: WorldFromLibraryIn, db: AsyncSession = Depends(get_db)):
    """Import a free book from Gutendex/Open Library/Curated shelf and generate (or load cached) 3D World."""
    clean_title = payload.title.strip()
    valid_lang = _validate_language(payload.language_code)

    # 1. SQLite Cache Check by title (instant load on repeat clicks!)
    cached_world = (
        await db.execute(
            select(BookWorld)
            .options(selectinload(BookWorld.chapters))
            .where(func.lower(BookWorld.title) == clean_title.lower())
            .limit(1)
        )
    ).scalar_one_or_none()

    if cached_world:
        progress_map: Dict[int, UserChapterProgress] = {}
        if payload.username:
            user = (
                await db.execute(select(User).where(User.username == payload.username.strip()))
            ).scalar_one_or_none()
            if user:
                rows = (
                    await db.execute(
                        select(UserChapterProgress).where(
                            UserChapterProgress.user_id == user.id,
                            UserChapterProgress.world_id == cached_world.id,
                        )
                    )
                ).scalars().all()
                progress_map = {row.chapter_id: row for row in rows}
        chapters_out = _build_chapters_out(cached_world.chapters, progress_map)
        return WorldDetailOut(
            id=cached_world.id,
            title=cached_world.title,
            author=cached_world.author,
            description=cached_world.description,
            source_type=cached_world.source_type,
            accent_hex=cached_world.accent_hex,
            total_chapters=cached_world.total_chapters,
            completed_chapters=sum(1 for c in chapters_out if c.status == "completed"),
            created_at=cached_world.created_at,
            chapters=chapters_out,
        )

    # 2. Fetch full text if Gutenberg text_url is provided (graceful metadata fallback on timeout)
    extracted_text: Optional[str] = None
    if payload.text_url:
        try:
            extracted_text = await fetch_gutenberg_text(payload.text_url)
        except Exception:
            extracted_text = None

    if not extracted_text:
        subjects_str = ", ".join(payload.subjects) if payload.subjects else "General Knowledge"
        extracted_text = f"Book Title: {clean_title}\nAuthor: {payload.author}\nSubjects: {subjects_str}"

    blueprint = await generate_world_blueprint(
        book_name=clean_title,
        extracted_text=extracted_text,
        language_code=valid_lang,
    )

    chapters = blueprint["chapters"]
    accent = chapters[0]["world_theme"]["accent_hex"] if chapters else "#EA580C"

    world = BookWorld(
        title=clean_title,
        author=payload.author.strip() or blueprint["author"],
        description=blueprint["description"],
        source_type=payload.source or "library",
        extracted_text=extracted_text[:50000],
        accent_hex=accent,
        total_chapters=len(chapters),
    )
    db.add(world)
    await db.flush()

    created_chapters: List[ChapterIsland] = []
    for ch in chapters:
        island = ChapterIsland(
            world_id=world.id,
            chapter_number=ch["chapter_number"],
            title=ch["title"],
            world_theme=ch["world_theme"],
            knowledge_shards=ch["knowledge_shards"],
            task_gate=ch["task_gate"],
            boss=ch["boss"],
            xp_reward=ch["xp_reward"],
        )
        db.add(island)
        created_chapters.append(island)

    await db.commit()
    await db.refresh(world)
    for island in created_chapters:
        await db.refresh(island)

    return WorldDetailOut(
        id=world.id,
        title=world.title,
        author=world.author,
        description=world.description,
        source_type=world.source_type,
        accent_hex=world.accent_hex,
        total_chapters=world.total_chapters,
        completed_chapters=0,
        created_at=world.created_at,
        chapters=_build_chapters_out(created_chapters, {}),
    )


@app.post("/api/chapters/{chapter_id}/progress")
async def save_chapter_progress(chapter_id: int, payload: ChapterProgressIn, db: AsyncSession = Depends(get_db)):
    chapter = (await db.execute(select(ChapterIsland).where(ChapterIsland.id == chapter_id))).scalar_one_or_none()
    if not chapter:
        raise HTTPException(status_code=404, detail="Chapter island not found.")

    user = await _get_or_create_user(db, payload.username)
    prog = (
        await db.execute(
            select(UserChapterProgress).where(
                UserChapterProgress.user_id == user.id,
                UserChapterProgress.chapter_id == chapter.id,
            )
        )
    ).scalar_one_or_none()

    if not prog:
        prog = UserChapterProgress(
            user_id=user.id,
            world_id=chapter.world_id,
            chapter_id=chapter.id,
            shards_collected=sorted(set(payload.shards_collected)),
            task_completed=payload.task_completed,
            boss_hp=100,
        )
        db.add(prog)
    else:
        prog.shards_collected = sorted(set(prog.shards_collected or []) | set(payload.shards_collected))
        prog.task_completed = prog.task_completed or payload.task_completed

    await db.commit()
    return {"status": "ok", "shards_collected": prog.shards_collected, "task_completed": prog.task_completed}


@app.post("/api/translate/batch", response_model=TranslateBatchResponse)
async def translate_batch(payload: TranslateBatchRequest, db: AsyncSession = Depends(get_db)):
    target_lang = _validate_language(payload.target_language)
    source_lang = _validate_language(payload.source_language)
    translations: Dict[str, str] = {}
    for text in payload.texts[:40]:
        clean = (text or "").strip()
        if not clean:
            continue
        translations[clean] = await translate_text_cached(
            text=clean,
            target_language_code=target_lang,
            db=db,
            source_language_code=source_lang,
        )
    return TranslateBatchResponse(translations=translations, target_language=target_lang)


@app.post("/api/chapters/{chapter_id}/narrate", response_model=NarrateResponse)
async def narrate_chapter_line(chapter_id: int, payload: NarrateRequest, db: AsyncSession = Depends(get_db)):
    chapter = (await db.execute(select(ChapterIsland).where(ChapterIsland.id == chapter_id))).scalar_one_or_none()
    if not chapter:
        raise HTTPException(status_code=404, detail="Chapter island not found.")

    lang_code = _validate_language(payload.language_code)
    spoken_text = payload.text.strip()
    if payload.translate_if_needed and lang_code != "en-IN":
        spoken_text = await translate_text_cached(spoken_text, lang_code, db, "en-IN")

    audio_b64, cache_hit = await synthesize_speech_cached(spoken_text, lang_code, db)
    return NarrateResponse(
        audio_base64=audio_b64,
        mime_type="audio/wav",
        spoken_text=spoken_text,
        language_code=lang_code,
        cache_hit=cache_hit,
    )


@app.post("/api/chapters/{chapter_id}/boss-attack", response_model=BossAttackResponse)
async def boss_attack_voice(
    chapter_id: int,
    audio: UploadFile = File(...),
    username: str = Form(...),
    language_code: str = Form(default="en-IN"),
    db: AsyncSession = Depends(get_db),
):
    chapter = (await db.execute(select(ChapterIsland).where(ChapterIsland.id == chapter_id))).scalar_one_or_none()
    if not chapter:
        raise HTTPException(status_code=404, detail="Chapter island not found.")

    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Recorded audio is empty. Hold the mic or Spacebar and speak clearly.")

    lang_code = _validate_language(language_code)
    user = await _get_or_create_user(db, username, lang_code)

    transcript, detected_lang = await transcribe_audio(
        audio_bytes=audio_bytes,
        filename=audio.filename or "boss_attack.webm",
        mime_type=audio.content_type or "audio/webm",
        language_code=lang_code,
    )
    if not transcript:
        raise HTTPException(
            status_code=422,
            detail="No speech detected in audio. Hold the mic and speak clearly, or use the text fallback.",
        )

    return await _process_boss_attack(
        db=db,
        user=user,
        chapter=chapter,
        transcript=transcript,
        detected_language=detected_lang,
        language_code=lang_code,
    )


@app.post("/api/chapters/{chapter_id}/boss-attack-text", response_model=BossAttackResponse)
async def boss_attack_text(
    chapter_id: int,
    payload: BossAttackTextRequest,
    db: AsyncSession = Depends(get_db),
):
    chapter = (await db.execute(select(ChapterIsland).where(ChapterIsland.id == chapter_id))).scalar_one_or_none()
    if not chapter:
        raise HTTPException(status_code=404, detail="Chapter island not found.")

    lang_code = _validate_language(payload.language_code)
    user = await _get_or_create_user(db, payload.username, lang_code)
    transcript = payload.answer_text.strip()
    if not transcript:
        raise HTTPException(status_code=400, detail="Answer text cannot be empty.")

    return await _process_boss_attack(
        db=db,
        user=user,
        chapter=chapter,
        transcript=transcript,
        detected_language=lang_code,
        language_code=lang_code,
    )


@app.get("/api/leaderboard", response_model=List[LeaderboardEntryOut])
async def get_leaderboard(limit: int = Query(default=25, ge=1, le=100), db: AsyncSession = Depends(get_db)):
    users = (
        await db.execute(
            select(User)
            .order_by(
                User.total_xp.desc(),
                User.books_completed.desc(),
                User.chapters_conquered.desc(),
                User.best_streak.desc(),
                User.id.asc(),
            )
            .limit(limit)
        )
    ).scalars().all()

    return [
        LeaderboardEntryOut(
            rank=idx,
            username=u.username,
            total_xp=u.total_xp,
            chapters_conquered=u.chapters_conquered,
            books_completed=u.books_completed,
            best_streak=u.best_streak,
            current_streak=u.current_streak,
            preferred_language=u.preferred_language,
        )
        for idx, u in enumerate(users, start=1)
    ]
