import { Pool } from 'pg';
import { getDatabaseConfig } from './config.js';
import { SEED_PLAYERS, SEED_WORLDS } from './seedData.js';

export type DbRow = Record<string, unknown>;

export interface DbResult {
  rows: DbRow[];
  lastInsertRowid?: number | bigint;
}

export interface DbClient {
  execute(query: string | { sql: string; args?: unknown[] }): Promise<DbResult>;
  executeMultiple(sql: string): Promise<void>;
  close(): void;
}

let _client: DbClient | null = null;
let _backendLabel = 'sqlite-local';
let _initPromise: Promise<void> | null = null;

export function getDatabaseBackendLabel(): string {
  return _backendLabel;
}

export function translateSqliteToPg(rawSql: string): string {
  let sql = rawSql.trim();
  let onConflictDoNothing = false;

  if (/^INSERT\s+OR\s+IGNORE\s+INTO\b/i.test(sql)) {
    sql = sql.replace(/^INSERT\s+OR\s+IGNORE\s+INTO\b/i, 'INSERT INTO');
    onConflictDoNothing = true;
  }

  sql = sql.replace(/datetime\(\s*'now'\s*\)/gi, 'CURRENT_TIMESTAMP');

  // Replace unquoted ? placeholders with $1, $2, ... while preserving '...' string literals
  let out = '';
  let paramIndex = 1;
  let inSingleQuote = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingleQuote && sql[i + 1] === "'") {
        out += "''";
        i += 1;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === '?' && !inSingleQuote) {
      out += `$${paramIndex++}`;
    } else {
      out += ch;
    }
  }

  out = out.replace(/;+$/, '');

  if (onConflictDoNothing && !/\bON\s+CONFLICT\b/i.test(out)) {
    out += ' ON CONFLICT DO NOTHING';
  } else if (
    /^\s*INSERT\s+INTO\b/i.test(out) &&
    !/\bON\s+CONFLICT\b/i.test(out) &&
    !/\bRETURNING\b/i.test(out)
  ) {
    out += ' RETURNING id';
  }

  return out;
}

function normalizePgUrl(rawUrl: string): { connectionString: string; ssl: false | { rejectUnauthorized: false } } {
  let cleaned = rawUrl.trim();
  // Strip accidental copied prefixes like DIRECT_URL="..." or DATABASE_URL="..."
  cleaned = cleaned.replace(/^[A-Z0-9_]+\s*=\s*/i, '').trim();
  if ((cleaned.startsWith('"') && cleaned.endsWith('"')) || (cleaned.startsWith("'") && cleaned.endsWith("'"))) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  // Handle unencoded '@' inside password (e.g. postgresql://user:pass@123@host:5432/postgres)
  const schemeMatch = cleaned.match(/^(postgres(?:ql)?:\/\/)(.+)$/i);
  if (schemeMatch) {
    const scheme = schemeMatch[1];
    const rest = schemeMatch[2];
    const lastAt = rest.lastIndexOf('@');
    if (lastAt !== -1) {
      const creds = rest.slice(0, lastAt);
      const hostAndPath = rest.slice(lastAt + 1);
      const colonIdx = creds.indexOf(':');
      if (colonIdx !== -1) {
        const userPart = creds.slice(0, colonIdx);
        const passPart = creds.slice(colonIdx + 1).replace(/@/g, '%40');
        cleaned = `${scheme}${userPart}:${passPart}@${hostAndPath}`;
      }
    }
  }

  const isLocal = /localhost|127\.0\.0\.1/i.test(cleaned);
  try {
    const u = new URL(cleaned);
    u.searchParams.delete('sslmode');
    return {
      connectionString: u.toString(),
      ssl: isLocal ? false : { rejectUnauthorized: false },
    };
  } catch {
    return {
      connectionString: cleaned,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    };
  }
}

function createPgAdapter(rawUrl: string): DbClient {
  const { connectionString, ssl } = normalizePgUrl(rawUrl);
  const pool = new Pool({
    connectionString,
    ssl,
    max: 5,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
  });

  const normalizeRow = (row: Record<string, unknown>): DbRow => {
    const out: DbRow = {};
    for (const [k, v] of Object.entries(row)) {
      out[k] = v instanceof Date ? v.toISOString() : v;
    }
    return out;
  };

  return {
    async execute(query: string | { sql: string; args?: unknown[] }): Promise<DbResult> {
      const sqlText = typeof query === 'string' ? query : query.sql;
      const args = typeof query === 'string' ? [] : query.args || [];
      const pgSql = translateSqliteToPg(sqlText);
      const res = await pool.query(pgSql, args as unknown[]);
      const rows = (res.rows || []).map(normalizeRow);
      const rawId = rows[0]?.id;
      const lastInsertRowid =
        typeof rawId === 'number' || typeof rawId === 'bigint' || typeof rawId === 'string'
          ? Number(rawId)
          : undefined;
      return { rows, lastInsertRowid };
    },
    async executeMultiple(sql: string): Promise<void> {
      await pool.query(sql);
    },
    close(): void {
      void pool.end().catch(() => {});
    },
  };
}

