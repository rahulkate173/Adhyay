import crypto from 'node:crypto';
import type { DbClient } from '../db.js';
import { SarvamAI, SarvamAIClient, SarvamAIError } from 'sarvamai';
import { getSarvamApiKey, isSarvamConfigured, LANGUAGE_MAP } from '../config.js';
import { renderConceptSvg } from '../seedData.js';

export class SarvamConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SarvamConfigError';
  }
}

export class SarvamAPIError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = 'SarvamAPIError';
    this.statusCode = statusCode;
  }
}

function getClient(): SarvamAIClient {
  if (!isSarvamConfigured()) {
    throw new SarvamConfigError(
      'SARVAM_API_KEY is not configured. Add your key to environment variables to unlock live Sarvam AI features.',
    );
  }
  return new SarvamAIClient({ apiSubscriptionKey: getSarvamApiKey() });
}

function rethrowApiError(context: string, err: unknown): never {
  if (err instanceof SarvamConfigError || err instanceof SarvamAPIError) {
    throw err;
  }
  if (err instanceof SarvamAIError) {
    const status = err.statusCode || 502;
    const body = err.body ? JSON.stringify(err.body) : err.message;
    throw new SarvamAPIError(`${context} failed (Sarvam HTTP ${status}): ${body}`, status);
  }
  throw new SarvamAPIError(
    `${context} failed: ${err instanceof Error ? err.message : String(err)}`,
    502,
  );
}

function safeHex(hex: string, fallback: string): string {
  return /^#[0-9a-fA-F]{6}$/.test((hex || '').trim()) ? hex.trim() : fallback;
}

function extractJsonPayload(rawText: string): Record<string, any> {
  let cleaned = (rawText || '').trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) {
      throw new SyntaxError('No valid JSON object found in Sarvam 105B response.');
    }
    return JSON.parse(match[0]);
  }
}

function trimForTts(text: string, maxChars = 1200): string {
  const cleaned = (text || '').replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxChars) return cleaned;
  const clipped = cleaned.slice(0, maxChars);
  const lastStop = Math.max(
    clipped.lastIndexOf('.'),
    clipped.lastIndexOf('।'),
    clipped.lastIndexOf('?'),
    clipped.lastIndexOf('!'),
  );
  if (lastStop > maxChars / 2) {
    return clipped.slice(0, lastStop + 1);
  }
  return `${clipped}...`;
}

// ---------------------------------------------------------------------------
// 1. Document AI (sarvam-vision-v1 / docAi.parse)
// ---------------------------------------------------------------------------
export async function extractPdfText(
  pdfBytes: Buffer,
  filename: string,
  language = 'en-IN',
  pollTimeoutSeconds = 50,
): Promise<string> {
  const client = getClient();
  try {
    const job = await client.docAi.parse({
      file: [{ data: pdfBytes, filename, contentType: 'application/pdf' }],
      language,
      output_format: 'md',
      model: 'sarvam-vision-v1',
    });

    const jobId = job.job_id;
    let elapsed = 0;
    const interval = 2;
    const terminal = new Set(['completed', 'partially_completed', 'failed', 'rejected']);
    let statusResp = await client.docAi.getStatus(jobId);

    while (!terminal.has(statusResp.status) && elapsed < pollTimeoutSeconds) {
      await new Promise((r) => setTimeout(r, interval * 1000));
      elapsed += interval;
      statusResp = await client.docAi.getStatus(jobId);
    }

    if (statusResp.status === 'failed' || statusResp.status === 'rejected') {
      const errMsg = statusResp.error?.message || statusResp.status;
      throw new SarvamAPIError(`Sarvam Document AI job ${statusResp.status}: ${errMsg}`, 502);
    }
    if (statusResp.status !== 'completed' && statusResp.status !== 'partially_completed') {
      throw new SarvamAPIError('Sarvam Document AI timed out while parsing PDF.', 504);
    }

    const results = await client.docAi.getResults(jobId, { format: 'json' });
    const chunks: string[] = [];
    const docs = (
      'documents' in results && Array.isArray(results.documents) ? results.documents : []
    ) as Array<{
      pages?: Array<{ blocks?: Array<{ text?: string; reading_order?: number }> }>;
    }>;
    for (const doc of docs) {
      for (const page of doc.pages || []) {
        const blocks = [...(page.blocks || [])].sort(
          (a, b) => (a.reading_order || 0) - (b.reading_order || 0),
        );
        const pageText = blocks
          .map((b) => (b.text || '').trim())
          .filter(Boolean)
          .join('\n');
        if (pageText) chunks.push(pageText);
      }
    }

    const extracted = chunks.join('\n\n').trim();
    if (!extracted) {
      throw new SarvamAPIError('Sarvam Document AI returned no readable text blocks.', 422);
    }
    return extracted;
  } catch (err) {
    rethrowApiError('Sarvam Document AI (PDF Parse)', err);
  }
}

