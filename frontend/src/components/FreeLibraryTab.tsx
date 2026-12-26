import React, { useEffect, useState } from 'react';
import { BookOpen, Globe, Loader2, Play, Search, Sparkles } from 'lucide-react';
import { api } from '../api';
import type { LibraryBook } from '../types';

interface FreeLibraryTabProps {
  selectedLanguage: string;
  username?: string;
  onWorldImported: (worldId: number) => void;
  onImportWorldData: (book: LibraryBook) => Promise<void>;
}

const CATEGORY_CHIPS = [
  { label: 'Tech & STEM Picks', query: '' },
  { label: 'Tech & AI', query: 'artificial intelligence programming' },
  { label: 'Philosophy', query: 'philosophy stoicism' },
  { label: 'Science', query: 'physics evolution science' },
  { label: 'Classics', query: 'classic literature' },
  { label: 'History', query: 'world history' },
];

const TypographicCover: React.FC<{ title: string; author: string; source: string }> = ({
  title,
  author,
  source,
}) => {
  const bg =
    source === 'gutenberg' ? 'bg-amber-50' : source === 'curated' ? 'bg-blue-50' : 'bg-orange-50';
  return (
    <div
      className={`h-36 w-full ${bg} border-b-2 border-black p-3 flex flex-col justify-between relative overflow-hidden`}
    >
      <div className="absolute left-0 top-0 bottom-0 w-2 bg-black" />
      <div className="pl-2">
        <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500">
          {source === 'gutenberg' ? 'Project Gutenberg' : source === 'curated' ? 'STEM Starter' : 'Open Library'}
        </span>
        <h4 className="mt-1 text-xs font-black text-black leading-snug line-clamp-3">{title}</h4>
      </div>
      <p className="pl-2 text-[10px] font-bold text-zinc-600 truncate">{author}</p>
    </div>
  );
};

export const FreeLibraryTab: React.FC<FreeLibraryTabProps> = ({
  onImportWorldData,
}) => {
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<'all' | 'gutenberg' | 'openlibrary'>('all');
  const [activeChip, setActiveChip] = useState('Tech & STEM Picks');
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.searchFreeBooks(query, source);
        if (!cancelled) {
          setBooks(res);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to search free books right now.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, source]);

  const handleImport = async (book: LibraryBook) => {
    setError(null);
    setImportingId(book.id);
    try {
      await onImportWorldData(book);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to build 3D world for this book.');
    } finally {
      setImportingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Search + Source Filter */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveChip('');
            }}
            placeholder="Search Gutendex & Open Library (e.g., Python, Stoicism, Relativity, Sun Tzu)..."
            className="w-full rounded-xl border-2 border-black bg-white pl-10 pr-4 py-2 text-xs font-bold text-black focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 rounded-xl border-2 border-black bg-zinc-100 p-1 shrink-0">
          {(['all', 'gutenberg', 'openlibrary'] as const).map((src) => (
            <button
              key={src}
              type="button"
              onClick={() => setSource(src)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                source === src ? 'bg-black text-white' : 'text-zinc-600 hover:text-black'
              }`}
            >
              {src === 'all' ? 'All Sources' : src === 'gutenberg' ? 'Gutenberg' : 'Open Library'}
            </button>
          ))}
        </div>
      </div>

      {/* Category Filter Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        {CATEGORY_CHIPS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => {
              setActiveChip(chip.label);
              setQuery(chip.query);
            }}
            className={`rounded-full border px-3 py-1 text-[11px] font-extrabold transition ${
              activeChip === chip.label
                ? 'border-black bg-orange-600 text-white'
                : 'border-zinc-300 bg-zinc-50 text-zinc-700 hover:border-black'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Progress / Error Banner */}
      {importingId && (
        <div className="flex items-center gap-2.5 rounded-xl border-2 border-black bg-orange-50 px-4 py-3 text-xs font-extrabold text-orange-950">
          <Loader2 className="h-4 w-4 animate-spin text-orange-600 shrink-0" />
          <span>Fetching book text → Building 3D Chapter Islands with Sarvam 105B...</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border-2 border-red-500 bg-red-50 px-3 py-2 text-xs font-bold text-red-900">
          {error}
        </div>
      )}

      {/* Book Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-12 text-xs font-bold text-zinc-500 gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-orange-600" />
          Searching free books across Gutendex &amp; Open Library...
        </div>
      ) : books.length === 0 ? (
        <div className="rounded-2xl border border-zinc-300 bg-zinc-50 p-8 text-center text-xs font-semibold text-zinc-600">
          No matching books found. Try another keyword or click a category chip above.
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 max-h-[370px] overflow-y-auto pr-1">
          {books.map((book) => {
            const showImage = Boolean(book.cover_url && !brokenImages[book.id]);
            const isBusy = importingId === book.id;
            return (
              <div
                key={book.id}
                className="flex flex-col justify-between rounded-2xl border-2 border-black bg-white overflow-hidden shadow-[3px_3px_0px_0px_#000000]"
              >
                <div>
                  {showImage ? (
                    <div className="h-36 w-full bg-zinc-100 border-b-2 border-black overflow-hidden flex items-center justify-center">
                      <img
                        src={book.cover_url || ''}
                        alt={book.title}
                        loading="lazy"
                        onError={() => setBrokenImages((prev) => ({ ...prev, [book.id]: true }))}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <TypographicCover title={book.title} author={book.author} source={book.source} />
                  )}

                  <div className="p-3">
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold border ${
                          book.has_full_text
                            ? 'border-green-400 bg-green-50 text-green-800'
                            : 'border-blue-300 bg-blue-50 text-blue-800'
                        }`}
                      >
                        {book.has_full_text ? (
                          <>
                            <BookOpen className="h-2.5 w-2.5" /> Full Text Ready
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-2.5 w-2.5" /> AI World
                          </>
                        )}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-zinc-400 uppercase">
                        <Globe className="h-2.5 w-2.5" /> {book.source}
                      </span>
                    </div>

                    <h3 className="text-xs font-black text-black line-clamp-2 leading-snug">{book.title}</h3>
                    <p className="text-[11px] font-semibold text-zinc-500 mt-0.5 truncate">{book.author}</p>
                  </div>
                </div>

                <div className="px-3 pb-3">
                  <button
                    type="button"
                    disabled={Boolean(importingId)}
                    onClick={() => void handleImport(book)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-black bg-black py-2 text-xs font-extrabold text-white hover:bg-orange-600 disabled:opacity-50 transition"
                  >
                    {isBusy ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Building...
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3 fill-white" />
                        Play as 3D World
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
