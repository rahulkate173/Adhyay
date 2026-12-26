"""Async SQLAlchemy engine and session management for SQLite."""

from typing import AsyncGenerator
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from config import DATABASE_URL

engine = create_async_engine(
    DATABASE_URL,
    echo=False,
    future=True,
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)


class Base(DeclarativeBase):
    """Base declarative class for all ORM models."""


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency yielding an async database session."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()


async def init_db() -> None:
    """Create GranthVerse 3D tables, auto-healing legacy SQLite schemas if present."""
    import models  # noqa: F401 - register models on Base.metadata

    async with engine.begin() as conn:
        # Detect legacy schema (e.g., old `users` table missing `chapters_conquered`)
        res = await conn.execute(text("SELECT name FROM sqlite_master WHERE type='table' AND name='users'"))
        has_users = res.first() is not None
        if has_users:
            cols_res = await conn.execute(text("PRAGMA table_info(users)"))
            col_names = {row[1] for row in cols_res.fetchall()}
            if "chapters_conquered" not in col_names:
                for legacy_table in (
                    "attempts",
                    "user_chapter_progress",
                    "user_level_progress",
                    "chapter_islands",
                    "chapter_levels",
                    "levels",
                    "book_worlds",
                    "books",
                    "users",
                ):
                    await conn.execute(text(f"DROP TABLE IF EXISTS {legacy_table}"))
            elif "password_hash" not in col_names:
                await conn.execute(text("ALTER TABLE users ADD COLUMN password_hash VARCHAR(256)"))

        await conn.run_sync(Base.metadata.create_all)
