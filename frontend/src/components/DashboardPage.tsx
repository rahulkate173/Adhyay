import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Box,
  CheckCircle2,
  FileUp,
  Flame,
  Globe2,
  Loader2,
  LogOut,
  Play,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import type { LanguageOption, LibraryBook, UserProfile, WorldSummary } from '../types';
import { FreeLibraryTab } from './FreeLibraryTab';

interface DashboardPageProps {
  user: UserProfile;
  worlds: WorldSummary[];
  languages: LanguageOption[];
  selectedLanguage: string;
  onLanguageChange: (code: string) => void;
  onResumeWorld: (worldId: number) => void;
  onCreateWorld: (params: { bookName: string; author: string; file: File | null }) => Promise<void>;
  onImportFromLibrary: (book: LibraryBook) => Promise<void>;
  onOpenLeaderboard: () => void;
  onBackLanding: () => void;
  onLogout: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  user,
  worlds,
  languages,
  selectedLanguage,
  onLanguageChange,
  onResumeWorld,
  onCreateWorld,
  onImportFromLibrary,
  onOpenLeaderboard,
  onBackLanding,
  onLogout,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [bookName, setBookName] = useState('');
  const [author, setAuthor] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const startedWorlds = worlds.filter((w) => w.completed_chapters > 0);
  const sortedWorlds = [...worlds].sort((a, b) => b.completed_chapters - a.completed_chapters || a.id - b.id);

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookName.trim() && !file) {
      setCreateError('Enter any book title OR upload a PDF file.');
      return;
    }
    setCreateError(null);
    setCreating(true);
    try {
      await onCreateWorld({ bookName, author, file });
      setBookName('');
      setAuthor('');
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create 3D book world.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-black">
      {/* Top Navbar */}
      <nav className="sticky top-0 z-30 border-b-2 border-black bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3">
          <button
            type="button"
            onClick={onBackLanding}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-black bg-orange-600 text-white shadow-[2px_2px_0px_0px_#000000]">
              <Box className="h-4 w-4" />
            </div>
            <div>
              <span className="text-base font-black tracking-tight block leading-none">Adhyay</span>
              <span className="text-[10px] font-bold text-zinc-500">Learner Dashboard</span>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl border-2 border-black bg-zinc-50 px-3 py-1.5 text-xs font-extrabold">
              <span className="text-black">{user.username}</span>
              <span className="inline-flex items-center gap-1 text-orange-600">
                <Zap className="h-3.5 w-3.5 fill-orange-500" />
                {user.total_xp} XP
              </span>
              <span className="inline-flex items-center gap-1 text-amber-600">
                <Flame className="h-3.5 w-3.5 fill-amber-500" />
                {user.current_streak}
              </span>
            </div>

            <label className="flex items-center gap-1 rounded-xl border-2 border-black bg-white px-2.5 py-1.5 text-xs font-bold">
              <Globe2 className="h-3.5 w-3.5 text-orange-600" />
              <select
                aria-label="Dashboard Language Selector"
                value={selectedLanguage}
                onChange={(e) => onLanguageChange(e.target.value)}
                className="bg-transparent font-bold text-black focus:outline-none"
              >
                {languages.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.native_name} ({lang.code})
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="inline-flex items-center gap-1 rounded-xl border-2 border-black bg-white px-3 py-1.5 text-xs font-extrabold hover:bg-zinc-100"
            >
              <Trophy className="h-3.5 w-3.5 text-amber-500" />
              Leaderboard
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 rounded-xl border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-bold text-zinc-600 hover:border-red-500 hover:text-red-600"
              title="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-8">
        {/* Welcome Banner */}
        <section className="grid gap-6 lg:grid-cols-3">
          {/* Continue Previous Books / My Shelf */}
          <div className="lg:col-span-2 rounded-3xl border-2 border-black bg-white p-6 shadow-[6px_6px_0px_0px_#000000] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-orange-600">
                  <BookOpen className="h-3.5 w-3.5" />
                  {startedWorlds.length > 0 ? 'Continue Previous Books' : 'Your Book Worlds'}
                </span>
                <h1 className="text-xl sm:text-2xl font-black text-black">
                  Welcome back, {user.username} — Continue Chapter-Wise Learning
                </h1>
              </div>
              <span className="rounded-full border border-zinc-300 bg-zinc-50 px-3 py-1 text-xs font-extrabold text-zinc-700">
                {user.chapters_conquered} Chapters Cleared
              </span>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              {sortedWorlds.map((w) => {
                const pct = w.total_chapters > 0 ? Math.round((w.completed_chapters / w.total_chapters) * 100) : 0;
                const nextChap = Math.min(w.total_chapters, w.completed_chapters + 1);
                const started = w.completed_chapters > 0;
                return (
                  <div
                    key={w.id}
                    className="flex flex-col justify-between rounded-2xl border-2 border-black bg-zinc-50 p-4 hover:bg-white transition shadow-[3px_3px_0px_0px_#000000]"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="h-3 w-3 rounded-full border border-black"
                          style={{ backgroundColor: w.accent_hex }}
                        />
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            w.completed_chapters >= w.total_chapters && w.total_chapters > 0
                              ? 'bg-green-100 text-green-900'
                              : started
                              ? 'bg-orange-100 text-orange-900'
                              : 'bg-zinc-200 text-zinc-700'
                          }`}
                        >
                          {w.completed_chapters >= w.total_chapters && w.total_chapters > 0
                            ? 'Completed'
                            : started
                            ? `In Progress · Ch ${nextChap}`
                            : 'Ready · Chapter 1'}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-sm font-black text-black leading-snug">{w.title}</h3>
                        <p className="text-[11px] font-semibold text-zinc-500">{w.author}</p>
                      </div>

                      <p className="text-xs text-zinc-700 line-clamp-2">{w.description}</p>

                      {/* Progress bar */}
                      <div className="space-y-1 pt-1">
                        <div className="flex justify-between text-[10px] font-extrabold text-zinc-600">
                          <span>
                            {w.completed_chapters} / {w.total_chapters} Chapters
                          </span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-2 w-full rounded-full border border-black bg-white overflow-hidden">
                          <div
                            className="h-full bg-orange-600 transition-all"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onResumeWorld(w.id)}
                      className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-black bg-black py-2 text-xs font-extrabold text-white hover:bg-orange-600 transition"
                    >
                      {started ? (
                        <>
                          <Play className="h-3.5 w-3.5 fill-white" />
                          Continue Chapter {nextChap}
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Enter 3D World
                        </>
                      )}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Custom Book OR PDF Upload */}
          <div className="rounded-3xl border-2 border-black bg-white p-6 shadow-[6px_6px_0px_0px_#000000] flex flex-col justify-between space-y-4">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-orange-600">
                <Sparkles className="h-3.5 w-3.5" /> Index-First 3D Builder
              </span>
              <h2 className="text-lg font-black text-black">Start Any Book or PDF</h2>
              <p className="text-xs font-medium text-zinc-600">
                Extracts the book index + builds Chapter 1 first. Next chapters generate as you defeat each Boss!
              </p>
            </div>

            <form onSubmit={handleQuickCreate} className="space-y-3">
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-zinc-600 mb-1">
                  Book Title
                </label>
                <input
                  type="text"
                  value={bookName}
                  onChange={(e) => setBookName(e.target.value)}
                  placeholder="e.g., Designing Data-Intensive Applications"
                  className="w-full rounded-xl border-2 border-black bg-white px-3 py-2 text-xs font-bold focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-zinc-600 mb-1">
                  Author (Optional)
                </label>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="e.g., Martin Kleppmann"
                  className="w-full rounded-xl border-2 border-black bg-white px-3 py-2 text-xs font-bold focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-zinc-600 mb-1">
                  Or Upload Study PDF (Sarvam Doc AI)
                </label>
                <div className="flex items-center gap-2 rounded-xl border-2 border-dashed border-zinc-400 bg-zinc-50 px-3 py-2">
                  <FileUp className="h-4 w-4 text-zinc-500 shrink-0" />
                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="w-full text-[11px] font-semibold text-zinc-700 file:mr-2 file:rounded-lg file:border file:border-black file:bg-white file:px-2 file:py-1 file:text-[10px] file:font-extrabold"
                  />
                </div>
              </div>

              {createError && (
                <div className="rounded-xl border border-red-400 bg-red-50 px-3 py-2 text-xs font-bold text-red-900">
                  {createError}
                </div>
              )}

              <button
                type="submit"
                disabled={creating}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-black bg-orange-600 py-2.5 text-xs font-black text-white shadow-[3px_3px_0px_0px_#000000] hover:bg-orange-700 disabled:opacity-60 transition"
              >
                {creating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Extracting Index &amp; Chapter 1...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate Chapter 1 World
                  </>
                )}
              </button>
            </form>
          </div>
        </section>

        {/* Unified Multi-Source Free Book Search */}
        <section className="rounded-3xl border-2 border-black bg-white p-6 shadow-[6px_6px_0px_0px_#000000] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-black pb-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-orange-600">
                <Globe2 className="h-3.5 w-3.5" /> Multi-Source Open Book Discovery
              </span>
              <h2 className="text-lg sm:text-xl font-black text-black">
                Search &amp; Ingest Free Books Across 7+ Open Repositories
              </h2>
            </div>
            <span className="text-[11px] font-bold text-zinc-500">
              Gutendex · Internet Archive · DOAB · OAPEN · OpenAlex · Open Library · Crossref
            </span>
          </div>

          <FreeLibraryTab
            selectedLanguage={selectedLanguage}
            username={user.username}
            compactGrid={false}
            onImportWorldData={onImportFromLibrary}
          />
        </section>
      </main>
    </div>
  );
};