// ---------------------------------------------------------------------------
// Index + Chapter-by-Chapter Splitter & Domain-Aware Blueprint Generator
// ---------------------------------------------------------------------------
export type DomainMode = 'python_coding' | 'machine_learning' | 'ai_systems' | 'general_adventure';
export type LayoutVariant = 'arena_ring' | 'zigzag_path' | 'twin_platforms' | 'citadel_steps';

export interface ChapterOutlineItem {
  chapter_number: number;
  title: string;
  focus_summary: string;
}

export interface BookTextSlices {
  index_text: string;
  chapters_map: Record<string, string>;
}

export function splitBookIntoIndexAndChapters(fullText: string): BookTextSlices {
  const clean = (fullText || '').replace(/\r\n/g, '\n').trim();
  if (!clean) return { index_text: '', chapters_map: {} };

  // Look for Table of Contents / Index section near the front of the book
  const frontChunk = clean.slice(0, 12000);
  const tocMatch = frontChunk.match(/(?:table of contents|contents|index)\b[\s\S]{0,4500}/i);
  const indexText = tocMatch ? tocMatch[0].slice(0, 4500) : frontChunk.slice(0, 3500);

  // Split remaining text by chapter boundaries
  const splits = clean.split(/^(?=(?:chapter|unit|lesson|module|part)\s+(?:[ivxlcdm]+|\d+)\b)/gim);
  const meaningful = splits.map((s) => s.trim()).filter((s) => s.length > 350);

  const chaptersMap: Record<string, string> = {};
  if (meaningful.length >= 2) {
    meaningful.slice(0, 6).forEach((chunk, idx) => {
      chaptersMap[String(idx + 1)] = chunk.slice(0, 9000);
    });
  } else {
    // Fallback: slice sequentially into up to 4 chapter-sized segments
    const body = clean.slice(0, 32000);
    const step = Math.max(2500, Math.ceil(body.length / 4));
    for (let i = 0; i < 4; i++) {
      const slice = body.slice(i * step, (i + 1) * step).trim();
      if (slice) chaptersMap[String(i + 1)] = slice.slice(0, 8000);
    }
  }

  return { index_text: indexText, chapters_map: chaptersMap };
}

const SINGLE_CHAPTER_PROPERTIES: Record<string, unknown> = {
  chapter_number: { type: 'integer' },
  title: { type: 'string' },
  world_theme: {
    type: 'object',
    properties: {
      sky_hex: { type: 'string' },
      ground_hex: { type: 'string' },
      accent_hex: { type: 'string' },
      prop_style: {
        type: 'string',
        enum: ['zen_pillars', 'cyber_nodes', 'ancient_ruins', 'crystal_spires'],
      },
      domain_mode: {
        type: 'string',
        enum: ['python_coding', 'machine_learning', 'ai_systems', 'general_adventure'],
      },
      layout_variant: {
        type: 'string',
        enum: ['arena_ring', 'zigzag_path', 'twin_platforms', 'citadel_steps'],
      },
    },
    required: ['sky_hex', 'ground_hex', 'accent_hex', 'prop_style', 'domain_mode', 'layout_variant'],
    additionalProperties: false,
  },
  knowledge_shards: {
    type: 'array',
    minItems: 3,
    maxItems: 3,
    items: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        summary: { type: 'string' },
        narration_script: { type: 'string' },
        diagram_badge: { type: 'string' },
        diagram_from: { type: 'string' },
        diagram_to: { type: 'string' },
      },
      required: ['title', 'summary', 'narration_script', 'diagram_badge', 'diagram_from', 'diagram_to'],
      additionalProperties: false,
    },
  },
  task_gate: {
    type: 'object',
    properties: {
      scenario: { type: 'string' },
      code_snippet: { type: 'string' },
      options: { type: 'array', minItems: 3, maxItems: 4, items: { type: 'string' } },
      correct_index: { type: 'integer' },
      explanation: { type: 'string' },
    },
    required: ['scenario', 'code_snippet', 'options', 'correct_index', 'explanation'],
    additionalProperties: false,
  },
  boss: {
    type: 'object',
    properties: {
      name: { type: 'string' },
      title: { type: 'string' },
      intro_speech: { type: 'string' },
      challenge_question: { type: 'string' },
      grading_rubric: { type: 'array', minItems: 3, maxItems: 4, items: { type: 'string' } },
    },
    required: ['name', 'title', 'intro_speech', 'challenge_question', 'grading_rubric'],
    additionalProperties: false,
  },
};

