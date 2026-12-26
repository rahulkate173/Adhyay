"""Automated API verification tests for GranthVerse 3D backend."""

import os
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

TEST_DB_PATH = BACKEND_DIR / "test_granthverse.db"
if TEST_DB_PATH.exists():
    TEST_DB_PATH.unlink()

os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{TEST_DB_PATH.as_posix()}"

from fastapi.testclient import TestClient  # noqa: E402
from main import app  # noqa: E402


def run_tests() -> None:
    try:
        with TestClient(app) as client:
            health_resp = client.get("/api/health")
            assert health_resp.status_code == 200, health_resp.text
            health = health_resp.json()
            assert health["status"] == "ok"
            assert health["database_connected"] is True
            assert health["worlds_count"] == 2
            assert len(health["sarvam_products"]) == 7

            langs_resp = client.get("/api/languages")
            assert langs_resp.status_code == 200
            assert len(langs_resp.json()) == 11

            user_resp = client.post(
                "/api/users/session",
                json={"username": "VerseJudge", "preferred_language": "hi-IN"},
            )
            assert user_resp.status_code == 200
            assert user_resp.json()["chapters_conquered"] == 0

            # Auth register & login tests
            reg_resp = client.post(
                "/api/auth/register",
                json={"username": "AuthPlayer", "password": "secret123", "preferred_language": "mr-IN"},
            )
            assert reg_resp.status_code == 200, reg_resp.text
            assert reg_resp.json()["username"] == "AuthPlayer"

            dup_resp = client.post(
                "/api/auth/register",
                json={"username": "AuthPlayer", "password": "secret123", "preferred_language": "mr-IN"},
            )
            assert dup_resp.status_code == 409

            bad_login = client.post(
                "/api/auth/login",
                json={"username": "AuthPlayer", "password": "wrong"},
            )
            assert bad_login.status_code == 401

            good_login = client.post(
                "/api/auth/login",
                json={"username": "AuthPlayer", "password": "secret123"},
            )
            assert good_login.status_code == 200
            assert good_login.json()["preferred_language"] == "mr-IN"

            worlds = client.get("/api/worlds", params={"username": "VerseJudge"}).json()
            assert len(worlds) == 2
            assert worlds[0]["title"] == "Think Python"
            assert worlds[1]["title"] == "Atomic Habits"

            w1 = client.get(f"/api/worlds/{worlds[0]['id']}", params={"username": "VerseJudge"}).json()
            assert len(w1["chapters"]) == 4
            ch1 = w1["chapters"][0]
            assert ch1["world_theme"]["prop_style"] in {
                "zen_pillars",
                "cyber_nodes",
                "ancient_ruins",
                "crystal_spires",
            }
            assert len(ch1["knowledge_shards"]) == 3
            assert "<svg" in ch1["knowledge_shards"][0]["concept_svg"]
            assert ch1["status"] == "current"
            assert w1["chapters"][1]["status"] == "locked"

            prog = client.post(
                f"/api/chapters/{ch1['id']}/progress",
                json={"username": "VerseJudge", "shards_collected": [0, 1], "task_completed": False},
            )
            assert prog.status_code == 200
            assert prog.json()["shards_collected"] == [0, 1]

            lb = client.get("/api/leaderboard").json()
            assert len(lb) >= 3
            assert "chapters_conquered" in lb[0]

            # Free Book Library search (curated + Gutendex/OpenLibrary)
            curated = client.get("/api/library/search").json()
            assert len(curated) >= 5
            assert any(b["has_full_text"] is True for b in curated)

            live_search = client.get("/api/library/search", params={"q": "meditations", "source": "all"}).json()
            assert len(live_search) >= 1

            # Cached import of already-seeded book returns instantaneously without LLM call
            cached_import = client.post(
                "/api/worlds/from-library",
                json={
                    "title": "Think Python",
                    "author": "Allen B. Downey",
                    "source": "curated",
                    "language_code": "en-IN",
                    "username": "VerseJudge",
                },
            )
            assert cached_import.status_code == 200, cached_import.text
            assert cached_import.json()["title"] == "Think Python"

            # If SARVAM_API_KEY is active in .env, verify live TTS cache + Prism combat end-to-end!
            if health["sarvam_configured"]:
                narr1 = client.post(
                    f"/api/chapters/{ch1['id']}/narrate",
                    json={"text": ch1["knowledge_shards"][0]["narration_script"], "language_code": "en-IN"},
                )
                assert narr1.status_code == 200, narr1.text
                assert len(narr1.json()["audio_base64"]) > 100

                # Replay exact same line -> must hit SQLite AudioCache (0 credits)
                narr2 = client.post(
                    f"/api/chapters/{ch1['id']}/narrate",
                    json={"text": ch1["knowledge_shards"][0]["narration_script"], "language_code": "en-IN"},
                )
                assert narr2.status_code == 200
                assert narr2.json()["cache_hit"] is True

                # Test Boss Combat via text fallback (Sarvam Prism + Bulbul TTS + XP + Bridge Unlock)
                atk = client.post(
                    f"/api/chapters/{ch1['id']}/boss-attack-text",
                    json={
                        "username": "VerseJudge",
                        "answer_text": (
                            "In Python a variable is a name label or reference pointing to an object in heap memory "
                            "that has its own value and data type. Reassigning xp from 100 to 150 redirects the label "
                            "to a new 150 integer object rather than mutating 100."
                        ),
                        "language_code": "en-IN",
                    },
                )
                assert atk.status_code == 200, atk.text
                atk_data = atk.json()
                print("LIVE PRISM COMBAT:", atk_data["verdict"], "conf:", atk_data["confidence"], "xp:", atk_data["xp_awarded"])
                assert atk_data["verdict"] in ("Mastered", "Partial", "Needs Hint")

            print("ALL GRANTHVERSE 3D BACKEND TESTS PASSED!")
    finally:
        if TEST_DB_PATH.exists():
            try:
                TEST_DB_PATH.unlink()
            except OSError:
                pass


if __name__ == "__main__":
    run_tests()
