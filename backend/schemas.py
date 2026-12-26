"""Pydantic schemas for GranthVerse 3D REST API."""

from datetime import datetime
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class LanguageOut(BaseModel):
    code: str
    name: str
    native_name: str
    speaker: str


class HealthOut(BaseModel):
    status: str
    sarvam_configured: bool
    database_connected: bool
    worlds_count: int
    sarvam_products: List[str]


class UserProfileIn(BaseModel):
    username: str = Field(..., min_length=2, max_length=40)
    preferred_language: str = "en-IN"


class AuthRegisterIn(BaseModel):
    username: str = Field(..., min_length=2, max_length=40)
    password: str = Field(..., min_length=4, max_length=128)
    preferred_language: str = "en-IN"


class AuthLoginIn(BaseModel):
    username: str = Field(..., min_length=2, max_length=40)
    password: str = Field(..., min_length=1, max_length=128)


class UserOut(BaseModel):
    id: int
    username: str
    total_xp: int
    current_streak: int
    best_streak: int
    chapters_conquered: int
    books_completed: int
    preferred_language: str


class WorldThemeSchema(BaseModel):
    sky_hex: str
    ground_hex: str
    accent_hex: str
    prop_style: Literal["zen_pillars", "cyber_nodes", "ancient_ruins", "crystal_spires"] = "zen_pillars"


class KnowledgeShardSchema(BaseModel):
    title: str
    summary: str
    narration_script: str
    concept_svg: str


class TaskGateSchema(BaseModel):
    scenario: str
    options: List[str]
    correct_index: int
    explanation: str


class BossSchema(BaseModel):
    name: str
    title: str
    intro_speech: str
    challenge_question: str
    grading_rubric: List[str]


class ChapterIslandOut(BaseModel):
    id: int
    world_id: int
    chapter_number: int
    title: str
    world_theme: WorldThemeSchema
    knowledge_shards: List[KnowledgeShardSchema]
    task_gate: TaskGateSchema
    boss: BossSchema
    xp_reward: int
    status: Literal["locked", "current", "completed"] = "current"
    shards_collected: List[int] = Field(default_factory=list)
    task_completed: bool = False
    boss_hp: int = 100
    best_verdict: Optional[str] = None
    best_confidence: float = 0.0
    xp_earned: int = 0


class WorldSummaryOut(BaseModel):
    id: int
    title: str
    author: str
    description: str
    source_type: str
    accent_hex: str
    total_chapters: int
    completed_chapters: int = 0
    created_at: datetime


class WorldDetailOut(WorldSummaryOut):
    chapters: List[ChapterIslandOut]


class ChapterProgressIn(BaseModel):
    username: str = Field(..., min_length=2, max_length=40)
    shards_collected: List[int] = Field(default_factory=list)
    task_completed: bool = False


class NarrateRequest(BaseModel):
    text: str = Field(..., min_length=1)
    language_code: str = "en-IN"
    translate_if_needed: bool = True


class NarrateResponse(BaseModel):
    audio_base64: str
    mime_type: str = "audio/wav"
    spoken_text: str
    language_code: str
    cache_hit: bool = False


class TranslateBatchRequest(BaseModel):
    texts: List[str]
    target_language: str
    source_language: str = "en-IN"


class TranslateBatchResponse(BaseModel):
    translations: Dict[str, str]
    target_language: str


class BossAttackTextRequest(BaseModel):
    username: str = Field(..., min_length=2, max_length=40)
    answer_text: str = Field(..., min_length=1)
    language_code: str = "en-IN"


class BossAttackResponse(BaseModel):
    transcript: str
    detected_language: Optional[str] = None
    verdict: Literal["Mastered", "Partial", "Needs Hint"]
    confidence: float
    probabilities: Dict[str, float]
    rubric_score: Optional[float] = None
    boss_damage: int
    boss_hp_remaining: int
    boss_defeated: bool
    xp_awarded: int
    streak_bonus: int
    feedback_text: str
    audio_base64: Optional[str] = None
    audio_mime_type: str = "audio/wav"
    audio_cache_hit: bool = False
    unlocked_next_chapter: bool
    book_just_completed: bool
    user: UserOut


class LeaderboardEntryOut(BaseModel):
    rank: int
    username: str
    total_xp: int
    chapters_conquered: int
    books_completed: int
    best_streak: int
    current_streak: int
    preferred_language: str


class LibraryBookOut(BaseModel):
    id: str
    title: str
    author: str
    cover_url: Optional[str] = None
    source: str
    has_full_text: bool = False
    text_url: Optional[str] = None
    subjects: List[str] = Field(default_factory=list)


class WorldFromLibraryIn(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    author: str = "Unknown Author"
    source: str = "openlibrary"
    text_url: Optional[str] = None
    subjects: List[str] = Field(default_factory=list)
    language_code: str = "en-IN"
    username: Optional[str] = None