const INDEX_AND_CHAPTER1_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    book_title: { type: 'string' },
    author: { type: 'string' },
    description: { type: 'string' },
    domain_mode: {
      type: 'string',
      enum: ['python_coding', 'machine_learning', 'ai_systems', 'general_adventure'],
    },
    chapter_outline: {
      type: 'array',
      minItems: 4,
      maxItems: 5,
      items: {
        type: 'object',
        properties: {
          chapter_number: { type: 'integer' },
          title: { type: 'string' },
          focus_summary: { type: 'string' },
        },
        required: ['chapter_number', 'title', 'focus_summary'],
        additionalProperties: false,
      },
    },
    chapter_1: {
      type: 'object',
      properties: SINGLE_CHAPTER_PROPERTIES,
      required: ['chapter_number', 'title', 'world_theme', 'knowledge_shards', 'task_gate', 'boss'],
      additionalProperties: false,
    },
  },
  required: ['book_title', 'author', 'description', 'domain_mode', 'chapter_outline', 'chapter_1'],
  additionalProperties: false,
};

const SINGLE_CHAPTER_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: SINGLE_CHAPTER_PROPERTIES,
  required: ['chapter_number', 'title', 'world_theme', 'knowledge_shards', 'task_gate', 'boss'],
  additionalProperties: false,
};

const DEFAULT_THEMES = [
  { sky_hex: '#EEF2FF', ground_hex: '#F8FAFC', accent_hex: '#EA580C', prop_style: 'zen_pillars', layout_variant: 'arena_ring' },
  { sky_hex: '#EFF6FF', ground_hex: '#F8FAFC', accent_hex: '#2563EB', prop_style: 'cyber_nodes', layout_variant: 'zigzag_path' },
  { sky_hex: '#ECFDF5', ground_hex: '#F8FAFC', accent_hex: '#16A34A', prop_style: 'ancient_ruins', layout_variant: 'twin_platforms' },
  { sky_hex: '#F5F3FF', ground_hex: '#F8FAFC', accent_hex: '#7C3AED', prop_style: 'crystal_spires', layout_variant: 'citadel_steps' },
] as const;

