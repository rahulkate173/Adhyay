export type BookDomain = 'SDE_CODING' | 'ARTS_HUMANITIES' | 'STEM_MATH' | 'SELF_HELP' | 'GENERAL';

export interface ResourceWallet {
  goldXP: number;
  elixirRecall: number;
  gemsMastery: number;
  streakDays: number;
}

export type BuildingType =
  | 'TOWN_HALL'
  | 'CHAPTER_FORT'
  | 'FLASHCARD_COLLECTOR'
  | 'SPELL_FACTORY'
  | 'BOSS_CITADEL';

export type LandmarkStyle =
  | 'TOWN_HALL'
  | 'CODE_SPIRE'
  | 'HABIT_FORGE'
  | 'OBSERVATORY'
  | 'PHILOSOPHY_TEMPLE'
  | 'ARCHIVE_KEEP';

export interface GridCoord {
  x: number;
  z: number;
  size: 2 | 3;
}

export interface VillageBuilding {
  id: string;
  bookId: string;
  chapterIndex: number; // 1 to 4
  type: BuildingType;
  level: number; // 0 = Fog/Ruins, 1 = Wood, 2 = Stone, 3 = Maxed Citadel
  starsEarned: 0 | 1 | 2 | 3;
  coord: GridCoord;
  pendingCollectAmount: number;
  nextReviewAt: string; // ISO timestamp
  name: string;
  bookTitle: string;
  chapterTitle: string;
  landmarkStyle: LandmarkStyle;
  accentHex: string;
  conceptSummary: string;
  concepts: string[];
  promptQuestion: string;
  codeSnippet?: string;
  backendWorldId?: number;
  backendChapterId?: number;
  constructingUntil?: number;
  underAttack?: boolean;
}

export type RaidMode = 'MOCK_INTERVIEW' | 'SOCRATIC_SUMMARY' | 'STEM_DERIVATION' | 'BOSS_FIGHT';

export interface RaidSession {
  id: string;
  bookId: string;
  buildingId: string;
  domain: BookDomain;
  chapterIndex: number;
  mode: RaidMode;
  timeLimitSec: number;
  rubricCriteria: [string, string, string];
  scoreStars: 0 | 1 | 2 | 3;
  bossName: string;
  bookTitle: string;
  chapterTitle: string;
  promptQuestion: string;
  codeSnippet?: string;
  backendWorldId?: number;
  backendChapterId?: number;
  questions: [string, string, string];
  currentStage: 0 | 1 | 2;
}

export interface VillageBookMeta {
  id: string;
  title: string;
  author: string;
  domain: BookDomain;
  landmarkStyle: LandmarkStyle;
  accentHex: string;
  totalChapters: number;
  completedChapters: number;
  backendWorldId?: number;
}

export type ActiveModalKind = 'NONE' | 'INFO' | 'COLLECT' | 'UPGRADE' | 'RAID' | 'SHOP' | 'CODE_CONSOLE';
export type ShopTab = 'BUILDER' | 'DISCOVERY';

export interface FlyingLootParticle {
  id: string;
  kind: 'GOLD' | 'ELIXIR' | 'GEMS';
  amount: number;
  createdAt: number;
}
