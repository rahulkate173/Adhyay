import React from 'react';
import { Flame, Globe2, Home, LayoutGrid, Lock, LogOut, Sparkles, Trophy, UserCheck, Zap } from 'lucide-react';
import type { HealthStatus, LanguageOption, UserProfile, WorldDetail } from '../types';

interface TopHudBarProps {
  world: WorldDetail | null;
  activeChapterIndex: number;
  onSelectChapterIndex: (idx: number) => void;
  onOpenWorldLauncher: () => void;
  onOpenDashboard: () => void;
  onOpenLeaderboard: () => void;
  onBackHome: () => void;
  onLogout: () => void;
  languages: LanguageOption[];
  selectedLanguage: string;
  onLanguageChange: (code: string) => void;
  user: UserProfile;
  health: HealthStatus | null;
  translating: boolean;
  translations: Record<string, string>;
}

export const TopHudBar: React.FC<TopHudBarProps> = ({
  world,
  activeChapterIndex,
  onSelectChapterIndex,
  onOpenWorldLauncher,
  onOpenDashboard,
  onOpenLeaderboard,
  onBackHome,
  onLogout,
  languages,
  selectedLanguage,
  onLanguageChange,
  user,
  health,
  translating,
  translations,
}) => {
  const t = (text: string) => translations[text] || text;

  return (
    <header className="pointer-events-none absolute top-0 left-0 right-0 z-30 p-3 sm:p-4">
      <div className="pointer-events-auto mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 rounded-2xl border-2 border-black bg-white/90 px-3.5 py-2.5 shadow-[4px_4px_0px_0px_#000000] backdrop-blur-md">
        {/* Brand + World Switcher */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenDashboard}
            className="flex items-center gap-1.5 rounded-xl border-2 border-black bg-orange-600 px-3 py-1.5 text-white shadow-[2px_2px_0px_0px_#000000] hover:bg-orange-700 transition"
            title="Return to Learner Dashboard & Search Books"
          >
            <LayoutGrid className="h-4 w-4" />
            <span className="text-xs font-black tracking-tight">Dashboard</span>
          </button>

          {world && (
            <button
              type="button"
              onClick={onOpenWorldLauncher}
              className="hidden sm:flex flex-col text-left rounded-xl border border-zinc-300 bg-zinc-50 px-2.5 py-1 hover:border-black transition"
              title="Switch or generate another 3D Book World"
            >
              <span className="text-xs font-black text-black truncate max-w-[170px]">{t(world.title)}</span>
              <span className="text-[10px] font-bold text-zinc-500">
                {world.completed_chapters}/{world.total_chapters} Islands · Change Book
              </span>
            </button>
          )}
        </div>

        {/* Chapter Island Pills (shows generated + upcoming Index outline chapters) */}
        {world && (
          <div className="flex items-center gap-1 rounded-xl border border-zinc-300 bg-zinc-50 p-1">
            {(world.chapter_outline && world.chapter_outline.length > 0
              ? world.chapter_outline
              : world.chapters.map((c) => ({ chapter_number: c.chapter_number, title: c.title, focus_summary: '' }))
            ).map((outlineItem) => {
              const generatedIdx = world.chapters.findIndex(
                (c) => c.chapter_number === outlineItem.chapter_number,
              );
              const ch = generatedIdx >= 0 ? world.chapters[generatedIdx] : null;
              const locked = !ch || ch.status === 'locked';
              const active = generatedIdx >= 0 && generatedIdx === activeChapterIndex;
              const done = Boolean(ch && ch.status === 'completed');
              return (
                <button
                  key={outlineItem.chapter_number}
                  type="button"
                  disabled={locked}
                  onClick={() => {
                    if (generatedIdx >= 0) onSelectChapterIndex(generatedIdx);
                  }}
                  title={
                    locked
                      ? `Ch ${outlineItem.chapter_number}: ${outlineItem.title} (Defeat previous Boss to generate)`
                      : t(ch!.title)
                  }
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-extrabold transition ${
                    active
                      ? 'bg-black text-white'
                      : done
                      ? 'bg-green-100 text-green-900 hover:bg-green-200'
                      : locked
                      ? 'text-zinc-400 cursor-not-allowed'
                      : 'text-zinc-700 hover:bg-white'
                  }`}
                >
                  {locked ? <Lock className="h-3 w-3" /> : null}
                  Ch {outlineItem.chapter_number}
                </button>
              );
            })}
            {translating && <Sparkles className="h-3.5 w-3.5 text-orange-600 animate-pulse mx-1" />}
          </div>
        )}

        {/* Right Controls: Language, XP/Streak, Leaderboard, Player */}
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1 rounded-xl border-2 border-black bg-white px-2 py-1 text-xs font-bold">
            <Globe2 className="h-3.5 w-3.5 text-orange-600" />
            <select
              aria-label="Select Indian Language"
              value={selectedLanguage}
              onChange={(e) => onLanguageChange(e.target.value)}
              className="bg-transparent font-bold text-black focus:outline-none cursor-pointer"
            >
              {languages.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.native_name} ({lang.code})
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center gap-2 rounded-xl border border-zinc-300 bg-zinc-50 px-2.5 py-1">
            <span className="flex items-center gap-1 text-xs font-extrabold text-orange-600">
              <Zap className="h-3.5 w-3.5 fill-orange-500" />
              {user.total_xp}
            </span>
            <span className="h-3 w-[1px] bg-zinc-300" />
            <span className="flex items-center gap-1 text-xs font-extrabold text-amber-600">
              <Flame className="h-3.5 w-3.5 fill-amber-500" />
              {user.current_streak}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="inline-flex items-center gap-1 rounded-xl border-2 border-black bg-white px-2.5 py-1 text-xs font-extrabold hover:bg-zinc-100 transition"
          >
            <Trophy className="h-3.5 w-3.5 text-orange-600" />
            Ranks
          </button>

          <button
            type="button"
            onClick={onBackHome}
            title="Landing Page"
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-300 bg-white px-2.5 py-1 text-xs font-bold hover:border-black"
          >
            <Home className="h-3.5 w-3.5" />
          </button>

          <span className="hidden md:inline-flex items-center gap-1 rounded-xl border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-bold">
            <UserCheck className="h-3.5 w-3.5 text-zinc-600" />
            {user.username}
          </span>

          <button
            type="button"
            onClick={onLogout}
            title="Sign Out"
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-300 bg-white px-2.5 py-1 text-xs font-bold text-zinc-700 hover:border-black hover:text-red-600"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>

          {health && (
            <span
              className={`hidden xl:inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                health.sarvam_configured
                  ? 'border-green-300 bg-green-50 text-green-800'
                  : 'border-amber-300 bg-amber-50 text-amber-900'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${health.sarvam_configured ? 'bg-green-500' : 'bg-amber-500'}`}
              />
              {health.sarvam_configured ? 'Sarvam Live' : 'Key Missing'}
            </span>
          )}
        </div>
      </div>
    </header>
  );
};