function normalizeChapterPayload(ch: any, chNum: number, forcedDomain?: DomainMode) {
  const fallback = DEFAULT_THEMES[(chNum - 1) % DEFAULT_THEMES.length];
  const validProps = new Set(['zen_pillars', 'cyber_nodes', 'ancient_ruins', 'crystal_spires']);
  const validDomains = new Set(['python_coding', 'machine_learning', 'ai_systems', 'general_adventure']);
  const validLayouts = new Set(['arena_ring', 'zigzag_path', 'twin_platforms', 'citadel_steps']);

  const rawTheme = ch.world_theme || {};
  const propStyle = validProps.has(String(rawTheme.prop_style)) ? String(rawTheme.prop_style) : fallback.prop_style;
  const domainMode = forcedDomain
    ? forcedDomain
    : validDomains.has(String(rawTheme.domain_mode))
    ? (String(rawTheme.domain_mode) as DomainMode)
    : 'general_adventure';
  const layoutVariant = validLayouts.has(String(rawTheme.layout_variant))
    ? String(rawTheme.layout_variant)
    : fallback.layout_variant;
  const accentHex = safeHex(String(rawTheme.accent_hex || ''), fallback.accent_hex);

  const theme = {
    sky_hex: safeHex(String(rawTheme.sky_hex || ''), fallback.sky_hex),
    ground_hex: safeHex(String(rawTheme.ground_hex || ''), fallback.ground_hex),
    accent_hex: accentHex,
    prop_style: propStyle,
    domain_mode: domainMode,
    layout_variant: layoutVariant,
  };

  const rawShards = Array.isArray(ch.knowledge_shards) ? ch.knowledge_shards : [];
  const shards = [0, 1, 2].map((sIdx) => {
    const src = rawShards[sIdx] || {};
    const sTitle = String(src.title || `Shard ${sIdx + 1}`).trim();
    const sSummary = String(src.summary || 'Core insight from this chapter.').trim();
    const sNarr = String(src.narration_script || sSummary).trim();
    return {
      title: sTitle,
      summary: sSummary,
      narration_script: sNarr,
      concept_svg: renderConceptSvg(
        accentHex,
        String(src.diagram_badge || `SHARD ${sIdx + 1}`),
        sTitle,
        String(src.diagram_from || 'Core Idea'),
        String(src.diagram_to || 'Mastery'),
        sSummary,
      ),
    };
  });

  const rawGate = ch.task_gate || {};
  let options: string[] = Array.isArray(rawGate.options)
    ? rawGate.options.map((o: unknown) => String(o).trim()).filter(Boolean)
    : [];
  if (options.length < 2) {
    options = ['Apply the chapter principle', 'Ignore the system', 'Skip practice'];
  }
  let correctIdx = Number(rawGate.correct_index ?? 0);
  if (Number.isNaN(correctIdx) || correctIdx < 0 || correctIdx >= options.length) {
    correctIdx = 0;
  }

  const rawBoss = ch.boss || {};
  const bossName = String(rawBoss.name || `Chapter ${chNum} Guardian`).trim();
  let rubric: string[] = Array.isArray(rawBoss.grading_rubric)
    ? rawBoss.grading_rubric.map((r: unknown) => String(r).trim()).filter(Boolean)
    : [];
  if (rubric.length === 0) {
    rubric = ['Explains the core concept clearly', 'Uses chapter reasoning'];
  }

  return {
    chapter_number: chNum,
    title: String(ch.title || `Chapter ${chNum}`).trim(),
    world_theme: theme,
    knowledge_shards: shards,
    task_gate: {
      scenario: String(rawGate.scenario || 'Solve this challenge to lower the Boss shield.').trim(),
      code_snippet: String(rawGate.code_snippet || '').trim(),
      options: options.slice(0, 4),
      correct_index: correctIdx,
      explanation: String(rawGate.explanation || 'Applying the concept unlocks mastery.').trim(),
    },
    boss: {
      name: bossName,
      title: String(rawBoss.title || `Guardian of Chapter ${chNum}`).trim(),
      intro_speech: String(rawBoss.intro_speech || `I am ${bossName}! Prove your mastery!`).trim(),
      challenge_question: String(rawBoss.challenge_question || 'Explain the core lesson of this island.').trim(),
      grading_rubric: rubric.slice(0, 4),
    },
    xp_reward: chNum >= 4 ? 200 : 150,
  };
}

function domainPromptGuidance(): string {
  return (
    'Detect the book subject `domain_mode`:\n' +
    '- `"python_coding"` for Python/programming books -> `task_gate.code_snippet` MUST be a real 3-6 line Python snippet with a bug or output puzzle!\n' +
    '- `"machine_learning"` for ML/Deep Learning/Data Science books -> `task_gate.code_snippet` MUST be a concise equation/hyperparameter trace (e.g. `loss = (y - y_hat)^2`, `lr = 0.01`, `ReLU(z)`)!\n' +
    '- `"ai_systems"` for AI/LLM/Agents/Architecture books -> `task_gate.code_snippet` MUST be an AI pipeline trace (e.g. `Query -> Retriever -> Context -> LLM`)!\n' +
    '- `"general_adventure"` for non-tech/philosophy/history/habits books -> `task_gate.code_snippet` should be `""` (empty string) and `task_gate.scenario` a vivid real-life decision!\n'
  );
}

