"""SQLAlchemy ORM models for GranthVerse 3D."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    password_hash: Mapped[Optional[str]] = mapped_column(String(256), nullable=True)
    total_xp: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    current_streak: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    best_streak: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    chapters_conquered: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    books_completed: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    preferred_language: Mapped[str] = mapped_column(String(16), default="en-IN", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    attempts: Mapped[List["Attempt"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    progress_records: Mapped[List["UserChapterProgress"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class BookWorld(Base):
    __tablename__ = "book_worlds"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    author: Mapped[str] = mapped_column(String(160), default="Unknown Author", nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    source_type: Mapped[str] = mapped_column(String(32), default="seeded", nullable=False)
    source_filename: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    extracted_text: Mapped[str] = mapped_column(Text, default="", nullable=False)
    accent_hex: Mapped[str] = mapped_column(String(16), default="#EA580C", nullable=False)
    total_chapters: Mapped[int] = mapped_column(Integer, default=4, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    chapters: Mapped[List["ChapterIsland"]] = relationship(
        back_populates="world",
        cascade="all, delete-orphan",
        order_by="ChapterIsland.chapter_number",
    )


class ChapterIsland(Base):
    __tablename__ = "chapter_islands"
    __table_args__ = (UniqueConstraint("world_id", "chapter_number", name="uq_world_chapter_number"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    world_id: Mapped[int] = mapped_column(ForeignKey("book_worlds.id", ondelete="CASCADE"), nullable=False, index=True)
    chapter_number: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    world_theme: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    knowledge_shards: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    task_gate: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    boss: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    xp_reward: Mapped[int] = mapped_column(Integer, default=150, nullable=False)

    world: Mapped["BookWorld"] = relationship(back_populates="chapters")
    attempts: Mapped[List["Attempt"]] = relationship(back_populates="chapter", cascade="all, delete-orphan")


class UserChapterProgress(Base):
    __tablename__ = "user_chapter_progress"
    __table_args__ = (UniqueConstraint("user_id", "chapter_id", name="uq_user_chapter_island"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    world_id: Mapped[int] = mapped_column(ForeignKey("book_worlds.id", ondelete="CASCADE"), nullable=False, index=True)
    chapter_id: Mapped[int] = mapped_column(
        ForeignKey("chapter_islands.id", ondelete="CASCADE"), nullable=False, index=True
    )
    shards_collected: Mapped[List[int]] = mapped_column(JSON, default=list, nullable=False)
    task_completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    boss_hp: Mapped[int] = mapped_column(Integer, default=100, nullable=False)
    best_verdict: Mapped[str] = mapped_column(String(32), default="Not Started", nullable=False)
    best_confidence: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    attempts_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    xp_earned: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    user: Mapped["User"] = relationship(back_populates="progress_records")


class Attempt(Base):
    __tablename__ = "attempts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    chapter_id: Mapped[int] = mapped_column(
        ForeignKey("chapter_islands.id", ondelete="CASCADE"), nullable=False, index=True
    )
    language_code: Mapped[str] = mapped_column(String(16), default="en-IN", nullable=False)
    transcript: Mapped[str] = mapped_column(Text, nullable=False)
    verdict: Mapped[str] = mapped_column(String(32), nullable=False)
    confidence: Mapped[float] = mapped_column(Float, nullable=False)
    probabilities_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    boss_damage: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    hint_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    xp_awarded: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    user: Mapped["User"] = relationship(back_populates="attempts")
    chapter: Mapped["ChapterIsland"] = relationship(back_populates="attempts")


class TranslationCache(Base):
    __tablename__ = "translation_cache"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    cache_key: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    source_language_code: Mapped[str] = mapped_column(String(16), default="en-IN", nullable=False)
    target_language_code: Mapped[str] = mapped_column(String(16), nullable=False)
    translated_text: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class AudioCache(Base):
    __tablename__ = "audio_cache"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    cache_key: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    language_code: Mapped[str] = mapped_column(String(16), nullable=False)
    speaker: Mapped[str] = mapped_column(String(64), nullable=False)
    audio_base64: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
