import { createClient, type Client } from '@libsql/client';
import { getDatabaseConfig } from './config.js';
import { SEED_PLAYERS, SEED_WORLDS } from './seedData.js';

let _client: Client | null = null;
let _initPromise: Promise<void> | null = null;

export function getDb(): Client {
  if (!_client) {
    const cfg = getDatabaseConfig();
    _client = createClient(cfg.authToken ? { url: cfg.url, authToken: cfg.authToken } : { url: cfg.url });
  }
  return _client;
}

export async function resetDbForTests(): Promise<void> {
  if (_client) {
    _client.close();
    _client = null;
  }
  _initPromise = null;
}

async function initSchemaAndSeed(): Promise<void> {
  const db = getDb();

  // Check for legacy users table missing chapters_conquered or password_hash
  const existingUsers = await db.execute(
    "SELECT name FROM sqlite_master WHERE type='table' AND name='users'",
  );
  if (existingUsers.rows.length > 0) {
    const cols = await db.execute('PRAGMA table_info(users)');
    const colNames = new Set(cols.rows.map((r) => String(r.name)));
    if (!colNames.has('chapters_conquered')) {
      for (const tbl of [
        'attempts',
        'user_chapter_progress',
        'chapter_islands',
        'book_worlds',
        'users',
      ]) {
        await db.execute(`DROP TABLE IF EXISTS ${tbl}`);
      }
    } else if (!colNames.has('password_hash')) {
      await db.execute('ALTER TABLE users ADD COLUMN password_hash TEXT');
    }
  }

  const existingWorlds = await db.execute(
    "SELECT name FROM sqlite_master WHERE type='table' AND name='book_worlds'",
  );
  if (existingWorlds.rows.length > 0) {
    const wCols = await db.execute('PRAGMA table_info(book_worlds)');
    const wNames = new Set(wCols.rows.map((r) => String(r.name)));
    if (!wNames.has('chapter_outline_json')) {
      await db.execute("ALTER TABLE book_worlds ADD COLUMN chapter_outline_json TEXT NOT NULL DEFAULT '[]'");
    }
  }

  await db.executeMultiple(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT,
      total_xp INTEGER NOT NULL DEFAULT 0,
      current_streak INTEGER NOT NULL DEFAULT 0,
      best_streak INTEGER NOT NULL DEFAULT 0,
      chapters_conquered INTEGER NOT NULL DEFAULT 0,
      books_completed INTEGER NOT NULL DEFAULT 0,
      preferred_language TEXT NOT NULL DEFAULT 'en-IN',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS book_worlds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      author TEXT NOT NULL DEFAULT 'Unknown Author',
      description TEXT NOT NULL DEFAULT '',
      source_type TEXT NOT NULL DEFAULT 'seeded',
      source_filename TEXT,
      extracted_text TEXT NOT NULL DEFAULT '',
      accent_hex TEXT NOT NULL DEFAULT '#EA580C',
      total_chapters INTEGER NOT NULL DEFAULT 4,
      chapter_outline_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chapter_islands (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      world_id INTEGER NOT NULL REFERENCES book_worlds(id) ON DELETE CASCADE,
      chapter_number INTEGER NOT NULL,
      title TEXT NOT NULL,
      world_theme_json TEXT NOT NULL,
      knowledge_shards_json TEXT NOT NULL,
      task_gate_json TEXT NOT NULL,
      boss_json TEXT NOT NULL,
      xp_reward INTEGER NOT NULL DEFAULT 150,
      UNIQUE(world_id, chapter_number)
    );

    CREATE TABLE IF NOT EXISTS user_chapter_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      world_id INTEGER NOT NULL REFERENCES book_worlds(id) ON DELETE CASCADE,
      chapter_id INTEGER NOT NULL REFERENCES chapter_islands(id) ON DELETE CASCADE,
      shards_collected_json TEXT NOT NULL DEFAULT '[]',
      task_completed INTEGER NOT NULL DEFAULT 0,
      boss_hp INTEGER NOT NULL DEFAULT 100,
      best_verdict TEXT NOT NULL DEFAULT 'Not Started',
      best_confidence REAL NOT NULL DEFAULT 0.0,
      attempts_count INTEGER NOT NULL DEFAULT 0,
      completed INTEGER NOT NULL DEFAULT 0,
      xp_earned INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, chapter_id)
    );

    CREATE TABLE IF NOT EXISTS attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      chapter_id INTEGER NOT NULL REFERENCES chapter_islands(id) ON DELETE CASCADE,
      language_code TEXT NOT NULL DEFAULT 'en-IN',
      transcript TEXT NOT NULL,
      verdict TEXT NOT NULL,
      confidence REAL NOT NULL,
      probabilities_json TEXT NOT NULL DEFAULT '{}',
      boss_damage INTEGER NOT NULL DEFAULT 0,
      hint_text TEXT,
      xp_awarded INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS translation_cache (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cache_key TEXT UNIQUE NOT NULL,
      source_language_code TEXT NOT NULL DEFAULT 'en-IN',
      target_language_code TEXT NOT NULL,
      translated_text TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audio_cache (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cache_key TEXT UNIQUE NOT NULL,
      language_code TEXT NOT NULL,
      speaker TEXT NOT NULL,
      audio_base64 TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const worldCheck = await db.execute('SELECT id FROM book_worlds LIMIT 1');
  if (worldCheck.rows.length === 0) {
    for (const spec of SEED_WORLDS) {
      const outline = spec.chapters.map((c) => ({
        chapter_number: c.chapter_number,
        title: c.title,
        focus_summary: c.knowledge_shards.map((s) => s.title).join(', '),
      }));
      const res = await db.execute({
        sql: `INSERT INTO book_worlds (title, author, description, source_type, extracted_text, accent_hex, total_chapters, chapter_outline_json)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          spec.title,
          spec.author,
          spec.description,
          spec.source_type,
          spec.extracted_text,
          spec.accent_hex,
          spec.chapters.length,
          JSON.stringify(outline),
        ],
      });
      const worldId = Number(res.lastInsertRowid);
      for (const ch of spec.chapters) {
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
    }
  }

  const userCheck = await db.execute('SELECT id FROM users LIMIT 1');
  if (userCheck.rows.length === 0) {
    for (const p of SEED_PLAYERS) {
      await db.execute({
        sql: `INSERT INTO users (username, total_xp, current_streak, best_streak, chapters_conquered, books_completed, preferred_language)
              VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [
          p.username,
          p.total_xp,
          p.current_streak,
          p.best_streak,
          p.chapters_conquered,
          p.books_completed,
          p.preferred_language,
        ],
      });
    }
  }
}

export async function ensureDbReady(): Promise<Client> {
  if (!_initPromise) {
    _initPromise = initSchemaAndSeed().catch((err) => {
      _initPromise = null;
      throw err;
    });
  }
  await _initPromise;
  return getDb();
}