export async function generateBookIndexAndChapter1(params: {
  bookName: string | null;
  indexText: string;
  chapter1Text: string;
  languageCode?: string;
}): Promise<{
  book_title: string;
  author: string;
  description: string;
  domain_mode: DomainMode;
  chapter_outline: ChapterOutlineItem[];
  chapter_1: ReturnType<typeof normalizeChapterPayload>;
}> {
  const client = getClient();
  const langCode = params.languageCode || 'en-IN';
  const langName = LANGUAGE_MAP[langCode]?.name || 'English (India)';

  let sourceContext = '';
  if (params.bookName) sourceContext += `Book Title: ${params.bookName.trim()}\n`;
  if (params.indexText) sourceContext += `\nBook Index / Table of Contents Excerpt:\n${params.indexText.slice(0, 4500)}\n`;
  if (params.chapter1Text) sourceContext += `\nChapter 1 Content Excerpt:\n${params.chapter1Text.slice(0, 9000)}\n`;

  const systemPrompt =
    'You are a 3D educational game architect for Adhyay. ' +
    'To stay fast and focused, extract ONLY:\n' +
    '1. `chapter_outline`: 4 progressive chapters from the book Index/TOC (`chapter_number` 1..4, `title`, `focus_summary`).\n' +
    '2. `chapter_1`: Build ONLY Chapter 1 as a playable 3D island right now!\n' +
    domainPromptGuidance() +
    'For `chapter_1`: pick distinct `world_theme`, 3 `knowledge_shards` with short diagram labels, domain-tailored `task_gate`, and `boss`. ' +
    `Write all user-facing strings in ${langName} (${langCode}). Return strictly valid JSON.`;

  try {
    let payload: Record<string, any> | null = null;
    let lastErr: unknown = null;

    for (let attemptIdx = 0; attemptIdx < 2; attemptIdx++) {
      const response = await client.chat.completions({
        model: 'sarvam-105b',
        reasoning_effort: null as unknown as SarvamAI.ReasoningEffort,
        temperature: attemptIdx === 0 ? 0.35 : 0.2,
        max_tokens: 4096,
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'adhyay_index_and_ch1',
            strict: true,
            schema: INDEX_AND_CHAPTER1_SCHEMA,
          },
        } as unknown as SarvamAI.ResponseFormat,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: sourceContext },
        ],
      });
      const rawContent = response.choices[0]?.message?.content || '';
      try {
        payload = extractJsonPayload(rawContent);
        break;
      } catch (err) {
        lastErr = err;
      }
    }

    if (!payload) {
      throw new SarvamAPIError(`Sarvam 105B returned malformed JSON: ${String(lastErr)}`, 502);
    }

    const validDomains = new Set(['python_coding', 'machine_learning', 'ai_systems', 'general_adventure']);
    const domainMode: DomainMode = validDomains.has(String(payload.domain_mode))
      ? (String(payload.domain_mode) as DomainMode)
      : 'general_adventure';

    const rawOutline = Array.isArray(payload.chapter_outline) ? payload.chapter_outline : [];
    const outline: ChapterOutlineItem[] = rawOutline.slice(0, 5).map((item: any, idx: number) => ({
      chapter_number: idx + 1,
      title: String(item.title || `Chapter ${idx + 1}`).trim(),
      focus_summary: String(item.focus_summary || '').trim(),
    }));
    if (outline.length === 0) {
      outline.push({ chapter_number: 1, title: 'Chapter 1: Foundations', focus_summary: 'Core fundamentals' });
    }

    const chapter1 = normalizeChapterPayload(payload.chapter_1 || {}, 1, domainMode);
    if (outline[0] && chapter1.title) outline[0].title = chapter1.title;

    return {
      book_title: String(payload.book_title || params.bookName || 'Untitled 3D Book World').trim(),
      author: String(payload.author || 'Unknown Author').trim(),
      description: String(payload.description || 'A chapter-by-chapter 3D Adhyay learning world.').trim(),
      domain_mode: domainMode,
      chapter_outline: outline,
      chapter_1: chapter1,
    };
  } catch (err) {
    rethrowApiError('Sarvam 105B (Index + Chapter 1 Generation)', err);
  }
}

