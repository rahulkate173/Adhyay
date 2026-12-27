import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const testDbPath = path.resolve(process.cwd(), 'test_adhyay_ts.db');
if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
process.env.TEST_DB_URL = `file:${testDbPath.replace(/\\/g, '/')}`;

const { app } = await import('../app.js');
const { resetDbForTests, translateSqliteToPg } = await import('../db.js');
const { cleanGutenbergText, deduplicateBooks } = await import('../services/bookSourceService.js');
const { normalizeAudioMime, splitBookIntoIndexAndChapters } = await import('../services/sarvamService.js');

async function reqJson(urlPath: string, init?: RequestInit) {
  const res = await app.request(`http://localhost${urlPath}`, init);
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}

try {
  // 1. Health & Languages
  const health = await reqJson('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.worlds_count, 2);
  assert.equal(health.data.database_backend, 'sqlite-test');
  assert.equal(health.data.sarvam_products.length, 7);

  const langs = await reqJson('/api/languages');
  assert.equal(langs.status, 200);
  assert.equal(langs.data.length, 11);

  // 2. Auth register / login / duplicate / invalid
  const reg = await reqJson('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'TsJudge', password: 'password123', preferred_language: 'hi-IN' }),
  });
  assert.equal(reg.status, 200);
  assert.equal(reg.data.username, 'TsJudge');

  const dup = await reqJson('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'TsJudge', password: 'password123', preferred_language: 'hi-IN' }),
  });
  assert.equal(dup.status, 409);

  const badLogin = await reqJson('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'TsJudge', password: 'wrong' }),
  });
  assert.equal(badLogin.status, 401);

  const goodLogin = await reqJson('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'TsJudge', password: 'password123' }),
  });
  assert.equal(goodLogin.status, 200);

  // 3. Pre-seeded 3D Worlds & Progress
  const worlds = await reqJson('/api/worlds?username=TsJudge');
  assert.equal(worlds.status, 200);
  assert.equal(worlds.data.length, 2);

  const world1 = await reqJson(`/api/worlds/${worlds.data[0].id}?username=TsJudge`);
  assert.equal(world1.status, 200);
  assert.equal(world1.data.chapters.length, 4);
  const ch1 = world1.data.chapters[0];
  assert.equal(ch1.status, 'current');
  assert.equal(world1.data.chapters[1].status, 'locked');

  const prog = await reqJson(`/api/chapters/${ch1.id}/progress`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'TsJudge', shards_collected: [0, 1], task_completed: false }),
  });
  assert.equal(prog.status, 200);
  assert.deepEqual(prog.data.shards_collected, [0, 1]);

  // Verify index outline + domain_mode + layout_variant + code_snippet + lazy endpoint guard
  assert.ok(Array.isArray(world1.data.chapter_outline));
  assert.equal(world1.data.chapter_outline.length, 4);
  assert.equal(ch1.world_theme.domain_mode, 'python_coding');
  assert.ok(ch1.world_theme.layout_variant);
  assert.ok(ch1.task_gate.code_snippet);

  const lockedGen = await reqJson(`/api/worlds/${world1.data.id}/chapters/5/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'TsJudge', language_code: 'en-IN' }),
  });
  assert.equal(lockedGen.status, 403);

  const idempotentGen = await reqJson(`/api/worlds/${world1.data.id}/chapters/2/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'TsJudge', language_code: 'en-IN' }),
  });
  assert.equal(idempotentGen.status, 200);
  assert.equal(idempotentGen.data.chapters.length, 4);

  // 4. Free Library sources, search + cached import
  const sourcesRes = await reqJson('/api/library/sources');
  assert.equal(sourcesRes.status, 200);
  assert.ok(Array.isArray(sourcesRes.data) && sourcesRes.data.length >= 7);

  const curated = await reqJson('/api/library/search');
  assert.equal(curated.status, 200);
  assert.ok(curated.data.length >= 5);

  const cachedImport = await reqJson('/api/worlds/from-library', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Think Python',
      author: 'Allen B. Downey',
      source: 'curated',
      language_code: 'en-IN',
      username: 'TsJudge',
    }),
  });
  assert.equal(cachedImport.status, 200);
  assert.equal(cachedImport.data.title, 'Think Python');

  // 5. Utility unit checks
  assert.equal(normalizeAudioMime('audio/webm;codecs=opus', 'a.webm'), 'audio/webm');
  const cleaned = cleanGutenbergText(
    'Header\n*** START OF THE PROJECT GUTENBERG EBOOK TEST ***\nCHAPTER I\nReal text here.\n*** END OF THE PROJECT GUTENBERG EBOOK TEST ***\nFooter',
  );
  assert.ok(!cleaned.includes('Header') && !cleaned.includes('Footer') && cleaned.includes('Real text here.'));
  const longCh1 = 'Variables store names pointing to objects in memory. x = 42 assigns an integer. '.repeat(6);
  const longCh2 = 'Functions encapsulate reusable logic with def and return clean results. '.repeat(6);
  const slices = splitBookIntoIndexAndChapters(
    `Table of Contents\n1. Variables\n2. Functions\nCHAPTER 1\n${longCh1}\nCHAPTER 2\n${longCh2}`,
  );
  assert.ok(slices.index_text.includes('Table of Contents'));
  assert.ok(Object.keys(slices.chapters_map).length >= 2);
  assert.ok(slices.chapters_map['1'].includes('Variables store names'));

  // Verify SQLite -> Supabase PostgreSQL SQL translation
  assert.equal(
    translateSqliteToPg("UPDATE users SET updated_at = datetime('now'), x = ? WHERE username = 'what?' AND id = ?"),
    "UPDATE users SET updated_at = CURRENT_TIMESTAMP, x = $1 WHERE username = 'what?' AND id = $2",
  );
  assert.equal(
    translateSqliteToPg('INSERT INTO users (username, password_hash) VALUES (?, ?)'),
    'INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id',
  );
  assert.equal(
    translateSqliteToPg('INSERT OR IGNORE INTO audio_cache (cache_key, audio_base64) VALUES (?, ?)'),
    'INSERT INTO audio_cache (cache_key, audio_base64) VALUES ($1, $2) ON CONFLICT DO NOTHING',
  );

  const deduped = deduplicateBooks([
    {
      id: 'ol:1',
      title: 'Meditations',
      author: 'Marcus Aurelius',
      cover_url: null,
      source: 'openlibrary',
      has_full_text: false,
      downloadable: false,
      text_url: null,
      pdf_url: null,
      epub_url: null,
      formats: {},
      subjects: ['Philosophy'],
      isbn: '9780140449334',
      doi: null,
      publication_year: null,
      publisher: null,
      description: null,
      language: 'en',
      license: 'Metadata Only',
      commercial_use_allowed: null,
      attribution: 'Open Library',
    },
    {
      id: 'pg:2680',
      title: 'Meditations',
      author: 'Marcus Aurelius',
      cover_url: 'https://example.com/cover.jpg',
      source: 'gutenberg',
      has_full_text: true,
      downloadable: true,
      text_url: 'https://www.gutenberg.org/cache/epub/2680/pg2680.txt',
      pdf_url: null,
      epub_url: null,
      formats: { text_url: 'https://www.gutenberg.org/cache/epub/2680/pg2680.txt' },
      subjects: ['Stoicism'],
      isbn: '9780140449334',
      doi: null,
      publication_year: null,
      publisher: null,
      description: null,
      language: 'en',
      license: 'Public Domain',
      commercial_use_allowed: true,
      attribution: 'Project Gutenberg #2680',
    },
  ]);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].source, 'gutenberg');
  assert.equal(deduped[0].has_full_text, true);
  assert.ok(deduped[0].subjects.includes('Philosophy') && deduped[0].subjects.includes('Stoicism'));

  // 6. Leaderboard
  const lb = await reqJson('/api/leaderboard');
  assert.equal(lb.status, 200);
  assert.ok(lb.data.length >= 3);

  // 7. Live Sarvam checks if key configured
  if (health.data.sarvam_configured) {
    const n1 = await reqJson(`/api/chapters/${ch1.id}/narrate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: ch1.knowledge_shards[0].narration_script, language_code: 'en-IN' }),
    });
    assert.equal(n1.status, 200);
    assert.ok(n1.data.audio_base64.length > 100);

    const n2 = await reqJson(`/api/chapters/${ch1.id}/narrate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: ch1.knowledge_shards[0].narration_script, language_code: 'en-IN' }),
    });
    assert.equal(n2.status, 200);
    assert.equal(n2.data.cache_hit, true);

    const atk = await reqJson(`/api/chapters/${ch1.id}/boss-attack-text`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'TsJudge',
        answer_text:
          'Variables in Python are labels pointing to typed objects in heap memory. Reassigning xp from 100 to 150 points the label to a new integer object.',
        language_code: 'en-IN',
      }),
    });
    assert.equal(atk.status, 200);
    console.log('LIVE TS PRISM COMBAT:', atk.data.verdict, 'conf:', atk.data.confidence, 'xp:', atk.data.xp_awarded);
  }

  console.log('ALL ADHYAY TYPESCRIPT API TESTS PASSED!');
} finally {
  await resetDbForTests();
  if (fs.existsSync(testDbPath)) {
    try {
      fs.unlinkSync(testDbPath);
    } catch {
      // ignore on Windows lock
    }
  }
}
