import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { UserProfile, WorldDetail, WorldSummary } from '../types';
import type {
  ActiveModalKind,
  BookDomain,
  BuildingType,
  FlyingLootParticle,
  GridCoord,
  LandmarkStyle,
  RaidMode,
  RaidSession,
  ResourceWallet,
  ShopTab,
  VillageBookMeta,
  VillageBuilding,
} from '../types/game';

export const GRID_SIZE = 24;

export function inferBookDomain(title: string, description = '', domainMode?: string): BookDomain {
  if (domainMode === 'python_coding' || domainMode === 'ai_systems') return 'SDE_CODING';
  if (domainMode === 'machine_learning') return 'STEM_MATH';
  const hay = `${title} ${description}`.toLowerCase();
  if (/(python|algorithm|code|coding|system|software|data-intensive|programming|rust|typescript)/.test(hay)) {
    return 'SDE_CODING';
  }
  if (/(relativity|physics|math|calculus|linear algebra|machine learning|neural|quantum)/.test(hay)) {
    return 'STEM_MATH';
  }
  if (/(meditation|republic|philosophy|history|ethics|art of war|stoic|sapiens)/.test(hay)) {
    return 'ARTS_HUMANITIES';
  }
  if (/(habit|atomic|deep work|mindset|focus|productivity|alchemist)/.test(hay)) {
    return 'SELF_HELP';
  }
  return 'GENERAL';
}

export function inferLandmarkStyle(domain: BookDomain, type: BuildingType): LandmarkStyle {
  if (type === 'TOWN_HALL') return 'TOWN_HALL';
  if (domain === 'SDE_CODING') return 'CODE_SPIRE';
  if (domain === 'STEM_MATH') return 'OBSERVATORY';
  if (domain === 'SELF_HELP') return 'HABIT_FORGE';
  if (domain === 'ARTS_HUMANITIES') return 'PHILOSOPHY_TEMPLE';
  return 'ARCHIVE_KEEP';
}

export function raidModeForDomain(domain: BookDomain): RaidMode {
  if (domain === 'SDE_CODING') return 'MOCK_INTERVIEW';
  if (domain === 'ARTS_HUMANITIES') return 'SOCRATIC_SUMMARY';
  if (domain === 'STEM_MATH') return 'STEM_DERIVATION';
  return 'BOSS_FIGHT';
}

export function rubricForDomain(domain: BookDomain): [string, string, string] {
  if (domain === 'SDE_CODING') {
    return [
      '1★ Working core logic or accurate code flow explanation',
      '2★ Optimal time & space complexity reasoning',
      '3★ Clean edge cases & architectural trade-offs',
    ];
  }
  if (domain === 'ARTS_HUMANITIES') {
    return [
      '1★ Clear, accurate central thesis statement',
      '2★ Cites key principles & historical/philosophical context',
      '3★ Persuasive rebuttal handling counter-arguments',
    ];
  }
  if (domain === 'STEM_MATH') {
    return [
      '1★ Correct directional behavior & intuition',
      '2★ Valid derivation steps & variable relationships',
      '3★ Complete first-principles proof & boundary intuition',
    ];
  }
  return [
    '1★ Explains the core chapter framework',
    '2★ Connects at least two key concepts accurately',
    '3★ Concrete real-world synthesis & mastery',
  ];
}

function rectsOverlap(a: GridCoord, b: GridCoord, padding = 1): boolean {
  const ax1 = a.x - padding;
  const az1 = a.z - padding;
  const ax2 = a.x + a.size - 1 + padding;
  const az2 = a.z + a.size - 1 + padding;
  const bx1 = b.x;
  const bz1 = b.z;
  const bx2 = b.x + b.size - 1;
  const bz2 = b.z + b.size - 1;
  return ax1 <= bx2 && ax2 >= bx1 && az1 <= bz2 && az2 >= bz1;
}

