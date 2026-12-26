# GranthVerse 3D

**Sarvam AI Year-End Hackathon — Track: Resolution 04 (Learn a New Skill)**

**GranthVerse 3D** turns any book title or uploaded PDF into a **playable 3D multi-island voice-first adventure** built with **Three.js**, **FastAPI**, and **7 Sarvam AI products** across **11 Indian languages**.

---

## Architecture

```mermaid
flowchart LR
    U["Traveler (Three.js 3D World + Mic)"] -->|Book Title or PDF| FE["React 18 + Three.js + Tailwind (Vercel)"]
    FE -->|REST / Multipart| BE["FastAPI + SQLite (Render)"]

    BE -->|Document AI: sarvam-vision-v1| DOC["Extract Chapter Markdown"]
    DOC -->|Sarvam 105B: reasoning_effort=null| BP["4-Island 3D World Blueprint JSON"]
    BP -->|Mayura / Sarvam Translate| TR["11 Indian Languages (Cached)"]

    U -->|Walk into 3D Knowledge Shard| BE
    BE -->|Bulbul V4 Flash + AudioCache| TTS["Cached WAV Narration (0 Credits on Replay)"]

    U -->|Voice Boss Fight (Mic / Spacebar)| BE
    BE -->|Saaras V4 STT| STT["Indic / Code-Mix Transcript"]
    STT -->|Sarvam Prism decisions.create| PR["Calibrated Mastery & Boss Damage"]
    PR -->|Partial / Needs Hint| HINT["Sarvam 105B Conversations Hint -> Bulbul TTS"]
    PR -->|Mastered| EXP["3D Particle Explosion + XP + Unlock Glowing Bridge"]
```

---

## 7 Sarvam AI Products Integrated (`backend/services/sarvam_service.py`)
1. **Document AI (`sarvam-vision-v1`)** — Parses uploaded PDF books into reading-order Markdown.
2. **Sarvam 105B (`sarvam-105b`, `reasoning_effort=None`)** — Procedurally generates 4-island 3D world themes (`zen_pillars`, `cyber_nodes`, `ancient_ruins`, `crystal_spires`), 3 Knowledge Shards with inline SVG diagrams, Task Gates, and Boss encounters.
3. **Sarvam 105B Conversations (`sarvam-105b-conversations`)** — Generates in-character Boss taunts and Socratic hints referencing island Knowledge Shards.
4. **Saaras V4 (`saaras:v4`)** — Transcribes spoken Boss Fight answers across 22 Indian languages and code-mixed Hinglish/Tanglish.
5. **Bulbul V4 Flash (`bulbul:v4-flash`)** — Speaks Shard narrations, Boss questions, and hints as base64 WAV audio, cached locally by SHA-256 hash (`AudioCache`) so replays cost 0 extra credits.
6. **Sarvam Prism (`sarvam-prism` via `decisions.create`)** — Scores `(challenge_question, grading_rubric, user_transcript)` with calibrated probabilities to calculate Boss Damage (`Mastered` = Critical Hit +150 XP + Streak Bonus, `Partial` = Half Damage +50 XP, `Needs Hint` = Boss Counter).
7. **Mayura / Sarvam Translate** — Translates world titles, shards, task gates, and Boss dialogue across `en-IN`, `hi-IN`, `mr-IN`, `ta-IN`, `te-IN`, `kn-IN`, `ml-IN`, `bn-IN`, `gu-IN`, `pa-IN`, and `od-IN`.

---

## 3D Controls & Gameplay
- **Move:** `WASD` / `Arrow Keys` / on-screen tactile joystick
- **Step 1 (Collect 3 Knowledge Shards):** Walk into rotating 3D octahedron shards to view their SVG concept diagram and hear **Bulbul V4 Flash** narration.
- **Step 2 (Clear Task Gate):** Walk through the glowing Task Gate archway (or click **Task Gate** in the HUD) to lower the Boss's 3D force-field.
- **Step 3 (Voice Boss Fight):** Approach the hovering 3D Boss, click **Hear Boss**, then hold/click the **Mic Orb** (or press **Spacebar**) to explain your answer aloud—or use the quick text fallback.
- **Step 4 (Cross the Glowing Bridge):** Defeating a Boss triggers a 3D particle explosion and illuminates the glowing bridge to the next Chapter Island!

---

## Local Setup

1. Ensure `.env` exists in `D:\bookquest` with your `SARVAM_API_KEY`:
   ```env
   SARVAM_API_KEY=your_actual_sarvam_api_key
   ```
2. Verify Sarvam connectivity & run backend tests:
   ```powershell
   cd D:\bookquest\backend
   .\.venv\Scripts\python.exe test_sarvam.py
   .\.venv\Scripts\python.exe tests\test_api.py
   ```
3. Start the Backend:
   ```powershell
   cd D:\bookquest\backend
   .\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
   ```
4. Start the Frontend:
   ```powershell
   cd D:\bookquest\frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.

---

## Deployment
- **Backend (Render):** [`render.yaml`](render.yaml) — health check `/api/health`.
- **Frontend (Vercel):** [`frontend/vercel.json`](frontend/vercel.json) — set `VITE_API_BASE_URL` to your Render backend URL.