export async function generateSingleChapterIsland(params: {
  bookTitle: string;
  domainMode: DomainMode;
  chapterNumber: number;
  outlineItem: ChapterOutlineItem;
  chapterTextSlice: string;
  previousTitles: string[];
  languageCode?: string;
}): Promise<ReturnType<typeof normalizeChapterPayload>> {
  const client = getClient();
  const langCode = params.languageCode || 'en-IN';
  const langName = LANGUAGE_MAP[langCode]?.name || 'English (India)';
  const fallback = DEFAULT_THEMES[(params.chapterNumber - 1) % DEFAULT_THEMES.length];

  const systemPrompt =
    'You are a 3D educational game architect for Adhyay. ' +
    `Generate ONLY Chapter ${params.chapterNumber} as a unique, spacious 3D island level that feels distinct from earlier chapters (${params.previousTitles.join(', ') || 'none'}). ` +
    `Use \`domain_mode\`: "${params.domainMode}", \`layout_variant\`: "${fallback.layout_variant}", and \`prop_style\`: "${fallback.prop_style}".\n` +
    domainPromptGuidance() +
    `Write all user-facing strings in ${langName} (${langCode}). Return strictly valid JSON.`;

  const userPrompt =
    `Book Title: ${params.bookTitle}\n` +
    `Chapter ${params.chapterNumber} Title: ${params.outlineItem.title}\n` +
    `Chapter Focus: ${params.outlineItem.focus_summary}\n\n` +
    `Chapter Content Excerpt:\n${(params.chapterTextSlice || params.outlineItem.focus_summary).slice(0, 9000)}`;

  try {
    let payload: Record<string, any> | null = null;
    let lastErr: unknown = null;

    for (let attemptIdx = 0; attemptIdx < 2; attemptIdx++) {
      const response = await client.chat.completions({
        model: 'sarvam-105b',
        reasoning_effort: null as unknown as SarvamAI.ReasoningEffort,
        temperature: attemptIdx === 0 ? 0.35 : 0.2,
        max_tokens: 3200,
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: 'adhyay_single_chapter',
            strict: true,
            schema: SINGLE_CHAPTER_SCHEMA,
          },
        } as unknown as SarvamAI.ResponseFormat,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      });
      const rawContent = response.choices[0]?.message?.content || '';
      try {
        payload = extractJsonPayload(rawContent);
        break;
      } catch (err) {
        lastErr = err;
      }
    }

    if (!payload) {
      throw new SarvamAPIError(`Sarvam 105B returned malformed JSON for Chapter ${params.chapterNumber}: ${String(lastErr)}`, 502);
    }

    return normalizeChapterPayload(payload, params.chapterNumber, params.domainMode);
  } catch (err) {
    rethrowApiError(`Sarvam 105B (Chapter ${params.chapterNumber} Generation)`, err);
  }
}

// ---------------------------------------------------------------------------
// 3. Sarvam 105B Conversations -> Dynamic In-Character Boss Hint
// ---------------------------------------------------------------------------
export async function generateBossHint(params: {
  chapterTitle: string;
  bossName: string;
  bossTitle: string;
  knowledgeShards: Array<{ title?: string }>;
  challengeQuestion: string;
  gradingRubric: string[];
  userTranscript: string;
  verdict: string;
  languageCode?: string;
}): Promise<string> {
  const client = getClient();
  const langCode = params.languageCode || 'en-IN';
  const langName = LANGUAGE_MAP[langCode]?.name || 'English (India)';
  const shardTitles = params.knowledgeShards
    .map((s) => String(s.title || '').trim())
    .filter(Boolean)
    .join(', ');

  const systemPrompt =
    `You are ${params.bossName} (${params.bossTitle}), a dramatic yet fair 3D Island Boss in Adhyay. ` +
    `Speak in natural ${langName} (${langCode}) suitable for TTS (2 short sentences, no markdown). ` +
    'Acknowledge the player attempt, reference one of the Knowledge Shards on the island, and give a helpful hint without revealing the complete answer.';

  const userPrompt =
    `Chapter Island: ${params.chapterTitle}\n` +
    `Knowledge Shards: ${shardTitles}\n` +
    `Challenge Question: ${params.challengeQuestion}\n` +
    `Rubric: ${params.gradingRubric.join('; ')}\n` +
    `Player's Spoken Answer: "${params.userTranscript}"\n` +
    `Prism Verdict: ${params.verdict}\n` +
    'Respond in character now.';

  try {
    const response = await client.chat.completions({
      model: 'sarvam-105b-conversations',
      temperature: 0.65,
      max_tokens: 160,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    });
    return (response.choices[0]?.message?.content || '').trim();
  } catch (err) {
    rethrowApiError('Sarvam 105B Conversations (Boss Hint)', err);
  }
}

// ---------------------------------------------------------------------------
// 4. Saaras V4 (saaras:v4) -> Speech-to-Text
// ---------------------------------------------------------------------------
const ALLOWED_STT_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/mpeg3',
  'audio/x-mpeg-3',
  'audio/x-mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/pcm_s16le',
  'audio/l16',
  'audio/raw',
  'application/octet-stream',
  'audio/aac',
  'audio/x-aac',
  'audio/aiff',
  'audio/x-aiff',
  'audio/ogg',
  'audio/opus',
  'audio/flac',
  'audio/x-flac',
  'audio/mp4',
  'audio/x-m4a',
  'audio/amr',
  'audio/x-ms-wma',
  'audio/webm',
  'video/webm',
]);