export function findOpenGridSlot(existing: VillageBuilding[], size: 2 | 3): GridCoord {
  // Spiral outward from center (11, 11) so newly purchased books stay close to Town Hall
  const candidates: Array<{ x: number; z: number; dist: number }> = [];
  for (let x = 2; x <= GRID_SIZE - size - 2; x++) {
    for (let z = 2; z <= GRID_SIZE - size - 2; z++) {
      const cx = x + size / 2;
      const cz = z + size / 2;
      const dist = Math.hypot(cx - 12, cz - 12);
      candidates.push({ x, z, dist });
    }
  }
  candidates.sort((a, b) => a.dist - b.dist);

  for (const cand of candidates) {
    const slot: GridCoord = { x: cand.x, z: cand.z, size };
    const collides = existing.some((b) => rectsOverlap(slot, b.coord, 1));
    if (!collides) return slot;
  }
  return { x: 2, z: 2, size };
}

const PAST_DUE_ISO = new Date(Date.now() - 60_000).toISOString();
const FUTURE_SOON_ISO = new Date(Date.now() + 4 * 3600_000).toISOString();

const SEED_BOOKS: Record<string, VillageBookMeta> = {
  'think-python': {
    id: 'think-python',
    title: 'Think Python',
    author: 'Allen B. Downey',
    domain: 'SDE_CODING',
    landmarkStyle: 'CODE_SPIRE',
    accentHex: '#10B981',
    totalChapters: 4,
    completedChapters: 0,
  },
  'atomic-habits': {
    id: 'atomic-habits',
    title: 'Atomic Habits',
    author: 'James Clear',
    domain: 'SELF_HELP',
    landmarkStyle: 'HABIT_FORGE',
    accentHex: '#EA580C',
    totalChapters: 4,
    completedChapters: 0,
  },
  relativity: {
    id: 'relativity',
    title: 'Relativity',
    author: 'Albert Einstein',
    domain: 'STEM_MATH',
    landmarkStyle: 'OBSERVATORY',
    accentHex: '#3B82F6',
    totalChapters: 4,
    completedChapters: 0,
  },
};

