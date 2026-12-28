import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { api } from './api';
import { AuthPage } from './components/AuthPage';
import { LandingPage } from './components/LandingPage';
import { LeaderboardModal } from './components/LeaderboardModal';
import { ShopBooksDrawer } from './components/hud/ShopBooksDrawer';
import { VillageHudOverlay } from './components/hud/VillageHudOverlay';
import { VillageMapCanvas } from './components/map/VillageMapCanvas';
import { CodeConsoleModal } from './components/raids/CodeConsoleModal';
import { CollectModal } from './components/raids/CollectModal';
import { InfoModal } from './components/raids/InfoModal';
import { RaidModal } from './components/raids/RaidModal';
import { UpgradeModal } from './components/raids/UpgradeModal';
import { useVillageStore } from './store/useVillageStore';
import type {
  HealthStatus,
  LanguageOption,
  LeaderboardEntry,
  LibraryBook,
  UserProfile,
  WorldDetail,
  WorldSummary,
} from './types';
import { playSfx, stopCurrentAudio } from './utils/audio';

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

type ScreenMode = 'landing' | 'auth' | 'village';

export function App() {
  const savedAuthName = localStorage.getItem('adhyay_auth_user');
  const [screen, setScreen] = useState<ScreenMode>(savedAuthName ? 'village' : 'landing');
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
  const [fallbackChapterId, setFallbackChapterId] = useState<number>(1);
  const [showLeaderboard, setShowLeaderboard] = useState<boolean>(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState<boolean>(false);
  const [booting, setBooting] = useState<boolean>(true);
  const [bootError, setBootError] = useState<string | null>(null);

  const syncBackendUser = useVillageStore((s) => s.syncBackendUser);
  const syncWorldsFromBackend = useVillageStore((s) => s.syncWorldsFromBackend);
  const spawnBookOnGrid = useVillageStore((s) => s.spawnBookOnGrid);
  const openModal = useVillageStore((s) => s.openModal);

  const refreshWorlds = useCallback(async (uname?: string): Promise<WorldSummary[]> => {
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

  const bindBackendDetailsToVillage = useCallback(
    async (worldList: WorldSummary[], uname: string, targetWorldId?: number) => {
      syncWorldsFromBackend(worldList, null);
      const idsToBind = new Set<number>();
      if (targetWorldId) idsToBind.add(targetWorldId);
      for (const w of worldList.slice(0, 3)) {
        idsToBind.add(w.id);
      }
      const details = await Promise.all(
        [...idsToBind].map((id) => api.getWorldDetail(id, uname).catch(() => null)),
      );
      let firstChId = 1;
      for (const d of details) {
        if (!d) continue;
        if (d.chapters[0]?.id && firstChId === 1) {
          firstChId = d.chapters[0].id;
        }
        syncWorldsFromBackend(worldList, d);
        if (targetWorldId && d.id === targetWorldId) {
          spawnBookOnGrid(d);
        }
      }
      setFallbackChapterId(firstChId);
    },
    [spawnBookOnGrid, syncWorldsFromBackend],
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
      const worldList = await refreshWorlds(authName || undefined);
      await refreshLeaderboard();

      if (authName) {
        const sessionUser = await api.upsertUserSession(authName, lang);
        setUser(sessionUser);
        syncBackendUser(sessionUser);
        await bindBackendDetailsToVillage(worldList, sessionUser.username);
      }
    } catch (err: unknown) {
      setBootError(err instanceof Error ? err.message : 'Unable to reach Adhyay backend API.');
    } finally {
      setBooting(false);
    }
  }, [bindBackendDetailsToVillage, refreshLeaderboard, refreshWorlds, syncBackendUser]);

  useEffect(() => {
    void boot();
  }, [boot]);

  const enterVillageAsUser = async (authedUser: UserProfile, targetWorldId?: number) => {
    setBooting(true);
    setBootError(null);
    try {
      localStorage.setItem('adhyay_auth_user', authedUser.username);
      setUser(authedUser);
      syncBackendUser(authedUser);
      setSelectedLanguage(authedUser.preferred_language || selectedLanguage);
      setScreen('village');
      const worldList = await refreshWorlds(authedUser.username);
      await bindBackendDetailsToVillage(worldList, authedUser.username, targetWorldId);
      await refreshLeaderboard();
    } catch (err: unknown) {
      setBootError(err instanceof Error ? err.message : 'Failed to load Adhyay Isometric Village.');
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
      await enterVillageAsUser(guestUser, targetWorldId);
    } catch (err: unknown) {
      setBootError(err instanceof Error ? err.message : 'Failed to enter village demo.');
      setScreen('village');
    } finally {
      setBooting(false);
    }
  };

  const handleLogout = () => {
    stopCurrentAudio();
    localStorage.removeItem('adhyay_auth_user');
    setScreen('landing');
  };

  const ensureSessionUser = async (): Promise<UserProfile> => {
    const activeName = localStorage.getItem('adhyay_auth_user') || user.username || 'Judge_Guest';
    const sessionUser = await api.upsertUserSession(activeName, selectedLanguage);
    localStorage.setItem('adhyay_auth_user', sessionUser.username);
    setUser(sessionUser);
    syncBackendUser(sessionUser);
    return sessionUser;
  };

  const handleCreateWorld = async (params: { bookName: string; author: string; file: File | null }) => {
    const sessionUser = await ensureSessionUser();
    const created = await api.createWorld({
      bookName: params.bookName,
      author: params.author,
      languageCode: selectedLanguage,
      file: params.file,
    });
    const list = await refreshWorlds(sessionUser.username);
    syncWorldsFromBackend(list, created);
    spawnBookOnGrid(created);
    playSfx('build');
    setScreen('village');
  };

  const handleImportFromLibrary = async (book: LibraryBook) => {
    const sessionUser = await ensureSessionUser();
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
    const list = await refreshWorlds(sessionUser.username);
    syncWorldsFromBackend(list, created);
    spawnBookOnGrid(created);
    playSfx('build');
    setScreen('village');
  };

  const handleSelectExistingWorld = async (worldId: number) => {
    const sessionUser = await ensureSessionUser();
    const detail = await api.getWorldDetail(worldId, sessionUser.username);
    syncWorldsFromBackend(worlds, detail);
    spawnBookOnGrid(detail);
    playSfx('build');
    setScreen('village');
  };

  const handleWorldUpdated = (updated: WorldDetail) => {
    syncWorldsFromBackend(worlds, updated);
  };

  const handleLanguageChange = async (newLang: string) => {
    setSelectedLanguage(newLang);
    localStorage.setItem('adhyay_lang', newLang);
    if (localStorage.getItem('adhyay_auth_user')) {
      try {
        const updated = await api.upsertUserSession(user.username, newLang);
        setUser(updated);
      } catch {
        // ignore transient network errors
      }
    }
  };

  const handleUserSync = (updatedUser: UserProfile) => {
    setUser(updatedUser);
    syncBackendUser(updatedUser);
    void refreshLeaderboard();
    void refreshWorlds(updatedUser.username);
  };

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
            void handleInstantDemo().then(() => {
              openModal('SHOP', 'DISCOVERY');
            });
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
          onAuthenticated={(authedUser) => void enterVillageAsUser(authedUser)}
          onGuestDemo={() => handleInstantDemo()}
          onBackToLanding={() => setScreen('landing')}
        />
      )}

      {screen === 'village' && (
        <div className="relative h-screen w-screen overflow-hidden bg-sky-500">
          <VillageMapCanvas />

          <VillageHudOverlay
            username={user.username}
            languages={languages}
            selectedLanguage={selectedLanguage}
            onLanguageChange={handleLanguageChange}
            onOpenLeaderboard={() => {
              setShowLeaderboard(true);
              void refreshLeaderboard();
            }}
            onBackLanding={() => setScreen('landing')}
            onLogout={handleLogout}
          />

          {booting && (
            <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-40 inline-flex items-center gap-2 rounded-full border-2 border-black bg-white/95 px-4 py-1.5 text-xs font-black text-black shadow-[0_4px_0_#000000]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-orange-600" />
              Syncing Adhyay Village &amp; Supabase Worlds...
            </div>
          )}

          {bootError && (
            <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2.5 rounded-2xl border-2 border-black bg-red-50 px-4 py-2 text-xs font-black text-red-900 shadow-[0_4px_0_#000000]">
              <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
              <span>{bootError}</span>
              <button
                type="button"
                onClick={() => void boot()}
                className="inline-flex items-center gap-1 rounded-lg border border-black bg-black px-2 py-1 text-[10px] font-black text-white"
              >
                <RefreshCw className="h-3 w-3" /> Retry
              </button>
            </div>
          )}

          <InfoModal selectedLanguage={selectedLanguage} fallbackChapterId={fallbackChapterId} />

          <CollectModal
            username={user.username}
            selectedLanguage={selectedLanguage}
            fallbackChapterId={fallbackChapterId}
            onUserSync={handleUserSync}
          />

          <UpgradeModal
            username={user.username}
            selectedLanguage={selectedLanguage}
            fallbackChapterId={fallbackChapterId}
            onUserSync={handleUserSync}
            onWorldUpdated={handleWorldUpdated}
          />

          <RaidModal
            username={user.username}
            selectedLanguage={selectedLanguage}
            fallbackChapterId={fallbackChapterId}
            onUserSync={handleUserSync}
          />

          <CodeConsoleModal
            username={user.username}
            selectedLanguage={selectedLanguage}
            fallbackChapterId={fallbackChapterId}
            onUserSync={handleUserSync}
          />
        </div>
      )}

      <ShopBooksDrawer
        worlds={worlds}
        selectedLanguage={selectedLanguage}
        username={user.username}
        onCreateWorld={handleCreateWorld}
        onImportFromLibrary={handleImportFromLibrary}
        onSelectExistingWorld={handleSelectExistingWorld}
      />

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
