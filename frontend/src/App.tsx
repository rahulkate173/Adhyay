import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { api } from './api';
import { AuthPage } from './components/AuthPage';
import { CombatHud } from './components/CombatHud';
import { DashboardPage } from './components/DashboardPage';
import { GranthVerse3DCanvas } from './components/GranthVerse3DCanvas';
import { IslandGuideHud } from './components/IslandGuideHud';
import { LandingPage } from './components/LandingPage';
import { LeaderboardModal } from './components/LeaderboardModal';
import { ShardModal } from './components/ShardModal';
import { TaskGateModal } from './components/TaskGateModal';
import { TopHudBar } from './components/TopHudBar';
import { type LauncherTab, WorldLauncherModal } from './components/WorldLauncherModal';
import type {
  HealthStatus,
  LanguageOption,
  LeaderboardEntry,
  LibraryBook,
  UserProfile,
  WorldDetail,
  WorldSummary,
} from './types';
import { playBase64Audio, stopCurrentAudio } from './utils/audio';

const FALLBACK_LANGUAGES: LanguageOption[] = [
  { code: 'en-IN', name: 'English (India)', native_name: 'English', speaker: 'aparna_en_edtech' },
  { code: 'hi-IN', name: 'Hindi', native_name: 'हिन्दी', speaker: 'ritu_hi_edtech' },
  { code: 'mr-IN', name: 'Marathi', native_name: 'मराठी', speaker: 'ishita_mr_conversational' },
  { code: 'ta-IN', name: 'Tamil', native_name: 'தமிழ்', speaker: 'gokul_ta_narration' },
  { code: 'te-IN', name: 'Telugu', native_name: 'తెలుగు', speaker: 'kavitha_te_conversation' },
  { code: 'kn-IN', name: 'Kannada', native_name: 'ಕನ್ನಡ', speaker: 'chaitra_kn_conversation' },
  { code: 'ml-IN', name: 'Malayalam', native_name: 'മലയാളം', speaker: 'ritu' },
  { code: 'bn-IN', name: 'Bengali', native_name: 'বাংলা', speaker: 'roopa_bn_conversational' },
  { code: 'gu-IN', name: 'Gujarati', native_name: 'ગુજરાતી', speaker: 'ritu' },
  { code: 'pa-IN', name: 'Punjabi', native_name: 'ਪੰਜਾਬੀ', speaker: 'anand_pa_conversation' },
  { code: 'od-IN', name: 'Odia', native_name: 'ଓଡ଼ିଆ', speaker: 'ritu' },
];

type ScreenMode = 'landing' | 'auth' | 'dashboard' | 'play';