const SEED_BUILDINGS: VillageBuilding[] = [
  {
    id: 'th-central',
    bookId: 'think-python',
    chapterIndex: 1,
    type: 'TOWN_HALL',
    level: 1,
    starsEarned: 0,
    coord: { x: 10, z: 10, size: 3 },
    pendingCollectAmount: 0,
    nextReviewAt: FUTURE_SOON_ISO,
    name: 'Adhyay Town Hall',
    bookTitle: 'Village Command',
    chapterTitle: 'Mastery Core · Tier 1',
    landmarkStyle: 'TOWN_HALL',
    accentHex: '#F59E0B',
    conceptSummary: 'Clear all Chapter 1 buildings & defeat the Chapter 1 Boss Citadel to upgrade your Town Hall to Tier 2.',
    concepts: ['Chapter 1 Mastery', 'Defeat Ch 1 Boss', 'Unlock Tier 2 Citadel'],
    promptQuestion: 'Explain how combining active recall with structured chapter goals accelerates mastery.',
  },
  {
    id: 'tp-ch1-fort',
    bookId: 'think-python',
    chapterIndex: 1,
    type: 'CHAPTER_FORT',
    level: 1,
    starsEarned: 1,
    coord: { x: 5, z: 10, size: 3 },
    pendingCollectAmount: 65,
    nextReviewAt: PAST_DUE_ISO,
    name: 'Think Python · Code Spire',
    bookTitle: 'Think Python',
    chapterTitle: 'Ch 1: Variables, References & Heap Memory',
    landmarkStyle: 'CODE_SPIRE',
    accentHex: '#10B981',
    conceptSummary: 'Python variables are dynamic labels pointing to typed objects in heap memory; reassignment moves arrows without mutating old ints.',
    concepts: ['Names as References', 'Dynamic Object Types', 'Reassignment Arrow Model'],
    promptQuestion: 'What happens in memory when you run x = 100; y = x; x = 150 in Python?',
    codeSnippet: 'xp = 100\nbackup = xp\nxp = 150\nprint(xp, backup)',
  },
  {
    id: 'ah-ch1-collector',
    bookId: 'atomic-habits',
    chapterIndex: 1,
    type: 'FLASHCARD_COLLECTOR',
    level: 1,
    starsEarned: 1,
    coord: { x: 15, z: 10, size: 2 },
    pendingCollectAmount: 45,
    nextReviewAt: PAST_DUE_ISO,
    name: 'Atomic Habits · Habit Forge',
    bookTitle: 'Atomic Habits',
    chapterTitle: 'Ch 1: 1% Compounding & Habit Loop',
    landmarkStyle: 'HABIT_FORGE',
    accentHex: '#EA580C',
    conceptSummary: '1% daily improvements compound 37.78x in a year through the Cue → Craving → Response → Reward loop.',
    concepts: ['1.01^365 = 37.78x', 'Plateau of Latent Potential', 'Identity-Based Habits'],
    promptQuestion: 'How does the 4-stage Habit Loop connect identity change to tiny 1% daily gains?',
    codeSnippet: 'daily_gain = 1.01\nyearly = daily_gain ** 365\nprint(f"1% better daily = {yearly:.2f}x in 1 year")',
  },
  {
    id: 'rel-ch1-spell',
    bookId: 'relativity',
    chapterIndex: 1,
    type: 'SPELL_FACTORY',
    level: 1,
    starsEarned: 0,
    coord: { x: 10, z: 5, size: 2 },
    pendingCollectAmount: 55,
    nextReviewAt: PAST_DUE_ISO,
    name: 'Relativity · Observatory',
    bookTitle: 'Relativity',
    chapterTitle: 'Ch 1: Inertial Frames & Constant c',
    landmarkStyle: 'OBSERVATORY',
    accentHex: '#3B82F6',
    conceptSummary: 'The speed of light c is invariant across all inertial observers, forcing space and time intervals to dilate cleanly.',
    concepts: ['Inertial Reference Frames', 'Invariance of Light Speed c', 'Relativity of Simultaneity'],
    promptQuestion: 'Why must moving clocks tick slower when the speed of light stays constant for every observer?',
    codeSnippet: 'import math\nv_over_c = 0.8\ngamma = 1 / math.sqrt(1 - v_over_c ** 2)\nprint(f"Time dilation gamma at 0.8c = {gamma:.3f}x")',
  },
  {
    id: 'boss-ch1-citadel',
    bookId: 'think-python',
    chapterIndex: 1,
    type: 'BOSS_CITADEL',
    level: 1,
    starsEarned: 0,
    coord: { x: 10, z: 15, size: 3 },
    pendingCollectAmount: 0,
    nextReviewAt: FUTURE_SOON_ISO,
    name: 'Chapter 1 Boss Citadel',
    bookTitle: 'Think Python',
    chapterTitle: 'Guardian: Alias & Stack Sentinel',
    landmarkStyle: 'CODE_SPIRE',
    accentHex: '#DC2626',
    conceptSummary: 'Defeat the Chapter 1 Boss in a live Sarvam AI Voice Raid to unlock Chapter 2 islands and Town Hall Level 2!',
    concepts: ['Object Identity vs Value', 'Complexity & References', 'Verbal Code Defense'],
    promptQuestion: 'In Think Python, explain why mutating a list alias modifies both references whereas reassigning an integer does not.',
    codeSnippet: 'a = [1, 2]\nb = a\nb.append(3)\nprint(a)',
  },
  {
    id: 'tp-ch2-locked',
    bookId: 'think-python',
    chapterIndex: 2,
    type: 'CHAPTER_FORT',
    level: 0,
    starsEarned: 0,
    coord: { x: 5, z: 15, size: 2 },
    pendingCollectAmount: 0,
    nextReviewAt: FUTURE_SOON_ISO,
    name: 'Think Python · Ch 2 Ruins',
    bookTitle: 'Think Python',
    chapterTitle: 'Ch 2: Functions & Stack Frames (Locked)',
    landmarkStyle: 'CODE_SPIRE',
    accentHex: '#6366F1',
    conceptSummary: 'Locked under Fog of War! Beat Chapter 1 Boss Citadel and upgrade Town Hall to reveal and build Chapter 2.',
    concepts: ['Call Stack Frames', 'Parameters vs Arguments', 'Scope Isolation'],
    promptQuestion: 'Explain how local stack frames prevent variable collisions between function calls.',
  },
];

