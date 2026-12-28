import crypto from 'node:crypto';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { isSarvamConfigured, LANGUAGE_MAP, SUPPORTED_LANGUAGES } from './config.js';
import { type DbClient, type DbRow, ensureDbReady, getDatabaseBackendLabel } from './db.js';
import { fetchGutenbergText, fetchPermittedPdfBytes, searchFreeBooks, SOURCE_CAPABILITIES } from './services/bookSourceService.js';
import {
  type ChapterOutlineItem,
  type DomainMode,
  evaluateBossAttackWithPrism,
  extractPdfText,
  generateBookIndexAndChapter1,
  generateBossHint,
  generateSingleChapterIsland,
  SarvamAPIError,
  SarvamConfigError,
  splitBookIntoIndexAndChapters,
  synthesizeSpeechCached,
  transcribeAudio,
  translateTextCached,
} from './services/sarvamService.js';

export const app = new Hono().basePath('/api');

app.use(
  '*',
  cors({
    origin: '*',
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  }),
);

app.onError((err, c) => {
  if (err instanceof SarvamConfigError) {
    return c.json({ detail: err.message, error_type: 'sarvam_config_error' }, 503);
  }
  if (err instanceof SarvamAPIError) {
    const code = (err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 502) as 502;
    return c.json({ detail: err.message, error_type: 'sarvam_api_error' }, code);
  }
  console.error('Unhandled API error:', err);
  return c.json(
    { detail: err instanceof Error ? err.message : 'Internal server error' },
    500,
  );
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function validateLanguage(code: string | undefined | null): string {
  return code && code in LANGUAGE_MAP ? code : 'en-IN';
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const dk = crypto.pbkdf2Sync(password, salt, 120_000, 32, 'sha256').toString('hex');
  return `pbkdf2_sha256$${salt}$${dk}`;
}

function verifyPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash || !storedHash.includes('$')) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2_sha256') return false;
  const [, salt, expectedHex] = parts;
  const dk = crypto.pbkdf2Sync(password, salt, 120_000, 32, 'sha256').toString('hex');
  return crypto.timingSafeEqual(Buffer.from(dk, 'hex'), Buffer.from(expectedHex, 'hex'));
}

function rowToUserOut(row: DbRow) {
  return {
    id: Number(row.id),
    username: String(row.username),
    total_xp: Number(row.total_xp),
    current_streak: Number(row.current_streak),
    best_streak: Number(row.best_streak),
    chapters_conquered: Number(row.chapters_conquered),
    books_completed: Number(row.books_completed),
    preferred_language: String(row.preferred_language),
  };
}

async function getOrCreateUser(db: DbClient, username: string, preferredLanguage = 'en-IN'): Promise<DbRow> {
  const cleanName = (username || '').trim();
  if (cleanName.length < 2) {
    throw new SarvamAPIError('Username must be at least 2 characters.', 400);
  }
  const existing = await db.execute({ sql: 'SELECT * FROM users WHERE username = ? LIMIT 1', args: [cleanName] });
  if (existing.rows.length > 0) return existing.rows[0];

  const lang = validateLanguage(preferredLanguage);
  await db.execute({
    sql: 'INSERT INTO users (username, preferred_language) VALUES (?, ?)',
    args: [cleanName, lang],
  });
  const created = await db.execute({ sql: 'SELECT * FROM users WHERE username = ? LIMIT 1', args: [cleanName] });
  return created.rows[0];
}

function buildChaptersOut(chapters: DbRow[], progressMap: Map<number, DbRow>) {
  const sorted = [...chapters].sort((a, b) => Number(a.chapter_number) - Number(b.chapter_number));
  let previousCompleted = true;

  return sorted.map((ch) => {
    const chId = Number(ch.id);
    const prog = progressMap.get(chId);
    const isCompleted = Boolean(prog && Number(prog.completed) === 1);

    let status: 'locked' | 'current' | 'completed';
    if (isCompleted) status = 'completed';
    else if (previousCompleted || Number(ch.chapter_number) === 1) status = 'current';
    else status = 'locked';

    previousCompleted = isCompleted;

    return {
      id: chId,
      world_id: Number(ch.world_id),
      chapter_number: Number(ch.chapter_number),
      title: String(ch.title),
      world_theme: JSON.parse(String(ch.world_theme_json)),
      knowledge_shards: JSON.parse(String(ch.knowledge_shards_json)),
      task_gate: JSON.parse(String(ch.task_gate_json)),
      boss: JSON.parse(String(ch.boss_json)),
      xp_reward: Number(ch.xp_reward),
      status,
      shards_collected: prog ? JSON.parse(String(prog.shards_collected_json || '[]')) : [],
      task_completed: Boolean(prog && Number(prog.task_completed) === 1),
      boss_hp: prog ? Number(prog.boss_hp) : 100,
      best_verdict: prog ? String(prog.best_verdict) : null,
      best_confidence: prog ? Number(prog.best_confidence) : 0.0,
      xp_earned: prog ? Number(prog.xp_earned) : 0,
    };
  });
}