export function normalizeAudioMime(mimeType: string | undefined, filename: string): string {
  const base = (mimeType || '').split(';')[0].trim().toLowerCase();
  if (ALLOWED_STT_MIMES.has(base)) return base;
  const ext = filename.includes('.') ? filename.split('.').pop()!.toLowerCase() : '';
  const map: Record<string, string> = {
    webm: 'audio/webm',
    ogg: 'audio/ogg',
    opus: 'audio/opus',
    wav: 'audio/wav',
    mp3: 'audio/mpeg',
    mp4: 'audio/mp4',
    m4a: 'audio/x-m4a',
  };
  return map[ext] || 'audio/webm';
}

export async function transcribeAudio(
  audioBytes: Buffer,
  filename = 'boss_attack.webm',
  mimeType = 'audio/webm',
  languageCode = 'en-IN',
): Promise<{ transcript: string; detectedLanguage: string }> {
  const client = getClient();
  const mode = languageCode !== 'en-IN' ? 'codemix' : 'transcribe';
  const cleanMime = normalizeAudioMime(mimeType, filename);

  try {
    const response = await client.speechToText.transcribe({
      file: { data: audioBytes, filename, contentType: cleanMime },
      model: 'saaras:v4',
      mode: mode as SarvamAI.Mode,
      language_code: languageCode as SarvamAI.SpeechToTextLanguage,
    });
    return {
      transcript: (response.transcript || '').trim(),
      detectedLanguage: response.language_code || languageCode,
    };
  } catch (err) {
    rethrowApiError('Saaras V4 (Speech-to-Text)', err);
  }
}

// ---------------------------------------------------------------------------
// 5. Bulbul V4 Flash (bulbul:v4-flash) -> Hash-Cached WAV TTS
// ---------------------------------------------------------------------------
export async function synthesizeSpeechCached(
  text: string,
  languageCode: string,
  db: DbClient,
): Promise<{ audioBase64: string; cacheHit: boolean }> {
  const langMeta = LANGUAGE_MAP[languageCode] || LANGUAGE_MAP['en-IN'];
  const speaker = langMeta.speaker;
  const safeText = trimForTts(text);
  if (!safeText) {
    throw new SarvamAPIError('Cannot synthesize empty narration text.', 400);
  }

  const digest = crypto
    .createHash('sha256')
    .update(`${languageCode}::${speaker}::${safeText}`)
    .digest('hex');

  const cached = await db.execute({
    sql: 'SELECT audio_base64 FROM audio_cache WHERE cache_key = ? LIMIT 1',
    args: [digest],
  });
  if (cached.rows.length > 0) {
    return { audioBase64: String(cached.rows[0].audio_base64), cacheHit: true };
  }

  const client = getClient();
  let audioB64 = '';
  try {
    const response = await client.textToSpeech.convert({
      text: safeText,
      language_code: languageCode as SarvamAI.TextToSpeechLanguage,
      model: 'bulbul:v4-flash',
      speaker: speaker as SarvamAI.TextToSpeechSpeaker,
      output_audio_codec: 'wav',
      enable_preprocessing: true,
    });

    if (!response.audios || response.audios.length === 0) {
      throw new SarvamAPIError('Bulbul V4 Flash returned empty audio.', 502);
    }
    audioB64 = response.audios[0];
  } catch (err) {
    rethrowApiError('Bulbul V4 Flash (Text-to-Speech)', err);
  }

  await db.execute({
    sql: 'INSERT OR IGNORE INTO audio_cache (cache_key, language_code, speaker, audio_base64) VALUES (?, ?, ?, ?)',
    args: [digest, languageCode, speaker, audioB64],
  });

  return { audioBase64: audioB64, cacheHit: false };
}