interface VillageState {
  townHallLevel: number;
  wallet: ResourceWallet;
  books: Record<string, VillageBookMeta>;
  buildings: VillageBuilding[];
  selectedBuildingId: string | null;
  activeModal: ActiveModalKind;
  shopTab: ShopTab;
  activeRaid: RaidSession | null;
  lootParticles: FlyingLootParticle[];
  townHallUpgradeBanner: string | null;

  syncBackendUser: (user: UserProfile) => void;
  syncWorldsFromBackend: (worlds: WorldSummary[], activeWorld?: WorldDetail | null) => void;
  selectBuilding: (buildingId: string | null) => void;
  openModal: (kind: ActiveModalKind, tab?: ShopTab) => void;
  closeModal: () => void;
  setShopTab: (tab: ShopTab) => void;

  completeCollect: (buildingId: string, goldEarned: number, elixirEarned: number) => void;
  upgradeBuilding: (buildingId: string) => { ok: boolean; reason?: string; triggersTownHallNextChapter?: boolean };
  canUpgradeTownHall: () => { eligible: boolean; reason?: string };
  startRaidForBuilding: (buildingId?: string) => RaidSession | null;
  completeRaid: (
    raidId: string,
    stars: 0 | 1 | 2 | 3,
    goldEarned: number,
    elixirEarned: number,
    gemsEarned: number,
  ) => void;
  spawnBookOnGrid: (world: WorldDetail) => void;
  awardLoot: (gold: number, elixir: number, gems: number) => void;
  dismissLootParticle: (id: string) => void;
  clearUpgradeBanner: () => void;
  resetVillage: () => void;
}