async function getWorldDetailResponse(db: DbClient, worldRow: DbRow, username?: string) {
  const worldId = Number(worldRow.id);
  const chRes = await db.execute({
    sql: 'SELECT * FROM chapter_islands WHERE world_id = ? ORDER BY chapter_number ASC',
    args: [worldId],
  });

  const progressMap = new Map<number, DbRow>();
  if (username) {
    const userRes = await db.execute({
      sql: 'SELECT id FROM users WHERE username = ? LIMIT 1',
      args: [username.trim()],
    });
    if (userRes.rows.length > 0) {
      const userId = Number(userRes.rows[0].id);
      const progRes = await db.execute({
        sql: 'SELECT * FROM user_chapter_progress WHERE user_id = ? AND world_id = ?',
        args: [userId, worldId],
      });
      for (const r of progRes.rows) {
        progressMap.set(Number(r.chapter_id), r);
      }
    }
  }

  const chaptersOut = buildChaptersOut(chRes.rows, progressMap);
  const completedChapters = chaptersOut.filter((c) => c.status === 'completed').length;
  let chapterOutline: ChapterOutlineItem[] = [];
  try {
    chapterOutline = JSON.parse(String(worldRow.chapter_outline_json || '[]'));
  } catch {
    chapterOutline = [];
  }
  if (chapterOutline.length === 0) {
    chapterOutline = chaptersOut.map((c) => ({
      chapter_number: c.chapter_number,
      title: c.title,
      focus_summary: '',
    }));
  }

  return {
    id: worldId,
    title: String(worldRow.title),
    author: String(worldRow.author),
    description: String(worldRow.description),
    source_type: String(worldRow.source_type),
    accent_hex: String(worldRow.accent_hex),
    total_chapters: Math.max(Number(worldRow.total_chapters), chapterOutline.length, chaptersOut.length),
    completed_chapters: completedChapters,
    created_at: String(worldRow.created_at),
    chapter_outline: chapterOutline,
    chapters: chaptersOut,
  };
}

async function insertWorldWithChapters(
  db: DbClient,
  params: {
    title: string;
    author: string;
    description: string;
    sourceType: string;
    sourceFilename?: string | null;
    extractedText: string;
    accentHex: string;
    totalChapters: number;
    chapterOutline: ChapterOutlineItem[];
    chapters: any[];
  },
): Promise<DbRow> {
  const insertWorld = await db.execute({
    sql: `INSERT INTO book_worlds (title, author, description, source_type, source_filename, extracted_text, accent_hex, total_chapters, chapter_outline_json)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      params.title,
      params.author,
      params.description,
      params.sourceType,
      params.sourceFilename || null,
      params.extractedText.slice(0, 50000),
      params.accentHex,
      params.totalChapters,
      JSON.stringify(params.chapterOutline),
    ],
  });
  const worldId = Number(insertWorld.lastInsertRowid);

  for (const ch of params.chapters) {
    await db.execute({
      sql: `INSERT INTO chapter_islands (world_id, chapter_number, title, world_theme_json, knowledge_shards_json, task_gate_json, boss_json, xp_reward)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        worldId,
        ch.chapter_number,
        ch.title,
        JSON.stringify(ch.world_theme),
        JSON.stringify(ch.knowledge_shards),
        JSON.stringify(ch.task_gate),
        JSON.stringify(ch.boss),
        ch.xp_reward,
      ],
    });
  }

  const worldRes = await db.execute({ sql: 'SELECT * FROM book_worlds WHERE id = ? LIMIT 1', args: [worldId] });
  return worldRes.rows[0];
}

