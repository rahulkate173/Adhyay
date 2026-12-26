import React, { useRef, useState } from 'react';
import { BookOpen, Box, CheckCircle2, FileUp, Globe2, Loader2, Play, Sparkles, X } from 'lucide-react';
import type { LibraryBook, WorldSummary } from '../types';
import { FreeLibraryTab } from './FreeLibraryTab';

export type LauncherTab = 'ready' | 'free-library' | 'custom';

interface WorldLauncherModalProps {
  worlds: WorldSummary[];
  activeWorldId: number | null;
  selectedLanguage: string;
  username?: string;
  initialTab?: LauncherTab;
  onSelectWorld: (worldId: number) => void;
  onCreateWorld: (params: { bookName: string; author: string; file: File | null }) => Promise<void>;
  onImportFromLibrary: (book: LibraryBook) => Promise<void>;
  onClose?: () => void;
}

const QUICK_BOOKS = ['Sapiens', 'Zero to One', 'Deep Work', 'The Alchemist'];

export const WorldLauncherModal: React.FC<WorldLauncherModalProps> = ({
  worlds,
  activeWorldId,
  selectedLanguage,
  username,
  initialTab = 'ready',
  onSelectWorld,
  onCreateWorld,
  onImportFromLibrary,
  onClose,
}) => {
  const [tab, setTab] = useState<LauncherTab>(initialTab);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [bookName, setBookName] = useState('');
  const [author, setAuthor] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookName.trim() && !file) {
      setError('Enter any book name OR upload a PDF file.');
      return;
    }
    setError(null);
    setCreating(true);
    try {
      await onCreateWorld({ bookName, author, file });
      setBookName('');
      setAuthor('');
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to build 3D Book World.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-4xl rounded-3xl border-2 border-black bg-white p-6 sm:p-7 shadow-[10px_10px_0px_0px_#000000] my-6">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-300 bg-orange-50 px-3 py-1 text-xs font-extrabold text-orange-800">
              <Box className="h-3.5 w-3.5" /> GranthVerse 3D · Book Worlds
            </span>
            <h1 className="mt-2 text-2xl font-black text-black">Choose or Import a Book Into 3D</h1>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-300 p-2 text-zinc-600 hover:border-black hover:text-black"
              aria-label="Close World Launcher"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* 3-Tab Switcher */}
        <div className="flex flex-wrap gap-2 border-b-2 border-black pb-3 mb-5">
          <button
            type="button"
            onClick={() => setTab('ready')}
            className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold transition ${
              tab === 'ready' ? 'border-black bg-black text-white' : 'border-zinc-300 bg-zinc-50 text-black hover:border-black'
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            Play Ready Worlds ({worlds.length})
          </button>

          <button
            type="button"
            onClick={() => setTab('free-library')}
            className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold transition ${
              tab === 'free-library'
                ? 'border-black bg-orange-600 text-white'
                : 'border-zinc-300 bg-zinc-50 text-black hover:border-black'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Browse Free Books (Gutendex + Open Library)
          </button>

          <button
            type="button"
            onClick={() => setTab('custom')}
            className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold transition ${
              tab === 'custom' ? 'border-black bg-black text-white' : 'border-zinc-300 bg-zinc-50 text-black hover:border-black'
            }`}
          >
            <FileUp className="h-3.5 w-3.5" />
            Book Name / Upload PDF
          </button>
        </div>

        {/* Tab 1: Ready Worlds */}
        {tab === 'ready' && (
          <div className="grid gap-3 sm:grid-cols-2 max-h-[400px] overflow-y-auto pr-1">
            {worlds.map((w) => {
              const isActive = w.id === activeWorldId;
              return (
                <div
                  key={w.id}
                  className={`rounded-2xl border-2 p-4 flex flex-col justify-between transition ${
                    isActive
                      ? 'border-black bg-orange-50/70 shadow-[3px_3px_0px_0px_#000000]'
                      : 'border-zinc-300 bg-zinc-50 hover:border-black'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full border border-black"
                        style={{ backgroundColor: w.accent_hex }}
                      />
                      <h3 className="text-base font-black text-black">{w.title}</h3>
                      {w.completed_chapters >= w.total_chapters && (
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                      )}
                    </div>
                    <p className="text-[11px] font-semibold text-zinc-500 mt-0.5">
                      {w.author} · {w.completed_chapters}/{w.total_chapters} Islands Conquered
                    </p>
                    <p className="mt-2 text-xs text-zinc-600 line-clamp-2">{w.description}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectWorld(w.id)}
                    className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-black bg-black py-2 text-xs font-extrabold text-white hover:bg-orange-600 transition"
                  >
                    <Play className="h-3.5 w-3.5 fill-white" />
                    {isActive ? 'Resume 3D World' : 'Enter 3D World'}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Tab 2: Browse Free Books (Gutendex + Open Library + Tech & STEM Starter Shelf) */}
        {tab === 'free-library' && (
          <FreeLibraryTab
            selectedLanguage={selectedLanguage}
            username={username}
            onWorldImported={onSelectWorld}
            onImportWorldData={onImportFromLibrary}
          />
        )}

        {/* Tab 3: Custom Book Name OR Upload PDF */}
        {tab === 'custom' && (
          <form onSubmit={handleSubmit} className="rounded-2xl border-2 border-black bg-zinc-50 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-black flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-orange-600" /> Enter Any Book Name or Upload a PDF
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-600">
                <Globe2 className="h-3 w-3" /> {selectedLanguage}
              </span>
            </div>

            <input
              type="text"
              placeholder="Type any book name (e.g., Sapiens, Zero to One)"
              value={bookName}
              onChange={(e) => {
                setBookName(e.target.value);
                setError(null);
              }}
              className="w-full rounded-xl border-2 border-black bg-white px-3.5 py-2.5 text-sm font-bold text-black focus:outline-none"
            />

            <div className="flex flex-wrap gap-1.5">
              {QUICK_BOOKS.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBookName(b)}
                  className="rounded-full border border-zinc-300 bg-white px-2.5 py-0.5 text-[11px] font-bold text-zinc-700 hover:border-black"
                >
                  + {b}
                </button>
              ))}
            </div>

            <label className="flex items-center justify-between gap-2 cursor-pointer rounded-xl border-2 border-dashed border-zinc-400 bg-white px-4 py-3 hover:border-black">
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  setFile(e.target.files?.[0] || null);
                  setError(null);
                }}
              />
              <span className="flex items-center gap-2 text-xs font-bold text-black truncate">
                <FileUp className="h-4 w-4 text-orange-600 shrink-0" />
                {file ? file.name : 'Or Upload Book / Chapter PDF (Document AI)'}
              </span>
            </label>

            <input
              type="text"
              placeholder="Author (optional)"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-black focus:border-black focus:outline-none"
            />

            {error && (
              <div className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={creating || (!bookName.trim() && !file)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-black bg-orange-600 py-3 text-sm font-extrabold text-white shadow-[3px_3px_0px_0px_#000000] hover:bg-orange-700 disabled:opacity-50"
            >
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sarvam 105B Building 3D Islands...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Spawn 3D Book World
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