// ---------------------------------------------------------------------------
// 6. Sarvam Prism (sarvam-prism via decisions.create)
// ---------------------------------------------------------------------------
export async function evaluateBossAttackWithPrism(params: {
  challengeQuestion: string;
  gradingRubric: string[];
  userTranscript: string;
  chapterContext: string;
}): Promise<{
  verdict: 'Mastered' | 'Partial' | 'Needs Hint';
  confidence: number;
  probabilities: Record<string, number>;
  rubric_score: number;
}> {
  const client = getClient();
  const rubricLines = params.gradingRubric.map((r) => `- ${r}`).join('\n');
  const stateText =
    `Chapter Island Context:\n${params.chapterContext}\n\n` +
    `Boss Challenge Question:\n${params.challengeQuestion}\n\n` +
    `Grading Rubric:\n${rubricLines}\n\n` +
    `Player's Spoken Answer:\n"${params.userTranscript}"`;

  try {
    const response = await client.decisions.create({
      model: 'sarvam-prism',
      state: stateText,
      questions: {
        mastery_tier: {
          type: 'choice',
          instructions:
            'Evaluate how well the player spoken answer satisfies the grading rubric. Code-mixed Indian English (Hinglish, Tanglish, etc.) is completely valid if the concept is accurate.',
          criteria: {
            Mastered: 'Clearly and accurately explains the core concept and covers almost all rubric points.',
            Partial: 'Shows partial understanding or hits some rubric points, but misses key reasoning.',
            'Needs Hint': 'Off-topic, very incomplete, factually wrong, or too vague.',
          },
        },
        rubric_coverage: {
          type: 'score',
          instructions: 'Rate mastery from 0 (none) to 4 (complete).',
          criteria: ['0', '1', '2', '3', '4'],
        },
      },
    });

    const tierAns = response.answers.mastery_tier as SarvamAI.SystemOneAnswer.Choice;
    const scoreAns = response.answers.rubric_coverage as SarvamAI.SystemOneAnswer.Score;
    const probs = tierAns.probabilities || {};
    const masteredProb = Number(probs.Mastered || 0);
    const partialProb = Number(probs.Partial || 0);

    const calibrated = Number(Math.min(1, Math.max(0, masteredProb + 0.5 * partialProb)).toFixed(4));
    let verdict: 'Mastered' | 'Partial' | 'Needs Hint';
    let confidence: number;

    if (calibrated >= 0.7 || (tierAns.choice === 'Mastered' && masteredProb >= 0.65)) {
      verdict = 'Mastered';
      confidence = Number(Math.max(masteredProb, calibrated).toFixed(4));
    } else if (calibrated >= 0.4 || tierAns.choice === 'Partial') {
      verdict = 'Partial';
      confidence = calibrated;
    } else {
      verdict = 'Needs Hint';
      confidence = calibrated;
    }

    return {
      verdict,
      confidence,
      probabilities: {
        Mastered: Number(Number(probs.Mastered || 0).toFixed(4)),
        Partial: Number(Number(probs.Partial || 0).toFixed(4)),
        'Needs Hint': Number(Number(probs['Needs Hint'] || 0).toFixed(4)),
      },
      rubric_score: Number(scoreAns.score || 0),
    };
  } catch (err) {
    rethrowApiError('Sarvam Prism (Boss Grading)', err);
  }
}

// ---------------------------------------------------------------------------
// 7. Mayura / Sarvam Translate -> Cached Multilingual Translation
// ---------------------------------------------------------------------------
export async function translateTextCached(
  text: string,
  targetLanguageCode: string,
  db: DbClient,
  sourceLanguageCode = 'en-IN',
): Promise<string> {
  const cleanText = (text || '').trim();
  if (!cleanText || targetLanguageCode === sourceLanguageCode) return cleanText;

  const digest = crypto
    .createHash('sha256')
    .update(`${sourceLanguageCode}::${targetLanguageCode}::${cleanText}`)
    .digest('hex');

  const cached = await db.execute({
    sql: 'SELECT translated_text FROM translation_cache WHERE cache_key = ? LIMIT 1',
    args: [digest],
  });
  if (cached.rows.length > 0) {
    return String(cached.rows[0].translated_text);
  }

  const client = getClient();
  let translated = '';
  let lastErr: unknown = null;

  for (const [modelName, modeName] of [
    ['mayura:v1', 'modern-colloquial'],
    ['sarvam-translate:v1', 'formal'],
  ] as const) {
    try {
      const resp = await client.text.translate({
        input: cleanText,
        source_language_code: sourceLanguageCode as SarvamAI.TranslateSourceLanguage,
        target_language_code: targetLanguageCode as SarvamAI.TranslateTargetLanguage,
        model: modelName as SarvamAI.TranslateModel,
        mode: modeName as SarvamAI.TranslateMode,
      });
      translated = (resp.translated_text || '').trim();
      if (translated) break;
    } catch (err) {
      lastErr = err;
    }
  }

  if (!translated) {
    rethrowApiError('Mayura / Sarvam Translate', lastErr);
  }

  await db.execute({
    sql: 'INSERT OR IGNORE INTO translation_cache (cache_key, source_language_code, target_language_code, translated_text) VALUES (?, ?, ?, ?)',
    args: [digest, sourceLanguageCode, targetLanguageCode, translated],
  });

  return translated;
}
