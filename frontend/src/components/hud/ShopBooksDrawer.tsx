import React, { useRef, useState } from 'react';
import { BookOpen, FileUp, Loader2, ShoppingBag, Sparkles, X } from 'lucide-react';
import { useVillageStore } from '../../store/useVillageStore';
import type { LibraryBook, WorldSummary } from '../../types';
import { FreeLibraryTab } from '../FreeLibraryTab';

interface ShopBooksDrawerProps {
  worlds: WorldSummary[];
  selectedLanguage: string;
  username: string;
  onCreateWorld: (params: { bookName: string; author: string; file: File | null }) => Promise<void>;
  onImportFromLibrary: (book: LibraryBook) => Promise<void>;
  onSelectExistingWorld: (worldId: number) => Promise<void>;
}

const QUICK_BOOKS = ['Designing Data-Intensive Applications', 'Sapiens', 'Zero to One', 'Clean Code'];

export const ShopBooksDrawer: React.FC<ShopBooksDrawerProps> = ({
  worlds,
  selectedLanguage,
  username,
  onCreateWorld,
  onImportFromLibrary,
  onSelectExistingWorld,
}) => {
  const activeModal = useVillageStore((s) => s.activeModal);
  const shopTab = useVillageStore((s) => s.shopTab);
  const setShopTab = useVillageStore((s) => s.setShopTab);
  const closeModal = useVillageStore((s) => s.closeModal);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const [bookName, setBookName] = useState('');
  const [author, setAuthor] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [creating, setCreating] = useState(false);
  const [loadingWorldId, setLoadingWorldId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (activeModal !== 'SHOP') return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookName.trim() && !file) {
      setError('Enter any book title OR upload a PDF study file.');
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
      setError(err instanceof Error ? err.message : 'Failed to construct building from book.');
    } finally {
      setCreating(false);
    }
  };

  const handleSummonWorld = async (worldId: number) => {
    setError(null);
    setLoadingWorldId(worldId);
    try {
      await onSelectExistingWorld(worldId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load book world.');
    } finally {
      setLoadingWorldId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-6xl rounded-3xl border-[4px] border-black bg-amber-50 p-6 sm:p-7 shadow-[0_12px_0_#000000] my-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-black bg-gradient-to-b from-sky-400 to-blue-600 text-white shadow-[0_3px_0_#000000]">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-black leading-tight">BOOK SHOP &amp; BUILDER</h2>
              <p className="text-xs font-bold text-zinc-600">
                Add any book or PDF to spawn a Level 1 landmark on your 24x24 isometric village!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeModal}
            className="rounded-xl border-2 border-black bg-red-600 p-2 text-white shadow-[0_3px_0_#000000] hover:bg-red-700"
            aria-label="Close Book Shop"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 2 CoC Tabs */}
        <div className="flex flex-wrap gap-2 border-b-[3px] border-black pb-3 mb-5">
          <button
            type="button"
            onClick={() => setShopTab('BUILDER')}
            className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-black px-4 py-2 text-xs font-black shadow-[0_3px_0_#000000] transition ${
              shopTab === 'BUILDER' ? 'bg-orange-600 text-white' : 'bg-white text-black hover:bg-zinc-100'
            }`}
          >
            <FileUp className="h-4 w-4" />
            Index-First 3D Builder (Title / PDF)
          </button>

          <button
            type="button"
            onClick={() => setShopTab('DISCOVERY')}
            className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-black px-4 py-2 text-xs font-black shadow-[0_3px_0_#000000] transition ${
              shopTab === 'DISCOVERY' ? 'bg-orange-600 text-white' : 'bg-white text-black hover:bg-zinc-100'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            Open Book Discovery (7 Free Repositories)
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border-2 border-red-600 bg-red-50 px-3.5 py-2 text-xs font-extrabold text-red-900">
            {error}
          </div>
        )}

        {/* Tab 1: Index-First 3D Builder + Existing Backend Worlds */}
        {shopTab === 'BUILDER' && (
          <div className="grid gap-5 lg:grid-cols-5">
            <form
              onSubmit={handleSubmit}
              className="lg:col-span-3 rounded-2xl border-2 border-black bg-white p-5 shadow-[0_4px_0_#000000] space-y-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-black text-orange-700 uppercase">
                  <Sparkles className="h-3.5 w-3.5" /> Construct New Book Landmark
                </span>
                <span className="rounded-full border border-zinc-300 bg-zinc-50 px-2.5 py-0.5 text-[10px] font-extrabold text-zinc-700">
                  {selectedLanguage}
                </span>
              </div>

              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-zinc-600 mb-1">
                  Book Title
                </label>
                <input
                  type="text"
                  value={bookName}
                  onChange={(e) => setBookName(e.target.value)}
                  placeholder="Enter any book name (e.g., Sapiens, DDIA, Deep Work)"
                  className="w-full rounded-xl border-2 border-black bg-white px-3.5 py-2 text-xs font-bold text-black focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_BOOKS.map((qb) => (
                  <button
                    key={qb}
                    type="button"
                    onClick={() => setBookName(qb)}
                    className="rounded-full border border-zinc-300 bg-zinc-50 px-2.5 py-0.5 text-[10px] font-extrabold text-zinc-700 hover:border-black hover:text-black"
                  >
                    + {qb}
                  </button>
                ))}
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
                  className="w-full rounded-xl border-2 border-black bg-white px-3.5 py-2 text-xs font-bold text-black focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-zinc-600 mb-1">
                  Or Upload Study PDF (Sarvam Doc AI `sarvam-vision-v1`)
                </label>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="w-full rounded-xl border-2 border-dashed border-zinc-400 bg-zinc-50 p-2 text-xs font-semibold text-zinc-700 file:mr-2 file:rounded-lg file:border file:border-black file:bg-white file:px-2.5 file:py-1 file:text-[10px] file:font-extrabold"
                />
              </div>

              <button
                type="submit"
                disabled={creating}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-black bg-gradient-to-b from-emerald-400 to-green-600 py-3 text-xs font-black text-white shadow-[0_4px_0_#000000] hover:brightness-110 disabled:opacity-60"
              >
                {creating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Building Chapter 1 on Grid...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Place Level 1 Building on Grid
                  </>
                )}
              </button>
            </form>

            {/* Saved Supabase Worlds */}
            <div className="lg:col-span-2 rounded-2xl border-2 border-black bg-white p-4 shadow-[0_4px_0_#000000] flex flex-col justify-between space-y-3">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-black mb-2">
                  Your Synced Book Worlds ({worlds.length})
                </h3>
                <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1">
                  {worlds.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-zinc-300 bg-zinc-50 p-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-black text-black truncate">{w.title}</p>
                        <p className="text-[10px] font-bold text-zinc-500">
                          {w.completed_chapters}/{w.total_chapters} Ch · {w.author}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={loadingWorldId === w.id}
                        onClick={() => void handleSummonWorld(w.id)}
                        className="shrink-0 rounded-lg border-2 border-black bg-black px-2.5 py-1 text-[10px] font-black text-white hover:bg-orange-600 disabled:opacity-50"
                      >
                        {loadingWorldId === w.id ? 'Syncing...' : 'Spawn'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Multi-Source Open Book Discovery */}
        {shopTab === 'DISCOVERY' && (
          <div className="rounded-2xl border-2 border-black bg-white p-5 shadow-[0_4px_0_#000000]">
            <FreeLibraryTab
              selectedLanguage={selectedLanguage}
              username={username}
              compactGrid={false}
              onImportWorldData={onImportFromLibrary}
            />
          </div>
        )}
      </div>
    </div>
  );
};