async function createLibsqlAdapter(url: string, authToken?: string): Promise<DbClient> {
  const { createClient } = await import('@libsql/client');
  const raw = createClient(authToken ? { url, authToken } : { url });

  return {
    async execute(query: string | { sql: string; args?: unknown[] }): Promise<DbResult> {
      const res = await raw.execute(
        typeof query === 'string' ? query : { sql: query.sql, args: (query.args || []) as any[] },
      );
      return {
        rows: res.rows as unknown as DbRow[],
        lastInsertRowid: res.lastInsertRowid,
      };
    },
    async executeMultiple(sql: string): Promise<void> {
      await raw.executeMultiple(sql);
    },
    close(): void {
      raw.close();
    },
  };
}

async function getOrCreateDb(): Promise<{ db: DbClient; mode: 'postgres' | 'libsql' }> {
  const cfg = getDatabaseConfig();
  _backendLabel = cfg.backendLabel;
  if (!_client) {
    _client =
      cfg.mode === 'postgres' ? createPgAdapter(cfg.url) : await createLibsqlAdapter(cfg.url, cfg.authToken);
  }
  return { db: _client, mode: cfg.mode };
}

export async function resetDbForTests(): Promise<void> {
  if (_client) {
    _client.close();
    _client = null;
  }
  _initPromise = null;
}

async function initPostgresSchema(db: DbClient): Promise<void> {
  await db.executeMultiple(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT,
      total_xp INTEGER NOT NULL DEFAULT 0,
      current_streak INTEGER NOT NULL DEFAULT 0,
      best_streak INTEGER NOT NULL DEFAULT 0,
      chapters_conquered INTEGER NOT NULL DEFAULT 0,
      books_completed INTEGER NOT NULL DEFAULT 0,
      preferred_language TEXT NOT NULL DEFAULT 'en-IN',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS book_worlds (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      title TEXT NOT NULL,
      author TEXT NOT NULL DEFAULT 'Unknown Author',
      description TEXT NOT NULL DEFAULT '',
      source_type TEXT NOT NULL DEFAULT 'seeded',
      source_filename TEXT,
      extracted_text TEXT NOT NULL DEFAULT '',
      accent_hex TEXT NOT NULL DEFAULT '#EA580C',
      total_chapters INTEGER NOT NULL DEFAULT 4,
      chapter_outline_json TEXT NOT NULL DEFAULT '[]',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS chapter_islands (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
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
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      world_id INTEGER NOT NULL REFERENCES book_worlds(id) ON DELETE CASCADE,
      chapter_id INTEGER NOT NULL REFERENCES chapter_islands(id) ON DELETE CASCADE,
      shards_collected_json TEXT NOT NULL DEFAULT '[]',
      task_completed INTEGER NOT NULL DEFAULT 0,
      boss_hp INTEGER NOT NULL DEFAULT 100,
      best_verdict TEXT NOT NULL DEFAULT 'Not Started',
      best_confidence DOUBLE PRECISION NOT NULL DEFAULT 0.0,
      attempts_count INTEGER NOT NULL DEFAULT 0,
      completed INTEGER NOT NULL DEFAULT 0,
      xp_earned INTEGER NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_id, chapter_id)
    );

    CREATE TABLE IF NOT EXISTS attempts (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      chapter_id INTEGER NOT NULL REFERENCES chapter_islands(id) ON DELETE CASCADE,
      language_code TEXT NOT NULL DEFAULT 'en-IN',
      transcript TEXT NOT NULL,
      verdict TEXT NOT NULL,
      confidence DOUBLE PRECISION NOT NULL,
      probabilities_json TEXT NOT NULL DEFAULT '{}',
      boss_damage INTEGER NOT NULL DEFAULT 0,
      hint_text TEXT,
      xp_awarded INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS translation_cache (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      cache_key TEXT UNIQUE NOT NULL,
      source_language_code TEXT NOT NULL DEFAULT 'en-IN',
      target_language_code TEXT NOT NULL,
      translated_text TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS audio_cache (
      id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
      cache_key TEXT UNIQUE NOT NULL,
      language_code TEXT NOT NULL,
      speaker TEXT NOT NULL,
      audio_base64 TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
    ALTER TABLE book_worlds ADD COLUMN IF NOT EXISTS chapter_outline_json TEXT NOT NULL DEFAULT '[]';
  `);
}

async function initSqliteSchema(db: DbClient): Promise<void> {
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
}

async function initSchemaAndSeed(): Promise<void> {
  const { db, mode } = await getOrCreateDb();
  if (mode === 'postgres') {
    await initPostgresSchema(db);
  } else {
    await initSqliteSchema(db);
  }

  const worldCheck = await db.execute('SELECT id FROM book_worlds LIMIT 1');
  if (worldCheck.rows.length === 0) {
    for (const spec of SEED_WORLDS) {
      const existing = await db.execute({
        sql: 'SELECT id FROM book_worlds WHERE LOWER(title) = LOWER(?) LIMIT 1',
        args: [spec.title],
      });
      if (existing.rows.length > 0) continue;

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
          sql: `INSERT OR IGNORE INTO chapter_islands (world_id, chapter_number, title, world_theme_json, knowledge_shards_json, task_gate_json, boss_json, xp_reward)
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
        sql: `INSERT OR IGNORE INTO users (username, total_xp, current_streak, best_streak, chapters_conquered, books_completed, preferred_language)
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

export async function ensureDbReady(): Promise<DbClient> {
  if (!_initPromise) {
    _initPromise = initSchemaAndSeed().catch((err) => {
      _initPromise = null;
      throw err;
    });
  }
  await _initPromise;
  const { db } = await getOrCreateDb();
  return db;
}
