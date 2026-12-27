export interface LanguageOption {
  code: string;
  name: string;
  native_name: string;
  speaker: string;
}

export interface HealthStatus {
  status: string;
  sarvam_configured: boolean;
  database_connected: boolean;
  database_backend?: string;
  worlds_count: number;
  sarvam_products: string[];
}

export interface UserProfile {
  id: number;
  username: string;
  total_xp: number;
  current_streak: number;
  best_streak: number;
  chapters_conquered: number;
  books_completed: number;
  preferred_language: string;
}

export type DomainMode = 'python_coding' | 'machine_learning' | 'ai_systems' | 'general_adventure';
export type LayoutVariant = 'arena_ring' | 'zigzag_path' | 'twin_platforms' | 'citadel_steps';

export interface WorldTheme {
  sky_hex: string;
  ground_hex: string;
  accent_hex: string;
  prop_style: 'zen_pillars' | 'cyber_nodes' | 'ancient_ruins' | 'crystal_spires';
  domain_mode?: DomainMode;
  layout_variant?: LayoutVariant;
}

export interface KnowledgeShard {
  title: string;
  summary: string;
  narration_script: string;
  concept_svg: string;
}

export interface TaskGate {
  scenario: string;
  code_snippet?: string;
  options: string[];
  correct_index: number;
  explanation: string;
}

export interface ChapterOutlineItem {
  chapter_number: number;
  title: string;
  focus_summary: string;
}

export interface BossSpec {
  name: string;
  title: string;
  intro_speech: string;
  challenge_question: string;
  grading_rubric: string[];
}

export interface ChapterIsland {
  id: number;
  world_id: number;
  chapter_number: number;
  title: string;
  world_theme: WorldTheme;
  knowledge_shards: KnowledgeShard[];
  task_gate: TaskGate;
  boss: BossSpec;
  xp_reward: number;
  status: 'locked' | 'current' | 'completed';
  shards_collected: number[];
  task_completed: boolean;
  boss_hp: number;
  best_verdict?: string | null;
  best_confidence: number;
  xp_earned: number;
}

export interface WorldSummary {
  id: number;
  title: string;
  author: string;
  description: string;
  source_type: string;
  accent_hex: string;
  total_chapters: number;
  completed_chapters: number;
  created_at: string;
}

export interface WorldDetail extends WorldSummary {
  chapter_outline?: ChapterOutlineItem[];
  chapters: ChapterIsland[];
}

export interface NarrateResponse {
  audio_base64: string;
  mime_type: string;
  spoken_text: string;
  language_code: string;
  cache_hit: boolean;
}

export interface BossAttackResponse {
  transcript: string;
  detected_language?: string | null;
  verdict: 'Mastered' | 'Partial' | 'Needs Hint';
  confidence: number;
  probabilities: Record<string, number>;
  rubric_score?: number | null;
  boss_damage: number;
  boss_hp_remaining: number;
  boss_defeated: boolean;
  xp_awarded: number;
  streak_bonus: number;
  feedback_text: string;
  audio_base64?: string | null;
  audio_mime_type: string;
  audio_cache_hit: boolean;
  unlocked_next_chapter: boolean;
  book_just_completed: boolean;
  user: UserProfile;
}

export interface LeaderboardEntry {
  rank: number;
  username: string;
  total_xp: number;
  chapters_conquered: number;
  books_completed: number;
  best_streak: number;
  current_streak: number;
  preferred_language: string;
}

export interface BookFormats {
  pdf_url?: string | null;
  epub_url?: string | null;
  text_url?: string | null;
  web_url?: string | null;
}

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  cover_url?: string | null;
  source: string;
  has_full_text: boolean;
  downloadable?: boolean;
  text_url?: string | null;
  pdf_url?: string | null;
  epub_url?: string | null;
  formats?: BookFormats;
  subjects: string[];
  isbn?: string | null;
  doi?: string | null;
  publication_year?: number | null;
  publisher?: string | null;
  description?: string | null;
  language?: string;
  license?: string;
  commercial_use_allowed?: boolean | null;
  attribution?: string;
}