export const useVillageStore = create<VillageState>()(
  persist(
    (set, get) => ({
      townHallLevel: 1,
      wallet: {
        goldXP: 240,
        elixirRecall: 120,
        gemsMastery: 5,
        streakDays: 2,
      },
      books: SEED_BOOKS,
      buildings: SEED_BUILDINGS,
      selectedBuildingId: null,
      activeModal: 'NONE',
      shopTab: 'BUILDER',
      activeRaid: null,
      lootParticles: [],
      townHallUpgradeBanner: null,

      syncBackendUser: (user) =>
        set((state) => ({
          wallet: {
            goldXP: Math.max(state.wallet.goldXP, user.total_xp),
            elixirRecall: state.wallet.elixirRecall,
            gemsMastery: Math.max(state.wallet.gemsMastery, user.chapters_conquered * 2),
            streakDays: Math.max(state.wallet.streakDays, user.current_streak),
          },
        })),

      syncWorldsFromBackend: (worlds, activeWorld) =>
        set((state) => {
          const nextBooks = { ...state.books };
          const nextBuildings = state.buildings.map((b) => ({ ...b }));

          for (const w of worlds) {
            const matchKey = Object.keys(nextBooks).find(
              (k) => nextBooks[k].title.toLowerCase() === w.title.toLowerCase(),
            );
            if (matchKey) {
              nextBooks[matchKey] = {
                ...nextBooks[matchKey],
                backendWorldId: w.id,
                totalChapters: Math.max(nextBooks[matchKey].totalChapters, w.total_chapters),
                completedChapters: Math.max(nextBooks[matchKey].completedChapters, w.completed_chapters),
              };
              for (const b of nextBuildings) {
                if (b.bookId === matchKey) {
                  b.backendWorldId = w.id;
                }
              }
            }
          }

          if (activeWorld) {
            for (const ch of activeWorld.chapters) {
              for (const b of nextBuildings) {
                if (
                  b.bookTitle.toLowerCase() === activeWorld.title.toLowerCase() &&
                  b.chapterIndex === ch.chapter_number
                ) {
                  b.backendWorldId = activeWorld.id;
                  b.backendChapterId = ch.id;
                  if (ch.status === 'completed' && b.starsEarned === 0) {
                    b.starsEarned = 3;
                    b.level = Math.max(2, b.level);
                  }
                }
              }
            }
          }

          return { books: nextBooks, buildings: nextBuildings };
        }),

      selectBuilding: (buildingId) =>
        set({
          selectedBuildingId: buildingId,
        }),

      openModal: (kind, tab) =>
        set((state) => ({
          activeModal: kind,
          shopTab: tab || state.shopTab,
        })),

      closeModal: () =>
        set({
          activeModal: 'NONE',
          activeRaid: null,
        }),

      setShopTab: (tab) => set({ shopTab: tab }),

      completeCollect: (buildingId, goldEarned, elixirEarned) =>
        set((state) => {
          const nextReview = new Date(Date.now() + 12 * 3600_000).toISOString();
          const now = Date.now();
          const nextGold = state.wallet.goldXP + goldEarned;
          const hitThMilestone = state.townHallLevel === 1 && state.wallet.goldXP < 250 && nextGold >= 250;
          const particles: FlyingLootParticle[] = [
            { id: `loot-g-${now}`, kind: 'GOLD', amount: goldEarned, createdAt: now },
            { id: `loot-e-${now}`, kind: 'ELIXIR', amount: elixirEarned, createdAt: now },
          ];
          return {
            buildings: state.buildings.map((b) =>
              b.id === buildingId
                ? {
                    ...b,
                    pendingCollectAmount: 0,
                    nextReviewAt: nextReview,
                    underAttack: false,
                  }
                : b,
            ),
            wallet: {
              ...state.wallet,
              goldXP: nextGold,
              elixirRecall: state.wallet.elixirRecall + elixirEarned,
            },
            lootParticles: [...state.lootParticles.slice(-6), ...particles],
            townHallUpgradeBanner: hitThMilestone
              ? '250+ XP Reached! Click Town Hall -> Upgrade TH to Lv 2!'
              : state.townHallUpgradeBanner,
          };
        }),

      canUpgradeTownHall: () => {
        const { wallet, townHallLevel } = get();
        const xpNeeded = townHallLevel * 250;
        if (wallet.goldXP < xpNeeded) {
          return {
            eligible: false,
            reason: `Reach ${xpNeeded} XP (${xpNeeded - wallet.goldXP} XP more via Collect bubbles or ATTACK! Voice Raid).`,
          };
        }
        return { eligible: true };
      },

      upgradeBuilding: (buildingId) => {
        const state = get();
        const target = state.buildings.find((b) => b.id === buildingId);
        if (!target) return { ok: false, reason: 'Building not found.' };

        const now = Date.now();

        if (target.type === 'TOWN_HALL') {
          const check = state.canUpgradeTownHall();
          if (!check.eligible) {
            return { ok: false, reason: check.reason };
          }
          const thCostGold = state.townHallLevel * 120;
          const thCostElixir = state.townHallLevel * 60;
          if (state.wallet.goldXP < thCostGold || state.wallet.elixirRecall < thCostElixir) {
            return {
              ok: false,
              reason: `Requires ${thCostGold} XP & ${thCostElixir} Recall to upgrade Town Hall!`,
            };
          }
          const nextTh = Math.min(3, state.townHallLevel + 1);
          set({
            townHallLevel: nextTh,
            buildings: state.buildings.map((b) => {
              if (b.id === target.id) {
                return {
                  ...b,
                  level: nextTh,
                  starsEarned: nextTh >= 3 ? 3 : (Math.max(b.starsEarned, nextTh - 1) as 0 | 1 | 2 | 3),
                  chapterTitle: `Mastery Core · Tier ${nextTh}`,
                  constructingUntil: now + 2000,
                };
              }
              if (b.chapterIndex <= nextTh && b.level === 0) {
                return {
                  ...b,
                  level: 1,
                  name: b.name.replace('Ruins', 'Fort'),
                  chapterTitle: b.chapterTitle.replace(' (Locked)', ''),
                  pendingCollectAmount: 65,
                  nextReviewAt: new Date(now - 10_000).toISOString(),
                  constructingUntil: now + 2000,
                };
              }
              return b;
            }),
            wallet: {
              ...state.wallet,
              goldXP: Math.max(0, state.wallet.goldXP - thCostGold),
              elixirRecall: Math.max(0, state.wallet.elixirRecall - thCostElixir),
              gemsMastery: state.wallet.gemsMastery + 5,
            },
            townHallUpgradeBanner: `Town Hall Upgraded to Lv ${nextTh}! +5 Gems & Chapter ${nextTh} Unlocked!`,
          });
          return { ok: true, triggersTownHallNextChapter: true };
        }

        if (target.level === 0) {
          if (state.townHallLevel < target.chapterIndex) {
            return {
              ok: false,
              reason: `Upgrade Town Hall to Lv ${target.chapterIndex} first (reach ${target.chapterIndex * 250 - 250 + 250} XP)!`,
            };
          }
        }

        const costGold = target.level === 0 ? 80 : target.level === 1 ? 90 : 140;
        const costElixir = target.level === 0 ? 40 : target.level === 1 ? 45 : 75;
        if (state.wallet.goldXP < costGold || state.wallet.elixirRecall < costElixir) {
          return {
            ok: false,
            reason: `Need ${costGold} XP & ${costElixir} Recall! Collect bubbles or win a Voice Raid.`,
          };
        }

        const nextLevel = Math.min(3, target.level + 1);
        set({
          buildings: state.buildings.map((b) =>
            b.id === buildingId
              ? {
                  ...b,
                  level: nextLevel,
                  name: b.name.replace('Ruins', 'Fort'),
                  chapterTitle: b.chapterTitle.replace(' (Locked)', ''),
                  starsEarned: Math.max(b.starsEarned, Math.min(3, nextLevel)) as 0 | 1 | 2 | 3,
                  nextReviewAt: new Date(now + 8 * 3600_000).toISOString(),
                  constructingUntil: now + 2000,
                  underAttack: false,
                }
              : b,
          ),
          wallet: {
            ...state.wallet,
            goldXP: Math.max(0, state.wallet.goldXP - costGold),
            elixirRecall: Math.max(0, state.wallet.elixirRecall - costElixir),
            gemsMastery: state.wallet.gemsMastery + 1,
          },
          lootParticles: [
            ...state.lootParticles.slice(-6),
            { id: `loot-up-${now}`, kind: 'GEMS', amount: 1, createdAt: now },
          ],
        });
        return { ok: true };
      },

      startRaidForBuilding: (buildingId) => {
        const state = get();
        const chosen =
          (buildingId ? state.buildings.find((b) => b.id === buildingId && b.level > 0) : null) ||
          (state.selectedBuildingId
            ? state.buildings.find((b) => b.id === state.selectedBuildingId && b.level > 0 && b.type !== 'TOWN_HALL')
            : null) ||
          state.buildings.find((b) => b.type === 'BOSS_CITADEL' && b.level > 0) ||
          state.buildings.find((b) => b.level > 0 && b.type !== 'TOWN_HALL');

        if (!chosen) return null;
        const book = state.books[chosen.bookId];
        const domain: BookDomain = book ? book.domain : inferBookDomain(chosen.bookTitle);
        const c0 = chosen.concepts[0] || chosen.bookTitle;
        const c1 = chosen.concepts[1] || chosen.chapterTitle;
        const q1 = `Stage 1 (1★ Recall): Explain "${c0}" from ${chosen.bookTitle} in your own words.`;
        const q2 = `Stage 2 (2★ Applied): How does "${c1}" work in practice or affect outcomes?`;
        const q3 = `Stage 3 (3★ Demon Boss Finale): ${chosen.promptQuestion}`;

        const session: RaidSession = {
          id: `raid-${Date.now()}`,
          bookId: chosen.bookId,
          buildingId: chosen.id,
          domain,
          chapterIndex: chosen.chapterIndex,
          mode: chosen.type === 'BOSS_CITADEL' ? 'BOSS_FIGHT' : raidModeForDomain(domain),
          timeLimitSec: 180,
          rubricCriteria: rubricForDomain(domain),
          scoreStars: 0,
          bossName: chosen.name,
          bookTitle: chosen.bookTitle,
          chapterTitle: chosen.chapterTitle,
          promptQuestion: q1,
          questions: [q1, q2, q3],
          currentStage: 0,
          codeSnippet: chosen.codeSnippet,
          backendWorldId: chosen.backendWorldId,
          backendChapterId: chosen.backendChapterId,
        };
        set({
          activeRaid: session,
          activeModal: 'RAID',
          selectedBuildingId: chosen.id,
        });
        return session;
      },

      completeRaid: (raidId, stars, goldEarned, elixirEarned, gemsEarned) =>
        set((state) => {
          const raid = state.activeRaid && state.activeRaid.id === raidId ? state.activeRaid : null;
          const now = Date.now();
          const newParticles: FlyingLootParticle[] = [
            { id: `rg-${now}`, kind: 'GOLD', amount: goldEarned, createdAt: now },
            { id: `re-${now}`, kind: 'ELIXIR', amount: elixirEarned, createdAt: now },
            ...(gemsEarned > 0 ? [{ id: `rj-${now}`, kind: 'GEMS' as const, amount: gemsEarned, createdAt: now }] : []),
          ];

          const targetId = raid?.buildingId;
          const nextBuildings = state.buildings.map((b) => {
            if (targetId && b.id === targetId) {
              const lvl = stars >= 1 ? Math.max(b.level, Math.min(3, stars)) : b.level;
              return {
                ...b,
                level: lvl,
                starsEarned: Math.max(b.starsEarned, stars) as 0 | 1 | 2 | 3,
                pendingCollectAmount: 0,
                nextReviewAt: new Date(now + 12 * 3600_000).toISOString(),
              };
            }
            if (stars >= 1 && raid && b.chapterIndex === raid.chapterIndex + 1 && b.level === 0) {
              return {
                ...b,
                level: 1,
                name: b.name.replace('Ruins', 'Fort'),
                chapterTitle: b.chapterTitle.replace(' (Locked)', ''),
                pendingCollectAmount: 50,
                nextReviewAt: new Date(now - 5000).toISOString(),
              };
            }
            return b;
          });

          return {
            buildings: nextBuildings,
            activeRaid: raid ? { ...raid, scoreStars: stars } : state.activeRaid,
            wallet: {
              goldXP: state.wallet.goldXP + goldEarned,
              elixirRecall: state.wallet.elixirRecall + elixirEarned,
              gemsMastery: state.wallet.gemsMastery + gemsEarned,
              streakDays: stars >= 1 ? state.wallet.streakDays + 1 : 0,
            },
            lootParticles: [...state.lootParticles.slice(-6), ...newParticles],
            townHallUpgradeBanner:
              stars >= 1 && raid?.chapterIndex === state.townHallLevel
                ? `Boss Defeated (${stars}★)! Town Hall & Next Chapter Ready!`
                : state.townHallUpgradeBanner,
          };
        }),

      spawnBookOnGrid: (world) =>
        set((state) => {
          const slug = world.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || `world-${world.id}`;
          const existingBook = Object.values(state.books).find(
            (bk) => bk.backendWorldId === world.id || bk.title.toLowerCase() === world.title.toLowerCase(),
          );
          if (existingBook) {
            const firstBld = state.buildings.find((b) => b.bookId === existingBook.id);
            return {
              selectedBuildingId: firstBld?.id || state.selectedBuildingId,
              activeModal: 'NONE',
            };
          }

          const ch1 = world.chapters[0];
          const domain = inferBookDomain(world.title, world.description, ch1?.world_theme?.domain_mode);
          const landmarkStyle = inferLandmarkStyle(domain, 'CHAPTER_FORT');
          const slot = findOpenGridSlot(state.buildings, 3);
          const bId = `${slug}-ch1-${Date.now()}`;

          const bookMeta: VillageBookMeta = {
            id: slug,
            title: world.title,
            author: world.author,
            domain,
            landmarkStyle,
            accentHex: world.accent_hex || '#EA580C',
            totalChapters: world.total_chapters,
            completedChapters: world.completed_chapters,
            backendWorldId: world.id,
          };

          const newBuilding: VillageBuilding = {
            id: bId,
            bookId: slug,
            chapterIndex: ch1?.chapter_number || 1,
            type: 'CHAPTER_FORT',
            level: 1,
            starsEarned: 0,
            coord: slot,
            pendingCollectAmount: 60,
            nextReviewAt: new Date(Date.now() - 10_000).toISOString(),
            name: `${world.title} · Ch ${ch1?.chapter_number || 1}`,
            bookTitle: world.title,
            chapterTitle: ch1?.title || 'Chapter 1: Foundation Island',
            landmarkStyle,
            accentHex: world.accent_hex || '#EA580C',
            conceptSummary:
              ch1?.knowledge_shards?.[0]?.summary ||
              world.description ||
              `Master ${world.title} chapter-by-chapter!`,
            concepts: (ch1?.knowledge_shards || []).map((s) => s.title).slice(0, 3),
            promptQuestion:
              ch1?.boss?.challenge_question ||
              `Summarize the core concept from Chapter 1 of ${world.title}.`,
            codeSnippet: ch1?.task_gate?.code_snippet,
            backendWorldId: world.id,
            backendChapterId: ch1?.id,
            constructingUntil: Date.now() + 2000,
          };

          return {
            books: { ...state.books, [slug]: bookMeta },
            buildings: [...state.buildings, newBuilding],
            selectedBuildingId: bId,
            activeModal: 'NONE',
          };
        }),

      awardLoot: (gold, elixir, gems) =>
        set((state) => ({
          wallet: {
            ...state.wallet,
            goldXP: state.wallet.goldXP + gold,
            elixirRecall: state.wallet.elixirRecall + elixir,
            gemsMastery: state.wallet.gemsMastery + gems,
          },
        })),

      dismissLootParticle: (id) =>
        set((state) => ({
          lootParticles: state.lootParticles.filter((p) => p.id !== id),
        })),

      clearUpgradeBanner: () => set({ townHallUpgradeBanner: null }),

      resetVillage: () =>
        set({
          townHallLevel: 1,
          wallet: { goldXP: 240, elixirRecall: 120, gemsMastery: 5, streakDays: 2 },
          books: SEED_BOOKS,
          buildings: SEED_BUILDINGS,
          selectedBuildingId: null,
          activeModal: 'NONE',
          activeRaid: null,
          lootParticles: [],
          townHallUpgradeBanner: null,
        }),
    }),
    {
      name: 'adhyay-coc-village-v1',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        townHallLevel: state.townHallLevel,
        wallet: state.wallet,
        books: state.books,
        buildings: state.buildings,
      }),
    },
  ),
);