async function processBossAttack(
  db: DbClient,
  userRow: DbRow,
  chapterRow: DbRow,
  transcript: string,
  detectedLanguage: string,
  languageCode: string,
  overrideQuestion?: string,
  overrideRubric?: string[],
) {
  const userId = Number(userRow.id);
  const chapterId = Number(chapterRow.id);
  const worldId = Number(chapterRow.world_id);
  const xpReward = Number(chapterRow.xp_reward);
  const chapterTitle = String(chapterRow.title);

  const bossData = JSON.parse(String(chapterRow.boss_json));
  const shards = JSON.parse(String(chapterRow.knowledge_shards_json)) as Array<{
    title?: string;
    summary?: string;
  }>;

  const bossName = String(bossData.name || 'Island Boss');
  const bossTitle = String(bossData.title || 'Chapter Guardian');
  const challengeQuestion = (overrideQuestion || '').trim() || String(bossData.challenge_question || '');
  const gradingRubric =
    Array.isArray(overrideRubric) && overrideRubric.length > 0
      ? overrideRubric.map(String)
      : Array.isArray(bossData.grading_rubric)
      ? bossData.grading_rubric.map(String)
      : [];
  const shardContext = shards.map((s) => `${s.title || ''}: ${s.summary || ''}`).join('; ');

  const prism = await evaluateBossAttackWithPrism({
    challengeQuestion,
    gradingRubric,
    userTranscript: transcript,
    chapterContext: `${chapterTitle}: ${shardContext}`,
  });

  const progRes = await db.execute({
    sql: 'SELECT * FROM user_chapter_progress WHERE user_id = ? AND chapter_id = ? LIMIT 1',
    args: [userId, chapterId],
  });

  let bossHp = 100;
  let bestConfidence = 0;
  let attemptsCount = 0;
  let wasCompleted = false;
  let xpEarned = 0;
  let bestVerdict = 'Not Started';

  if (progRes.rows.length > 0) {
    const p = progRes.rows[0];
    bossHp = Number(p.boss_hp);
    bestConfidence = Number(p.best_confidence);
    attemptsCount = Number(p.attempts_count);
    wasCompleted = Number(p.completed) === 1;
    xpEarned = Number(p.xp_earned);
    bestVerdict = String(p.best_verdict);
  } else {
    await db.execute({
      sql: `INSERT INTO user_chapter_progress (user_id, world_id, chapter_id, shards_collected_json, task_completed, boss_hp)
            VALUES (?, ?, ?, '[0,1,2]', 1, 100)`,
      args: [userId, worldId, chapterId],
    });
  }

  attemptsCount += 1;
  if (prism.confidence > bestConfidence) bestConfidence = prism.confidence;

  let currentStreak = Number(userRow.current_streak);
  let bestStreak = Number(userRow.best_streak);
  let chaptersConquered = Number(userRow.chapters_conquered);
  let booksCompleted = Number(userRow.books_completed);
  let totalXp = Number(userRow.total_xp);

  let bossDamage = 0;
  let xpAwarded = 0;
  let streakBonus = 0;
  let unlockedNext = false;
  let bookJustCompleted = false;
  let completedNow = wasCompleted;
  let feedbackText = '';

  if (prism.verdict === 'Mastered') {
    bossDamage = bossHp > 0 ? bossHp : 100;
    bossHp = 0;
    currentStreak += 1;
    bestStreak = Math.max(bestStreak, currentStreak);
    streakBonus = Math.min(50, currentStreak * 10);

    if (!wasCompleted) {
      const targetXp = Math.max(xpReward, 150) + streakBonus;
      xpAwarded = Math.max(0, targetXp - xpEarned);
      completedNow = true;
      bestVerdict = 'Mastered';
      xpEarned += xpAwarded;
      chaptersConquered += 1;
      unlockedNext = true;
    } else {
      xpAwarded = 25;
      xpEarned += xpAwarded;
    }

    totalXp += xpAwarded;
  } else if (prism.verdict === 'Partial') {
    bossDamage = 50;
    bossHp = Math.max(0, bossHp - 50);
    if (!wasCompleted) bestVerdict = 'Partial';

    if (bossHp === 0 && !wasCompleted) {
      xpAwarded = Math.max(0, xpReward - xpEarned);
      completedNow = true;
      bestVerdict = 'Mastered';
      xpEarned += xpAwarded;
      totalXp += xpAwarded;
      chaptersConquered += 1;
      unlockedNext = true;
    } else {
      if (xpEarned < 50) {
        xpAwarded = 50 - xpEarned;
        xpEarned += xpAwarded;
        totalXp += xpAwarded;
      }
      feedbackText = await generateBossHint({
        chapterTitle,
        bossName,
        bossTitle,
        knowledgeShards: shards,
        challengeQuestion,
        gradingRubric,
        userTranscript: transcript,
        verdict: prism.verdict,
        languageCode,
      });
    }
  } else {
    bossDamage = 0;
    currentStreak = 0;
    if (!wasCompleted && bestVerdict === 'Not Started') bestVerdict = 'Needs Hint';
    feedbackText = await generateBossHint({
      chapterTitle,
      bossName,
      bossTitle,
      knowledgeShards: shards,
      challengeQuestion,
      gradingRubric,
      userTranscript: transcript,
      verdict: prism.verdict,
      languageCode,
    });
  }

  await db.execute({
    sql: `UPDATE user_chapter_progress
          SET boss_hp = ?, best_verdict = ?, best_confidence = ?, attempts_count = ?, completed = ?, xp_earned = ?, updated_at = datetime('now')
          WHERE user_id = ? AND chapter_id = ?`,
    args: [bossHp, bestVerdict, bestConfidence, attemptsCount, completedNow ? 1 : 0, xpEarned, userId, chapterId],
  });

  if (unlockedNext) {
    const totalRes = await db.execute({
      sql: 'SELECT COUNT(*) AS cnt FROM chapter_islands WHERE world_id = ?',
      args: [worldId],
    });
    const doneRes = await db.execute({
      sql: 'SELECT COUNT(*) AS cnt FROM user_chapter_progress WHERE user_id = ? AND world_id = ? AND completed = 1',
      args: [userId, worldId],
    });
    if (Number(doneRes.rows[0].cnt) >= Number(totalRes.rows[0].cnt)) {
      booksCompleted += 1;
      bookJustCompleted = true;
    }
  }

  if (!feedbackText) {
    const victoryEn =
      prism.verdict === 'Partial'
        ? `Final strike! ${bossName} fell and you earned ${xpAwarded} XP! The next island bridge is lit!`
        : `Critical hit! You shattered ${bossName} and earned ${xpAwarded} XP! ` +
          (bookJustCompleted
            ? 'You conquered the entire book world!'
            : 'The glowing bridge to the next island is now open!');
    feedbackText = await translateTextCached(victoryEn, languageCode, db, 'en-IN');
  }

  await db.execute({
    sql: `UPDATE users
          SET total_xp = ?, current_streak = ?, best_streak = ?, chapters_conquered = ?, books_completed = ?, updated_at = datetime('now')
          WHERE id = ?`,
    args: [totalXp, currentStreak, bestStreak, chaptersConquered, booksCompleted, userId],
  });

  let audioBase64: string | null = null;
  let audioCacheHit = false;
  try {
    const tts = await synthesizeSpeechCached(feedbackText, languageCode, db);
    audioBase64 = tts.audioBase64;
    audioCacheHit = tts.cacheHit;
  } catch (err) {
    if (!(err instanceof SarvamConfigError) && !(err instanceof SarvamAPIError)) throw err;
  }

  await db.execute({
    sql: `INSERT INTO attempts (user_id, chapter_id, language_code, transcript, verdict, confidence, probabilities_json, boss_damage, hint_text, xp_awarded)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      userId,
      chapterId,
      languageCode,
      transcript,
      prism.verdict,
      prism.confidence,
      JSON.stringify(prism.probabilities),
      bossDamage,
      feedbackText,
      xpAwarded,
    ],
  });

  const refreshedUser = await db.execute({ sql: 'SELECT * FROM users WHERE id = ? LIMIT 1', args: [userId] });

  return {
    transcript,
    detected_language: detectedLanguage,
    verdict: prism.verdict,
    confidence: prism.confidence,
    probabilities: prism.probabilities,
    rubric_score: prism.rubric_score,
    boss_damage: bossDamage,
    boss_hp_remaining: bossHp,
    boss_defeated: bossHp === 0 || completedNow,
    xp_awarded: xpAwarded,
    streak_bonus: streakBonus,
    feedback_text: feedbackText,
    audio_base64: audioBase64,
    audio_mime_type: 'audio/wav',
    audio_cache_hit: audioCacheHit,
    unlocked_next_chapter: unlockedNext,
    book_just_completed: bookJustCompleted,
    user: rowToUserOut(refreshedUser.rows[0]),
  };
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------
app.get('/health', async (c) => {
  const db = await ensureDbReady();
  const res = await db.execute('SELECT COUNT(*) AS cnt FROM book_worlds');
  return c.json({
    status: 'ok',
    sarvam_configured: isSarvamConfigured(),
    database_connected: true,
    database_backend: getDatabaseBackendLabel(),
    worlds_count: Number(res.rows[0].cnt),
    sarvam_products: [
      'Document AI (sarvam-vision-v1)',
      'Sarvam 105B (sarvam-105b)',
      'Sarvam 105B Conversations (sarvam-105b-conversations)',
      'Saaras V4 (saaras:v4)',
      'Bulbul V4 Flash (bulbul:v4-flash)',
      'Sarvam Prism (sarvam-prism)',
      'Mayura / Sarvam Translate',
    ],
  });
});

app.get('/languages', (c) => {
  return c.json(SUPPORTED_LANGUAGES);
});

app.post('/auth/register', async (c) => {
  const db = await ensureDbReady();
  const body = await c.req.json<{ username?: string; password?: string; preferred_language?: string }>();
  const cleanName = (body.username || '').trim();
  const password = body.password || '';
  if (cleanName.length < 2) return c.json({ detail: 'Username must be at least 2 characters.' }, 400);
  if (password.length < 4) return c.json({ detail: 'Password must be at least 4 characters.' }, 400);

  const existing = await db.execute({ sql: 'SELECT id FROM users WHERE username = ? LIMIT 1', args: [cleanName] });
  if (existing.rows.length > 0) {
    return c.json({ detail: 'Username already exists. Please sign in instead.' }, 409);
  }

  const lang = validateLanguage(body.preferred_language);
  await db.execute({
    sql: 'INSERT INTO users (username, password_hash, preferred_language) VALUES (?, ?, ?)',
    args: [cleanName, hashPassword(password), lang],
  });
  const created = await db.execute({ sql: 'SELECT * FROM users WHERE username = ? LIMIT 1', args: [cleanName] });
  return c.json(rowToUserOut(created.rows[0]));
});

app.post('/auth/login', async (c) => {
  const db = await ensureDbReady();
  const body = await c.req.json<{ username?: string; password?: string }>();
  const cleanName = (body.username || '').trim();
  const password = body.password || '';

  const res = await db.execute({ sql: 'SELECT * FROM users WHERE username = ? LIMIT 1', args: [cleanName] });
  if (res.rows.length === 0) {
    return c.json({ detail: 'Invalid username or password.' }, 401);
  }
  const user = res.rows[0];
  if (!user.password_hash) {
    return c.json(
      {
        detail:
          'This profile is a guest/demo profile with no password. Use Instant Judge Entry or register a new account.',
      },
      401,
    );
  }
  if (!verifyPassword(password, String(user.password_hash))) {
    return c.json({ detail: 'Invalid username or password.' }, 401);
  }
  return c.json(rowToUserOut(user));
});

app.post('/users/session', async (c) => {
  const db = await ensureDbReady();
  const body = await c.req.json<{ username?: string; preferred_language?: string }>();
  const cleanName = (body.username || '').trim();
  if (cleanName.length < 2) return c.json({ detail: 'Username must be at least 2 characters.' }, 400);

  let user = await getOrCreateUser(db, cleanName, validateLanguage(body.preferred_language));
  const validLang = validateLanguage(body.preferred_language);
  if (String(user.preferred_language) !== validLang) {
    await db.execute({
      sql: 'UPDATE users SET preferred_language = ? WHERE id = ?',
      args: [validLang, Number(user.id)],
    });
    const refreshed = await db.execute({ sql: 'SELECT * FROM users WHERE id = ? LIMIT 1', args: [Number(user.id)] });
    user = refreshed.rows[0];
  }
  return c.json(rowToUserOut(user));
});

app.get('/worlds', async (c) => {
  const db = await ensureDbReady();
  const username = c.req.query('username');
  const worldsRes = await db.execute('SELECT * FROM book_worlds ORDER BY id ASC');

  const completedByWorld = new Map<number, number>();
  if (username) {
    const userRes = await db.execute({
      sql: 'SELECT id FROM users WHERE username = ? LIMIT 1',
      args: [username.trim()],
    });
    if (userRes.rows.length > 0) {
      const counts = await db.execute({
        sql: 'SELECT world_id, COUNT(*) AS cnt FROM user_chapter_progress WHERE user_id = ? AND completed = 1 GROUP BY world_id',
        args: [Number(userRes.rows[0].id)],
      });
      for (const r of counts.rows) {
        completedByWorld.set(Number(r.world_id), Number(r.cnt));
      }
    }
  }

  return c.json(
    worldsRes.rows.map((w) => ({
      id: Number(w.id),
      title: String(w.title),
      author: String(w.author),
      description: String(w.description),
      source_type: String(w.source_type),
      accent_hex: String(w.accent_hex),
      total_chapters: Number(w.total_chapters),
      completed_chapters: completedByWorld.get(Number(w.id)) || 0,
      created_at: String(w.created_at),
    })),
  );
});

app.get('/worlds/:worldId', async (c) => {
  const db = await ensureDbReady();
  const worldId = Number(c.req.param('worldId'));
  const username = c.req.query('username');

  const res = await db.execute({ sql: 'SELECT * FROM book_worlds WHERE id = ? LIMIT 1', args: [worldId] });
  if (res.rows.length === 0) return c.json({ detail: '3D Book World not found.' }, 404);

  return c.json(await getWorldDetailResponse(db, res.rows[0], username));
});

app.post('/worlds/create', async (c) => {
  const db = await ensureDbReady();
  const form = await c.req.formData();

  const rawBookName = form.get('book_name');
  const rawAuthor = form.get('author');
  const rawLang = form.get('language_code');
  const rawFile = form.get('file');

  let cleanName = typeof rawBookName === 'string' ? rawBookName.trim() : '';
  const authorInput = typeof rawAuthor === 'string' ? rawAuthor.trim() : '';
  const validLang = validateLanguage(typeof rawLang === 'string' ? rawLang : 'en-IN');

  const fileObj = rawFile && typeof rawFile === 'object' && 'arrayBuffer' in rawFile ? (rawFile as File) : null;
  if (!cleanName && !fileObj) {
    return c.json({ detail: 'Enter a book name or upload a PDF file.' }, 400);
  }

  let extractedText: string | null = null;
  let sourceFilename: string | null = null;
  let sourceType = 'book_name';

  if (fileObj && fileObj.name) {
    const filename = fileObj.name;
    if (!filename.toLowerCase().endsWith('.pdf') && fileObj.type !== 'application/pdf') {
      return c.json({ detail: 'Please upload a valid PDF file.' }, 400);
    }
    const pdfBuffer = Buffer.from(await fileObj.arrayBuffer());
    if (pdfBuffer.length === 0) return c.json({ detail: 'Uploaded PDF is empty.' }, 400);
    if (pdfBuffer.length > 25 * 1024 * 1024) return c.json({ detail: 'PDF exceeds 25 MB limit.' }, 413);

    sourceFilename = filename;
    sourceType = 'pdf';
    extractedText = await extractPdfText(pdfBuffer, filename, validLang);
    if (!cleanName) {
      cleanName = filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    }
  }

  const slices = extractedText ? splitBookIntoIndexAndChapters(extractedText) : { index_text: '', chapters_map: {} };
  const blueprint = await generateBookIndexAndChapter1({
    bookName: cleanName || null,
    indexText: slices.index_text,
    chapter1Text: slices.chapters_map['1'] || extractedText || '',
    languageCode: validLang,
  });
  const accent = blueprint.chapter_1.world_theme.accent_hex || '#EA580C';
  const storedPayload = JSON.stringify({
    domain_mode: blueprint.domain_mode,
    index_text: slices.index_text,
    chapters_map: slices.chapters_map,
  });

  const worldRow = await insertWorldWithChapters(db, {
    title: cleanName || blueprint.book_title,
    author: authorInput || blueprint.author,
    description: blueprint.description,
    sourceType,
    sourceFilename,
    extractedText: storedPayload,
    accentHex: accent,
    totalChapters: blueprint.chapter_outline.length,
    chapterOutline: blueprint.chapter_outline,
    chapters: [blueprint.chapter_1],
  });

  return c.json(await getWorldDetailResponse(db, worldRow));
});

app.get('/library/sources', (c) => {
  return c.json(SOURCE_CAPABILITIES);
});

app.get('/library/search', async (c) => {
  const q = c.req.query('q') || '';
  const source = c.req.query('source') || 'all';
  const page = Number(c.req.query('page') || 1);
  const items = await searchFreeBooks(q, source, page);
  return c.json(items);
});

app.post('/worlds/from-library', async (c) => {
  const db = await ensureDbReady();
  const body = await c.req.json<{
    title?: string;
    author?: string;
    source?: string;
    text_url?: string | null;
    pdf_url?: string | null;
    attribution?: string;
    license?: string;
    description?: string | null;
    subjects?: string[];
    language_code?: string;
    username?: string;
  }>();

  const cleanTitle = (body.title || '').trim();
  if (!cleanTitle) return c.json({ detail: 'Book title is required.' }, 400);
  const validLang = validateLanguage(body.language_code);

  // DB Cache Check by title
  const cachedRes = await db.execute({
    sql: 'SELECT * FROM book_worlds WHERE LOWER(title) = LOWER(?) LIMIT 1',
    args: [cleanTitle],
  });
  if (cachedRes.rows.length > 0) {
    return c.json(await getWorldDetailResponse(db, cachedRes.rows[0], body.username));
  }

  let extractedText: string | null = null;
  if (body.text_url) {
    try {
      extractedText = await fetchGutenbergText(body.text_url);
    } catch {
      extractedText = null;
    }
  }
  if (!extractedText && body.pdf_url && ['doab', 'oapen', 'internetarchive', 'openalex'].includes((body.source || '').toLowerCase())) {
    try {
      const pdfBytes = await fetchPermittedPdfBytes(body.pdf_url);
      extractedText = await extractPdfText(pdfBytes, `${cleanTitle.slice(0, 40)}.pdf`);
    } catch {
      extractedText = null;
    }
  }
  if (!extractedText) {
    const subjectsStr =
      Array.isArray(body.subjects) && body.subjects.length > 0 ? body.subjects.join(', ') : 'General Knowledge';
    const descLine = body.description ? `\nSummary: ${body.description}` : '';
    const licLine = body.license ? `\nLicense: ${body.license}` : '';
    extractedText = `Book Title: ${cleanTitle}\nAuthor: ${body.author || 'Unknown'}\nSubjects: ${subjectsStr}${descLine}${licLine}`;
  }

  const slices = splitBookIntoIndexAndChapters(extractedText);
  const blueprint = await generateBookIndexAndChapter1({
    bookName: cleanTitle,
    indexText: slices.index_text,
    chapter1Text: slices.chapters_map['1'] || extractedText,
    languageCode: validLang,
  });
  const accent = blueprint.chapter_1.world_theme.accent_hex || '#EA580C';
  const storedPayload = JSON.stringify({
    domain_mode: blueprint.domain_mode,
    source: body.source || 'library',
    attribution: body.attribution || body.author || 'Open Access',
    license: body.license || 'Open Access / Public Domain',
    index_text: slices.index_text,
    chapters_map: slices.chapters_map,
  });

  const worldRow = await insertWorldWithChapters(db, {
    title: cleanTitle,
    author: (body.author || '').trim() || blueprint.author,
    description: blueprint.description,
    sourceType: body.source || 'library',
    extractedText: storedPayload,
    accentHex: accent,
    totalChapters: blueprint.chapter_outline.length,
    chapterOutline: blueprint.chapter_outline,
    chapters: [blueprint.chapter_1],
  });

  return c.json(await getWorldDetailResponse(db, worldRow, body.username));
});

app.post('/worlds/:worldId/chapters/:chapterNumber/generate', async (c) => {
  const db = await ensureDbReady();
  const worldId = Number(c.req.param('worldId'));
  const chapterNumber = Number(c.req.param('chapterNumber'));
  const body = await c.req.json<{ username?: string; language_code?: string }>().catch(() => ({} as any));

  const worldRes = await db.execute({ sql: 'SELECT * FROM book_worlds WHERE id = ? LIMIT 1', args: [worldId] });
  if (worldRes.rows.length === 0) return c.json({ detail: '3D Book World not found.' }, 404);
  const worldRow = worldRes.rows[0];

  // Idempotent: if already generated, return full world detail immediately
  const existingCh = await db.execute({
    sql: 'SELECT id FROM chapter_islands WHERE world_id = ? AND chapter_number = ? LIMIT 1',
    args: [worldId, chapterNumber],
  });
  if (existingCh.rows.length > 0) {
    return c.json(await getWorldDetailResponse(db, worldRow, body.username));
  }

  // Enforce chapter-by-chapter progression (previous chapter must be completed)
  if (chapterNumber > 1) {
    const prevCh = await db.execute({
      sql: 'SELECT id FROM chapter_islands WHERE world_id = ? AND chapter_number = ? LIMIT 1',
      args: [worldId, chapterNumber - 1],
    });
    if (prevCh.rows.length === 0) {
      return c.json({ detail: `Chapter ${chapterNumber - 1} must be unlocked first.` }, 403);
    }
    if (body.username) {
      const userRes = await db.execute({
        sql: 'SELECT id FROM users WHERE username = ? LIMIT 1',
        args: [String(body.username).trim()],
      });
      if (userRes.rows.length > 0) {
        const prevProg = await db.execute({
          sql: 'SELECT completed FROM user_chapter_progress WHERE user_id = ? AND chapter_id = ? LIMIT 1',
          args: [Number(userRes.rows[0].id), Number(prevCh.rows[0].id)],
        });
        if (prevProg.rows.length === 0 || Number(prevProg.rows[0].completed) !== 1) {
          return c.json({ detail: `Defeat Chapter ${chapterNumber - 1}'s Boss first!` }, 403);
        }
      }
    }
  }

  let outline: ChapterOutlineItem[] = [];
  try {
    outline = JSON.parse(String(worldRow.chapter_outline_json || '[]'));
  } catch {
    outline = [];
  }
  const outlineItem = outline.find((o) => Number(o.chapter_number) === chapterNumber) || {
    chapter_number: chapterNumber,
    title: `Chapter ${chapterNumber}`,
    focus_summary: `Continue mastering ${String(worldRow.title)}`,
  };

  let domainMode: DomainMode = 'general_adventure';
  let chapterSlice = '';
  try {
    const parsedText = JSON.parse(String(worldRow.extracted_text || '{}'));
    if (parsedText.domain_mode) domainMode = parsedText.domain_mode as DomainMode;
    chapterSlice = String(parsedText.chapters_map?.[String(chapterNumber)] || '');
  } catch {
    chapterSlice = String(worldRow.extracted_text || '');
  }

  const prevChapters = await db.execute({
    sql: 'SELECT title FROM chapter_islands WHERE world_id = ? ORDER BY chapter_number ASC',
    args: [worldId],
  });
  const previousTitles = prevChapters.rows.map((r) => String(r.title));

  const newChapter = await generateSingleChapterIsland({
    bookTitle: String(worldRow.title),
    domainMode,
    chapterNumber,
    outlineItem,
    chapterTextSlice: chapterSlice,
    previousTitles,
    languageCode: validateLanguage(body.language_code),
  });

  await db.execute({
    sql: `INSERT OR IGNORE INTO chapter_islands (world_id, chapter_number, title, world_theme_json, knowledge_shards_json, task_gate_json, boss_json, xp_reward)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      worldId,
      newChapter.chapter_number,
      newChapter.title,
      JSON.stringify(newChapter.world_theme),
      JSON.stringify(newChapter.knowledge_shards),
      JSON.stringify(newChapter.task_gate),
      JSON.stringify(newChapter.boss),
      newChapter.xp_reward,
    ],
  });

  return c.json(await getWorldDetailResponse(db, worldRow, body.username));
});

app.post('/chapters/:chapterId/progress', async (c) => {
  const db = await ensureDbReady();
  const chapterId = Number(c.req.param('chapterId'));
  const body = await c.req.json<{ username?: string; shards_collected?: number[]; task_completed?: boolean }>();

  const chRes = await db.execute({ sql: 'SELECT * FROM chapter_islands WHERE id = ? LIMIT 1', args: [chapterId] });
  if (chRes.rows.length === 0) return c.json({ detail: 'Chapter island not found.' }, 404);
  const chapter = chRes.rows[0];

  const user = await getOrCreateUser(db, body.username || '');
  const userId = Number(user.id);
  const worldId = Number(chapter.world_id);

  const progRes = await db.execute({
    sql: 'SELECT * FROM user_chapter_progress WHERE user_id = ? AND chapter_id = ? LIMIT 1',
    args: [userId, chapterId],
  });

  const incomingShards = Array.isArray(body.shards_collected) ? body.shards_collected.map(Number) : [];
  if (progRes.rows.length === 0) {
    const shards = [...new Set(incomingShards)].sort((a, b) => a - b);
    const taskDone = body.task_completed ? 1 : 0;
    await db.execute({
      sql: `INSERT INTO user_chapter_progress (user_id, world_id, chapter_id, shards_collected_json, task_completed, boss_hp)
            VALUES (?, ?, ?, ?, ?, 100)`,
      args: [userId, worldId, chapterId, JSON.stringify(shards), taskDone],
    });
    return c.json({ status: 'ok', shards_collected: shards, task_completed: Boolean(taskDone) });
  }

  const prev = progRes.rows[0];
  const prevShards = JSON.parse(String(prev.shards_collected_json || '[]')) as number[];
  const merged = [...new Set([...prevShards, ...incomingShards])].sort((a, b) => a - b);
  const taskDone = Number(prev.task_completed) === 1 || Boolean(body.task_completed);

  await db.execute({
    sql: `UPDATE user_chapter_progress
          SET shards_collected_json = ?, task_completed = ?, updated_at = datetime('now')
          WHERE user_id = ? AND chapter_id = ?`,
    args: [JSON.stringify(merged), taskDone ? 1 : 0, userId, chapterId],
  });
  return c.json({ status: 'ok', shards_collected: merged, task_completed: taskDone });
});

app.post('/translate/batch', async (c) => {
  const db = await ensureDbReady();
  const body = await c.req.json<{ texts?: string[]; target_language?: string; source_language?: string }>();
  const targetLang = validateLanguage(body.target_language);
  const sourceLang = validateLanguage(body.source_language);
  const translations: Record<string, string> = {};

  for (const raw of (body.texts || []).slice(0, 40)) {
    const clean = (raw || '').trim();
    if (!clean) continue;
    translations[clean] = await translateTextCached(clean, targetLang, db, sourceLang);
  }
  return c.json({ translations, target_language: targetLang });
});

app.post('/chapters/:chapterId/narrate', async (c) => {
  const db = await ensureDbReady();
  const chapterId = Number(c.req.param('chapterId'));
  const body = await c.req.json<{ text?: string; language_code?: string; translate_if_needed?: boolean }>();

  const chRes = await db.execute({ sql: 'SELECT id FROM chapter_islands WHERE id = ? LIMIT 1', args: [chapterId] });
  if (chRes.rows.length === 0) return c.json({ detail: 'Chapter island not found.' }, 404);

  const langCode = validateLanguage(body.language_code);
  let spokenText = (body.text || '').trim();
  if (!spokenText) return c.json({ detail: 'Narration text is required.' }, 400);

  if (body.translate_if_needed !== false && langCode !== 'en-IN') {
    spokenText = await translateTextCached(spokenText, langCode, db, 'en-IN');
  }

  const { audioBase64, cacheHit } = await synthesizeSpeechCached(spokenText, langCode, db);
  return c.json({
    audio_base64: audioBase64,
    mime_type: 'audio/wav',
    spoken_text: spokenText,
    language_code: langCode,
    cache_hit: cacheHit,
  });
});

app.post('/chapters/:chapterId/boss-attack', async (c) => {
  const db = await ensureDbReady();
  const chapterId = Number(c.req.param('chapterId'));
  const chRes = await db.execute({ sql: 'SELECT * FROM chapter_islands WHERE id = ? LIMIT 1', args: [chapterId] });
  if (chRes.rows.length === 0) return c.json({ detail: 'Chapter island not found.' }, 404);

  const form = await c.req.formData();
  const rawAudio = form.get('audio');
  const rawUsername = form.get('username');
  const rawLang = form.get('language_code');

  const audioFile = rawAudio && typeof rawAudio === 'object' && 'arrayBuffer' in rawAudio ? (rawAudio as File) : null;
  if (!audioFile) return c.json({ detail: 'Recorded audio is required.' }, 400);

  const audioBytes = Buffer.from(await audioFile.arrayBuffer());
  if (audioBytes.length === 0) {
    return c.json({ detail: 'Recorded audio is empty. Hold the mic or Spacebar and speak clearly.' }, 400);
  }

  const langCode = validateLanguage(typeof rawLang === 'string' ? rawLang : 'en-IN');
  const user = await getOrCreateUser(db, typeof rawUsername === 'string' ? rawUsername : '', langCode);

  const { transcript, detectedLanguage } = await transcribeAudio(
    audioBytes,
    audioFile.name || 'boss_attack.webm',
    audioFile.type || 'audio/webm',
    langCode,
  );
  if (!transcript) {
    return c.json(
      { detail: 'No speech detected in audio. Hold the mic and speak clearly, or use the text fallback.' },
      422,
    );
  }

  const rawCustomQ = form.get('custom_question');
  const rawCustomRubric = form.get('custom_rubric');
  const customQuestion = typeof rawCustomQ === 'string' ? rawCustomQ.trim() : undefined;
  let customRubric: string[] | undefined;
  if (typeof rawCustomRubric === 'string' && rawCustomRubric.trim()) {
    try {
      const parsed = JSON.parse(rawCustomRubric);
      if (Array.isArray(parsed)) customRubric = parsed.map(String);
    } catch {
      customRubric = undefined;
    }
  }

  return c.json(
    await processBossAttack(
      db,
      user,
      chRes.rows[0],
      transcript,
      detectedLanguage,
      langCode,
      customQuestion,
      customRubric,
    ),
  );
});

app.post('/chapters/:chapterId/boss-attack-text', async (c) => {
  const db = await ensureDbReady();
  const chapterId = Number(c.req.param('chapterId'));
  const body = await c.req.json<{
    username?: string;
    answer_text?: string;
    language_code?: string;
    custom_question?: string;
    custom_rubric?: string[];
  }>();

  const chRes = await db.execute({ sql: 'SELECT * FROM chapter_islands WHERE id = ? LIMIT 1', args: [chapterId] });
  if (chRes.rows.length === 0) return c.json({ detail: 'Chapter island not found.' }, 404);

  const langCode = validateLanguage(body.language_code);
  const user = await getOrCreateUser(db, body.username || '', langCode);
  const transcript = (body.answer_text || '').trim();
  if (!transcript) return c.json({ detail: 'Answer text cannot be empty.' }, 400);

  return c.json(
    await processBossAttack(
      db,
      user,
      chRes.rows[0],
      transcript,
      langCode,
      langCode,
      body.custom_question,
      body.custom_rubric,
    ),
  );
});

app.get('/leaderboard', async (c) => {
  const db = await ensureDbReady();
  const limit = Math.max(1, Math.min(100, Number(c.req.query('limit') || 25)));
  const res = await db.execute({
    sql: `SELECT username, total_xp, chapters_conquered, books_completed, best_streak, current_streak, preferred_language
          FROM users
          ORDER BY total_xp DESC, books_completed DESC, chapters_conquered DESC, best_streak DESC, id ASC
          LIMIT ?`,
    args: [limit],
  });

  return c.json(
    res.rows.map((u, idx) => ({
      rank: idx + 1,
      username: String(u.username),
      total_xp: Number(u.total_xp),
      chapters_conquered: Number(u.chapters_conquered),
      books_completed: Number(u.books_completed),
      best_streak: Number(u.best_streak),
      current_streak: Number(u.current_streak),
      preferred_language: String(u.preferred_language),
    })),
  );
});
