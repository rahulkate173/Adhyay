import type {
  BossAttackResponse,
  HealthStatus,
  LanguageOption,
  LeaderboardEntry,
  LibraryBook,
  NarrateResponse,
  UserProfile,
  WorldDetail,
  WorldSummary,
} from './types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export class ApiClientError extends Error {
  status: number;
  errorType?: string;

  constructor(message: string, status: number, errorType?: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.errorType = errorType;
  }
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, init);
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { detail: text || `HTTP ${res.status}` };
  }

  if (!res.ok) {
    const detail = data?.detail || `Request failed with status ${res.status}`;
    throw new ApiClientError(detail, res.status, data?.error_type);
  }
  return data as T;
}

export const api = {
  getHealth(): Promise<HealthStatus> {
    return requestJson<HealthStatus>('/api/health');
  },

  getLanguages(): Promise<LanguageOption[]> {
    return requestJson<LanguageOption[]>('/api/languages');
  },

  upsertUserSession(username: string, preferredLanguage: string): Promise<UserProfile> {
    return requestJson<UserProfile>('/api/users/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, preferred_language: preferredLanguage }),
    });
  },

  register(username: string, password: string, preferredLanguage: string): Promise<UserProfile> {
    return requestJson<UserProfile>('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, preferred_language: preferredLanguage }),
    });
  },

  login(username: string, password: string): Promise<UserProfile> {
    return requestJson<UserProfile>('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
  },

  listWorlds(username?: string): Promise<WorldSummary[]> {
    const q = username ? `?username=${encodeURIComponent(username)}` : '';
    return requestJson<WorldSummary[]>(`/api/worlds${q}`);
  },

  getWorldDetail(worldId: number, username?: string): Promise<WorldDetail> {
    const q = username ? `?username=${encodeURIComponent(username)}` : '';
    return requestJson<WorldDetail>(`/api/worlds/${worldId}${q}`);
  },

  createWorld(params: {
    bookName: string;
    author?: string;
    languageCode: string;
    file?: File | null;
  }): Promise<WorldDetail> {
    const form = new FormData();
    if (params.bookName.trim()) form.append('book_name', params.bookName.trim());
    if (params.author?.trim()) form.append('author', params.author.trim());
    form.append('language_code', params.languageCode);
    if (params.file) form.append('file', params.file);

    return requestJson<WorldDetail>('/api/worlds/create', {
      method: 'POST',
      body: form,
    });
  },

  saveChapterProgress(
    chapterId: number,
    username: string,
    shardsCollected: number[],
    taskCompleted: boolean,
  ): Promise<{ status: string; shards_collected: number[]; task_completed: boolean }> {
    return requestJson(`/api/chapters/${chapterId}/progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username,
        shards_collected: shardsCollected,
        task_completed: taskCompleted,
      }),
    });
  },

  translateBatch(texts: string[], targetLanguage: string): Promise<{ translations: Record<string, string> }> {
    return requestJson<{ translations: Record<string, string> }>('/api/translate/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts, target_language: targetLanguage, source_language: 'en-IN' }),
    });
  },

  narrate(chapterId: number, text: string, languageCode: string, translateIfNeeded = true): Promise<NarrateResponse> {
    return requestJson<NarrateResponse>(`/api/chapters/${chapterId}/narrate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        language_code: languageCode,
        translate_if_needed: translateIfNeeded,
      }),
    });
  },

  bossAttackVoice(
    chapterId: number,
    audioBlob: Blob,
    username: string,
    languageCode: string,
    customQuestion?: string,
    customRubric?: string[],
  ): Promise<BossAttackResponse> {
    const form = new FormData();
    const ext = audioBlob.type.includes('wav') ? 'wav' : audioBlob.type.includes('ogg') ? 'ogg' : 'webm';
    form.append('audio', audioBlob, `boss_attack.${ext}`);
    form.append('username', username);
    form.append('language_code', languageCode);
    if (customQuestion) form.append('custom_question', customQuestion);
    if (customRubric && customRubric.length > 0) form.append('custom_rubric', JSON.stringify(customRubric));

    return requestJson<BossAttackResponse>(`/api/chapters/${chapterId}/boss-attack`, {
      method: 'POST',
      body: form,
    });
  },

  bossAttackText(
    chapterId: number,
    username: string,
    answerText: string,
    languageCode: string,
    customQuestion?: string,
    customRubric?: string[],
  ): Promise<BossAttackResponse> {
    return requestJson<BossAttackResponse>(`/api/chapters/${chapterId}/boss-attack-text`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username,
        answer_text: answerText,
        language_code: languageCode,
        custom_question: customQuestion,
        custom_rubric: customRubric,
      }),
    });
  },

  getLeaderboard(): Promise<LeaderboardEntry[]> {
    return requestJson<LeaderboardEntry[]>('/api/leaderboard');
  },

  searchFreeBooks(query: string, source = 'all', page = 1): Promise<LibraryBook[]> {
    const params = new URLSearchParams({ q: query, source, page: String(page) });
    return requestJson<LibraryBook[]>(`/api/library/search?${params.toString()}`);
  },

  createWorldFromLibrary(payload: {
    title: string;
    author: string;
    source: string;
    text_url?: string | null;
    pdf_url?: string | null;
    attribution?: string;
    license?: string;
    description?: string | null;
    subjects?: string[];
    language_code: string;
    username?: string;
  }): Promise<WorldDetail> {
    return requestJson<WorldDetail>('/api/worlds/from-library', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  generateNextChapter(
    worldId: number,
    chapterNumber: number,
    username: string,
    languageCode: string,
  ): Promise<WorldDetail> {
    return requestJson<WorldDetail>(`/api/worlds/${worldId}/chapters/${chapterNumber}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, language_code: languageCode }),
    });
  },
};
