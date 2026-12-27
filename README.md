# Adhyay

**Sarvam AI Year-End Hackathon — Track: Resolution 04 (Learn a New Skill)**

**Adhyay** is a **100% TypeScript full-stack** web application deployable end-to-end on **Vercel** (`frontend/` React + Three.js + Tailwind, `api/index.ts` + `server/` Hono Serverless API). It turns any book title, uploaded PDF, or free public-domain book from Gutendex / Open Library into a **playable 3D multi-island voice-first adventure** powered by **7 Sarvam AI products** across **11 Indian languages**.

---

## Architecture (100% TypeScript on Vercel)

```mermaid
flowchart LR
    U["Traveler (Three.js 3D World + Mic)"] -->|Book Title / PDF / Free Library| FE["React 18 + Three.js + Vite (frontend/)"]
    FE -->|"/api/* (Same-Origin Vercel)"| API["Hono TypeScript API (api/index.ts -> server/app.ts)"]

    API -->|Gutendex & Open Library| LIB["Free Book Discovery & Text Cleaner"]
    API -->|Document AI: sarvam-vision-v1| DOC["Extract PDF Chapter Markdown"]
    DOC -->|Sarvam 105B: reasoning_effort=null| BP["4-Island 3D World Blueprint JSON"]
    BP -->|Mayura / Sarvam Translate| TR["11 Indian Languages (Cached)"]

    U -->|Walk into 3D Knowledge Shard| API
    API -->|Bulbul V4 Flash + audio_cache| TTS["Cached WAV Narration (0 Credits on Replay)"]

    U -->|Voice Boss Fight (Mic / Spacebar)| API
    API -->|Saaras V4 STT| STT["Indic / Code-Mix Transcript"]
    STT -->|Sarvam Prism decisions.create| PR["Calibrated Mastery & Boss Damage"]
    PR -->|Partial / Needs Hint| HINT["Sarvam 105B Conversations Hint -> Bulbul TTS"]
    PR -->|Mastered| EXP["3D Particle Explosion + XP + Unlock Glowing Bridge"]
```

---

## 7 Sarvam AI Products Integrated (`server/services/sarvamService.ts`)
1. **Document AI (`sarvam-vision-v1`)** — Parses uploaded PDF books into reading-order Markdown.
2. **Sarvam 105B (`sarvam-105b`, `reasoning_effort: null`)** — Procedurally generates 4-island 3D world themes (`zen_pillars`, `cyber_nodes`, `ancient_ruins`, `crystal_spires`), 3 Knowledge Shards with inline SVG diagrams, Task Gates, and Boss encounters.
3. **Sarvam 105B Conversations (`sarvam-105b-conversations`)** — Generates in-character Boss taunts and Socratic hints referencing island Knowledge Shards.
4. **Saaras V4 (`saaras:v4`)** — Transcribes spoken Boss Fight answers across 22 Indian languages and code-mixed Hinglish/Tanglish.
5. **Bulbul V4 Flash (`bulbul:v4-flash`)** — Speaks Shard narrations, Boss questions, and hints as base64 WAV audio, cached locally by SHA-256 hash (`audio_cache`) so replays cost 0 extra credits.
6. **Sarvam Prism (`sarvam-prism` via `decisions.create`)** — Scores `(challenge_question, grading_rubric, user_transcript)` with calibrated probabilities to calculate Boss Damage (`Mastered` = Critical Hit +150 XP + Streak Bonus, `Partial` = Half Damage +50 XP, `Needs Hint` = Boss Counter).
7. **Mayura / Sarvam Translate (`mayura:v1` / `sarvam-translate:v1`)** — Translates world titles, shards, task gates, and Boss dialogue across `en-IN`, `hi-IN`, `mr-IN`, `ta-IN`, `te-IN`, `kn-IN`, `ml-IN`, `bn-IN`, `gu-IN`, `pa-IN`, and `od-IN` with `translation_cache`.

---

## Local Development (TypeScript Only)

1. Copy `.env.example` to `.env` and set `SARVAM_API_KEY`:
   ```env
   SARVAM_API_KEY=your_actual_sarvam_api_key
   ```
2. Install dependencies:
   ```bash
   npm install
   npm --prefix frontend install
   ```
3. Run tests & typecheck:
   ```bash
   npm run build
   npm run test:sarvam
   npm run test:api
   ```
4. Start both the TypeScript API (`:8000`) and Vite Frontend (`:5173`):
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173`.

---

## Single-Project Vercel Deployment

1. Import this repository in **Vercel** (root directory `.`).
2. Add Environment Variables in Vercel Project Settings:
   - `SARVAM_API_KEY` (required)
   - `TURSO_DATABASE_URL` & `TURSO_AUTH_TOKEN` (optional — for persistent cloud SQLite across serverless cold starts; falls back to `/tmp/adhyay.db` automatically if omitted)
3. Deploy — [`vercel.json`](vercel.json) builds `frontend/dist` and serves all `/api/*` routes through [`api/index.ts`](api/index.ts).