export function App() {
  const savedAuthName = localStorage.getItem('adhyay_auth_user');
  const [screen, setScreen] = useState<ScreenMode>(savedAuthName ? 'dashboard' : 'landing');
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');

  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [languages, setLanguages] = useState<LanguageOption[]>(FALLBACK_LANGUAGES);
  const [selectedLanguage, setSelectedLanguage] = useState<string>(
    localStorage.getItem('adhyay_lang') || 'en-IN',
  );
  const [user, setUser] = useState<UserProfile>({
    id: 0,
    username: savedAuthName || 'Traveler_01',
    total_xp: 0,
    current_streak: 0,
    best_streak: 0,
    chapters_conquered: 0,
    books_completed: 0,
    preferred_language: localStorage.getItem('adhyay_lang') || 'en-IN',
  });

  const [worlds, setWorlds] = useState<WorldSummary[]>([]);
  const [activeWorld, setActiveWorld] = useState<WorldDetail | null>(null);
  const [activeChapterIdx, setActiveChapterIdx] = useState<number>(0);

  const [showLauncher, setShowLauncher] = useState<boolean>(false);
  const [launcherTab, setLauncherTab] = useState<LauncherTab>('ready');
  const [showLeaderboard, setShowLeaderboard] = useState<boolean>(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState<boolean>(false);

  const [openShard, setOpenShard] = useState<{ chapterId: number; shardIdx: number } | null>(null);
  const [openTaskGateChapterId, setOpenTaskGateChapterId] = useState<number | null>(null);
  const [nearBoss, setNearBoss] = useState<boolean>(false);
  const [bossExplosionNonce, setBossExplosionNonce] = useState<number>(0);

  const [narratingShard, setNarratingShard] = useState(false);
  const [generatingNext, setGeneratingNext] = useState(false);
  const [shardAudioPlaying, setShardAudioPlaying] = useState(false);
  const [shardSubtitle, setShardSubtitle] = useState<string | null>(null);
  const [shardCacheHit, setShardCacheHit] = useState(false);

  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [translating, setTranslating] = useState(false);
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);

  const refreshWorlds = useCallback(async (uname?: string) => {
    const list = await api.listWorlds(uname);
    setWorlds(list);
    return list;
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    setLoadingLeaderboard(true);
    try {
      setLeaderboard(await api.getLeaderboard());
    } finally {
      setLoadingLeaderboard(false);
    }
  }, []);

  const translateWorld = useCallback(async (world: WorldDetail, lang: string) => {
    if (lang === 'en-IN') {
      setTranslations({});
      return;
    }
    const texts = new Set<string>([world.title, world.description]);
    for (const ch of world.chapters) {
      texts.add(ch.title);
      for (const s of ch.knowledge_shards) {
        texts.add(s.title);
        texts.add(s.summary);
      }
      texts.add(ch.task_gate.scenario);
      texts.add(ch.task_gate.explanation);
      for (const o of ch.task_gate.options) texts.add(o);
      texts.add(ch.boss.name);
      texts.add(ch.boss.title);
      texts.add(ch.boss.challenge_question);
    }
    setTranslating(true);
    try {
      const list = Array.from(texts);
      const merged: Record<string, string> = {};
      for (let i = 0; i < list.length; i += 35) {
        const res = await api.translateBatch(list.slice(i, i + 35), lang);
        Object.assign(merged, res.translations);
      }
      setTranslations(merged);
    } catch {
      setTranslations({});
    } finally {
      setTranslating(false);
    }
  }, []);

  const loadWorld = useCallback(
    async (worldId: number, uname: string, lang: string) => {
      const detail = await api.getWorldDetail(worldId, uname);
      setActiveWorld(detail);
      const firstIncomplete = detail.chapters.findIndex((c) => c.status === 'current');
      setActiveChapterIdx(firstIncomplete >= 0 ? firstIncomplete : 0);
      setOpenShard(null);
      setOpenTaskGateChapterId(null);
      void translateWorld(detail, lang);
    },
    [translateWorld],
  );

  const boot = useCallback(async () => {
    setBooting(true);
    setBootError(null);
    try {
      const [h, langs] = await Promise.all([api.getHealth(), api.getLanguages()]);
      setHealth(h);
      setLanguages(langs);

      const authName = localStorage.getItem('adhyay_auth_user');
      const lang = localStorage.getItem('adhyay_lang') || 'en-IN';
      await refreshWorlds(authName || undefined);
      await refreshLeaderboard();

      if (authName) {
        const sessionUser = await api.upsertUserSession(authName, lang);
        setUser(sessionUser);
      }
    } catch (err: unknown) {
      setBootError(
        err instanceof Error ? err.message : 'Unable to reach Adhyay backend API.',
      );
    } finally {
      setBooting(false);
    }
  }, [loadWorld, refreshLeaderboard, refreshWorlds]);

  useEffect(() => {
    void boot();
  }, [boot]);

  const enterWorldAsUser = async (authedUser: UserProfile, targetWorldId?: number) => {
    setBooting(true);
    setBootError(null);
    try {
      localStorage.setItem('adhyay_auth_user', authedUser.username);
      setUser(authedUser);
      setSelectedLanguage(authedUser.preferred_language || selectedLanguage);
      await refreshWorlds(authedUser.username);
      if (targetWorldId) {
        setScreen('play');
        await loadWorld(targetWorldId, authedUser.username, authedUser.preferred_language || selectedLanguage);
      } else {
        setScreen('dashboard');
      }
    } catch (err: unknown) {
      setBootError(err instanceof Error ? err.message : 'Failed to load user 3D worlds.');
    } finally {
      setBooting(false);
    }
  };

  const handleInstantDemo = async (targetWorldId?: number) => {
    setBooting(true);
    setBootError(null);
    try {
      const guestName = localStorage.getItem('adhyay_auth_user') || 'Judge_Guest';
      const guestUser = await api.upsertUserSession(guestName, selectedLanguage);
      await enterWorldAsUser(guestUser, targetWorldId);
    } catch (err: unknown) {
      setBootError(err instanceof Error ? err.message : 'Failed to start 3D demo.');
      setScreen('play');
    } finally {
      setBooting(false);
    }
  };

  const handleLogout = () => {
    stopCurrentAudio();
    localStorage.removeItem('adhyay_auth_user');
    setActiveWorld(null);
    setScreen('landing');
  };

  const narrateShard = useCallback(
    async (chapterId: number, narrationText: string) => {
      setNarratingShard(true);
      setShardSubtitle(null);
      setShardCacheHit(false);
      try {
        const res = await api.narrate(chapterId, narrationText, selectedLanguage, true);
        setShardSubtitle(res.spoken_text);
        setShardCacheHit(res.cache_hit);
        setShardAudioPlaying(true);
        playBase64Audio(res.audio_base64, res.mime_type, () => setShardAudioPlaying(false));
      } catch {
        setShardSubtitle(narrationText);
      } finally {
        setNarratingShard(false);
      }
    },
    [selectedLanguage],
  );

  const handleCollectShard = useCallback(
    (chapterId: number, shardIdx: number) => {
      setOpenShard({ chapterId, shardIdx });
      setActiveWorld((prev) => {
        if (!prev) return prev;
        const target = prev.chapters.find((c) => c.id === chapterId);
        if (!target) return prev;
        const already = target.shards_collected.includes(shardIdx);
        const nextShards = already ? target.shards_collected : [...target.shards_collected, shardIdx];

        if (!already) {
          void api.saveChapterProgress(chapterId, user.username, nextShards, target.task_completed).catch(() => {});
          const shard = target.knowledge_shards[shardIdx];
          if (shard) void narrateShard(chapterId, shard.narration_script);
        }

        return {
          ...prev,
          chapters: prev.chapters.map((c) =>
            c.id === chapterId ? { ...c, shards_collected: nextShards } : c,
          ),
        };
      });
    },
    [narrateShard, user.username],
  );

  const handleTaskGateSolved = () => {
    if (!openTaskGateChapterId || !activeWorld) return;
    const ch = activeWorld.chapters.find((c) => c.id === openTaskGateChapterId);
    if (!ch) return;

    void api.saveChapterProgress(ch.id, user.username, ch.shards_collected, true).catch(() => {});

    setActiveWorld({
      ...activeWorld,
      chapters: activeWorld.chapters.map((c) => (c.id === ch.id ? { ...c, task_completed: true } : c)),
    });
    setOpenTaskGateChapterId(null);
  };

  const handleBossUpdated = async (updatedUser: UserProfile, defeated: boolean) => {
    setUser(updatedUser);
    if (defeated) {
      setBossExplosionNonce((n) => n + 1);
    }
    if (activeWorld) {
      const refreshed = await api.getWorldDetail(activeWorld.id, updatedUser.username);
      setActiveWorld(refreshed);
    }
    await Promise.all([refreshWorlds(updatedUser.username), refreshLeaderboard()]);
  };

  const handleCreateWorld = async (params: { bookName: string; author: string; file: File | null }) => {
    const activeName = localStorage.getItem('adhyay_auth_user') || 'Judge_Guest';
    const sessionUser = await api.upsertUserSession(activeName, selectedLanguage);
    localStorage.setItem('adhyay_auth_user', sessionUser.username);
    setUser(sessionUser);

    const created = await api.createWorld({
      bookName: params.bookName,
      author: params.author,
      languageCode: selectedLanguage,
      file: params.file,
    });
    await refreshWorlds(sessionUser.username);
    setActiveWorld(created);
    setActiveChapterIdx(0);
    setShowLauncher(false);
    setScreen('play');
  };

  const handleImportFromLibrary = async (book: LibraryBook) => {
    const activeName = localStorage.getItem('adhyay_auth_user') || 'Judge_Guest';
    const sessionUser = await api.upsertUserSession(activeName, selectedLanguage);
    localStorage.setItem('adhyay_auth_user', sessionUser.username);
    setUser(sessionUser);

    const created = await api.createWorldFromLibrary({
      title: book.title,
      author: book.author,
      source: book.source,
      text_url: book.text_url,
      pdf_url: book.pdf_url,
      attribution: book.attribution,
      license: book.license,
      description: book.description,
      subjects: book.subjects,
      language_code: selectedLanguage,
      username: sessionUser.username,
    });
    await refreshWorlds(sessionUser.username);
    setActiveWorld(created);
    setActiveChapterIdx(0);
    setShowLauncher(false);
    setScreen('play');
  };

  const handleLanguageChange = async (newLang: string) => {
    setSelectedLanguage(newLang);
    localStorage.setItem('adhyay_lang', newLang);
    if (localStorage.getItem('adhyay_auth_user')) {
      try {
        const updated = await api.upsertUserSession(user.username, newLang);
        setUser(updated);
      } catch {
        // ignore transient
      }
    }
    if (activeWorld) {
      void translateWorld(activeWorld, newLang);
    }
  };

  const activeChapter = activeWorld?.chapters[activeChapterIdx] || null;
  const modalShardChapter = openShard
    ? activeWorld?.chapters.find((c) => c.id === openShard.chapterId) || null
    : null;
  const modalShard =
    modalShardChapter && openShard ? modalShardChapter.knowledge_shards[openShard.shardIdx] || null : null;
  const modalTaskChapter = openTaskGateChapterId
    ? activeWorld?.chapters.find((c) => c.id === openTaskGateChapterId) || null
    : null;

  return (
    <>
      {screen === 'landing' && (
        <LandingPage
          worlds={worlds}
          languages={languages}
          selectedLanguage={selectedLanguage}
          onLanguageChange={handleLanguageChange}
          health={health}
          onOpenAuth={(tab = 'login') => {
            setAuthTab(tab);
            setScreen('auth');
          }}
          onInstantDemo={(worldId) => void handleInstantDemo(worldId)}
          onOpenFreeLibrary={() => {
            setLauncherTab('free-library');
            setShowLauncher(true);
          }}
          onOpenLeaderboard={() => {
            setShowLeaderboard(true);
            void refreshLeaderboard();
          }}
        />
      )}

      {screen === 'auth' && (
        <AuthPage
          initialTab={authTab}
          languages={languages}
          selectedLanguage={selectedLanguage}
          onLanguageChange={handleLanguageChange}
          onAuthenticated={(authedUser) => void enterWorldAsUser(authedUser)}
          onGuestDemo={() => handleInstantDemo()}
          onBackToLanding={() => setScreen('landing')}
        />
      )}

      {screen === 'dashboard' && (
        <DashboardPage
          user={user}
          worlds={worlds}
          languages={languages}
          selectedLanguage={selectedLanguage}
          onLanguageChange={handleLanguageChange}
          onResumeWorld={(worldId) => void enterWorldAsUser(user, worldId)}
          onCreateWorld={handleCreateWorld}
          onImportFromLibrary={handleImportFromLibrary}
          onOpenLeaderboard={() => {
            setShowLeaderboard(true);
            void refreshLeaderboard();
          }}
          onBackLanding={() => setScreen('landing')}
          onLogout={handleLogout}
        />
      )}

      {screen === 'play' && (
        <div className="relative h-screen w-screen overflow-hidden bg-zinc-50 text-black">
          <TopHudBar
            world={activeWorld}
            activeChapterIndex={activeChapterIdx}
            onSelectChapterIndex={(idx) => setActiveChapterIdx(idx)}
            onOpenWorldLauncher={() => {
              setLauncherTab('ready');
              setShowLauncher(true);
            }}
            onOpenDashboard={() => {
              void refreshWorlds(user.username);
              setScreen('dashboard');
            }}
            onOpenLeaderboard={() => {
              setShowLeaderboard(true);
              void refreshLeaderboard();
            }}
            onBackHome={() => setScreen('landing')}
            onLogout={handleLogout}
            languages={languages}
            selectedLanguage={selectedLanguage}
            onLanguageChange={handleLanguageChange}
            user={user}
            health={health}
            translating={translating}
            translations={translations}
          />

          {activeWorld && (
            <GranthVerse3DCanvas
              chapters={activeWorld.chapters}
              activeChapterIndex={activeChapterIdx}
              onActiveChapterChange={(idx) => setActiveChapterIdx(idx)}
              onCollectShard={handleCollectShard}
              onApproachTaskGate={(chId) => setOpenTaskGateChapterId(chId)}
              onApproachBoss={(_chId, near) => setNearBoss(near)}
              bossExplosionNonce={bossExplosionNonce}
              translations={translations}
            />
          )}

          {!activeWorld && (
            <div className="flex h-full w-full items-center justify-center p-6">
              <div className="max-w-md w-full rounded-3xl border-2 border-black bg-white p-6 text-center shadow-[6px_6px_0px_0px_#000000] space-y-4">
                {booting ? (
                  <>
                    <Loader2 className="h-8 w-8 animate-spin text-orange-600 mx-auto" />
                    <h2 className="text-lg font-black">Loading Adhyay 3D World...</h2>
                    <p className="text-xs text-zinc-600">Connecting to FastAPI &amp; building floating Chapter Islands.</p>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-8 w-8 text-red-600 mx-auto" />
                    <h2 className="text-lg font-black">Could Not Load 3D World</h2>
                    <p className="text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-xl p-3">
                      {bootError || 'Backend returned an unexpected error.'}
                    </p>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => void boot()}
                        className="inline-flex items-center gap-1.5 rounded-xl border-2 border-black bg-black px-4 py-2 text-xs font-extrabold text-white hover:bg-orange-600"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Retry
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowLauncher(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border-2 border-black bg-white px-4 py-2 text-xs font-extrabold text-black hover:bg-zinc-100"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-orange-600" /> Open Launcher
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {activeChapter && (
            <IslandGuideHud
              chapter={activeChapter}
              totalChapters={activeWorld?.total_chapters}
              translations={translations}
              onOpenLauncher={() => {
                setLauncherTab('free-library');
                setShowLauncher(true);
              }}
              onOpenShard={(shardIdx) => handleCollectShard(activeChapter.id, shardIdx)}
              onOpenTaskGate={() => setOpenTaskGateChapterId(activeChapter.id)}
            />
          )}

          {activeChapter && (
            <CombatHud
              chapter={activeChapter}
              hasNextChapter={Boolean(
                activeWorld &&
                  (activeChapterIdx + 1 < activeWorld.chapters.length ||
                    activeChapter.chapter_number < activeWorld.total_chapters),
              )}
              nextChapterGenerated={Boolean(activeWorld && activeChapterIdx + 1 < activeWorld.chapters.length)}
              generatingNext={generatingNext}
              nearBoss={nearBoss}
              username={user.username}
              selectedLanguage={selectedLanguage}
              translations={translations}
              onOpenShard={(shardIdx) => handleCollectShard(activeChapter.id, shardIdx)}
              onOpenTaskGate={() => setOpenTaskGateChapterId(activeChapter.id)}
              onBossUpdated={handleBossUpdated}
              onGoNextIsland={() => {
                if (!activeWorld) return;
                if (activeChapterIdx + 1 < activeWorld.chapters.length) {
                  setActiveChapterIdx(activeChapterIdx + 1);
                  return;
                }
                const targetChap = activeChapter.chapter_number + 1;
                if (targetChap <= activeWorld.total_chapters && !generatingNext) {
                  setGeneratingNext(true);
                  void api
                    .generateNextChapter(activeWorld.id, targetChap, user.username, selectedLanguage)
                    .then((updatedWorld) => {
                      setActiveWorld(updatedWorld);
                      const newIdx = updatedWorld.chapters.findIndex((c) => c.chapter_number === targetChap);
                      if (newIdx >= 0) setActiveChapterIdx(newIdx);
                      if (selectedLanguage !== 'en-IN') {
                        void translateWorld(updatedWorld, selectedLanguage);
                      }
                    })
                    .catch((err) => {
                      setBootError(err instanceof Error ? err.message : 'Failed to build next chapter');
                    })
                    .finally(() => setGeneratingNext(false));
                }
              }}
            />
          )}

          {modalShard && modalShardChapter && openShard && (
            <ShardModal
              shard={modalShard}
              shardNumber={openShard.shardIdx + 1}
              selectedLanguage={selectedLanguage}
              narrating={narratingShard}
              audioPlaying={shardAudioPlaying}
              spokenSubtitle={shardSubtitle}
              cacheHit={shardCacheHit}
              translations={translations}
              onReplayNarration={() => {
                if (shardAudioPlaying) {
                  stopCurrentAudio();
                  setShardAudioPlaying(false);
                } else {
                  void narrateShard(modalShardChapter.id, modalShard.narration_script);
                }
              }}
              onClose={() => {
                stopCurrentAudio();
                setShardAudioPlaying(false);
                setOpenShard(null);
              }}
            />
          )}

          {modalTaskChapter && (
            <TaskGateModal
              chapterTitle={modalTaskChapter.title}
              domainMode={modalTaskChapter.world_theme.domain_mode}
              taskGate={modalTaskChapter.task_gate}
              translations={translations}
              onSolved={handleTaskGateSolved}
              onClose={() => setOpenTaskGateChapterId(null)}
            />
          )}

        </div>
      )}

      {showLauncher && (
        <WorldLauncherModal
          worlds={worlds}
          activeWorldId={activeWorld?.id || null}
          selectedLanguage={selectedLanguage}
          username={user.username}
          initialTab={launcherTab}
          onSelectWorld={(id) => {
            setShowLauncher(false);
            void handleInstantDemo(id);
          }}
          onCreateWorld={handleCreateWorld}
          onImportFromLibrary={handleImportFromLibrary}
          onClose={() => setShowLauncher(false)}
        />
      )}

      {showLeaderboard && (
        <LeaderboardModal
          entries={leaderboard}
          currentUsername={user.username}
          loading={loadingLeaderboard}
          onRefresh={() => void refreshLeaderboard()}
          onClose={() => setShowLeaderboard(false)}
        />
      )}
    </>
  );
}

export default App;
