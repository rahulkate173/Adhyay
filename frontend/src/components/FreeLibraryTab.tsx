import React, { useEffect, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, FileText, Globe, Loader2, Play, Search, Sparkles } from 'lucide-react';
import { api } from '../api';
import type { LibraryBook } from '../types';

export type LibrarySourceFilter =
  | 'all'
  | 'gutenberg'
  | 'internetarchive'
  | 'doab'
  | 'oapen'
  | 'openalex'
  | 'openlibrary'
  | 'crossref';

interface FreeLibraryTabProps {
  selectedLanguage?: string;
  username?: string;
  onWorldImported?: (worldId: number) => void;
  onImportWorldData: (book: LibraryBook) => Promise<void>;
  compactGrid?: boolean;
}

const SOURCE_OPTIONS: Array<{ id: LibrarySourceFilter; label: string }> = [
  { id: 'all', label: 'All Open Sources' },
  { id: 'gutenberg', label: 'Gutendex (TXT)' },
  { id: 'internetarchive', label: 'Internet Archive' },
  { id: 'doab', label: 'DOAB (OA PDF)' },
  { id: 'oapen', label: 'OAPEN (OA PDF)' },
  { id: 'openalex', label: 'OpenAlex (OA)' },
  { id: 'openlibrary', label: 'Open Library' },
  { id: 'crossref', label: 'Crossref' },
];

const CATEGORY_CHIPS = [
  { label: 'Tech & STEM Picks', query: '' },
  { label: 'Python & Coding', query: 'python programming' },
  { label: 'Machine Learning', query: 'machine learning neural networks' },
  { label: 'AI Systems', query: 'artificial intelligence deep learning' },
  { label: 'Philosophy', query: 'philosophy stoicism' },
  { label: 'Physics & Science', query: 'physics science relativity' },
  { label: 'History & Classics', query: 'world history strategy' },
];

const SOURCE_COLORS: Record<string, string> = {
  gutenberg: 'bg-amber-50',
  internetarchive: 'bg-emerald-50',
  doab: 'bg-indigo-50',
  oapen: 'bg-cyan-50',
  openalex: 'bg-violet-50',
  curated: 'bg-blue-50',
  openlibrary: 'bg-orange-50',
  crossref: 'bg-zinc-100',
};

const TypographicCover: React.FC<{ title: string; author: string; source: string }> = ({
  title,
  author,
  source,
}) => {
  const bg = SOURCE_COLORS[source] || 'bg-orange-50';
  return (
    <div
      className={`h-32 w-full ${bg} border-b-2 border-black p-3 flex flex-col justify-between relative overflow-hidden`}
    >
      <div className="absolute left-0 top-0 bottom-0 w-2 bg-black" />
      <div className="pl-2">
        <span className="text-[9px] font-black uppercase tracking-widest text-zinc-500">
          {source}
        </span>
        <h4 className="mt-1 text-xs font-black text-black leading-snug line-clamp-3">{title}</h4>
      </div>
      <p className="pl-2 text-[10px] font-bold text-zinc-600 truncate">{author}</p>
    </div>
  );
};

export const FreeLibraryTab: React.FC<FreeLibraryTabProps> = ({
  onImportWorldData,
  compactGrid = true,
}) => {
  const [query, setQuery] = useState('');
  const [source, setSource] = useState<LibrarySourceFilter>('all');
  const [page, setPage] = useState(1);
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
        const res = await api.searchFreeBooks(query, source, page);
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
  }, [query, source, page]);

  const handleImport = async (book: LibraryBook) => {
    setError(null);
    setImportingId(book.id);
    try {
      await onImportWorldData(book);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to build 3D Chapter 1 for this book.');
    } finally {
      setImportingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveChip('');
              setPage(1);
            }}
            placeholder="Search Gutendex, Internet Archive, DOAB, OAPEN, OpenAlex & Open Library..."
            className="w-full rounded-xl border-2 border-black bg-white pl-10 pr-4 py-2.5 text-xs font-bold text-black focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter Book Source"
          value={source}
          onChange={(e) => {
            setSource(e.target.value as LibrarySourceFilter);
            setPage(1);
          }}
          className="rounded-xl border-2 border-black bg-zinc-50 px-3 py-2 text-xs font-extrabold text-black focus:outline-none"
        >
          {SOURCE_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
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
              setPage(1);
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
          <span>
            Ingesting permitted book content → Extracting Index &amp; building Chapter 1 3D Island with Sarvam 105B...
          </span>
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
          Searching open-access repositories &amp; normalizing metadata...
        </div>
      ) : books.length === 0 ? (
        <div className="rounded-2xl border border-zinc-300 bg-zinc-50 p-8 text-center text-xs font-semibold text-zinc-600">
          No matching books found on this page. Try another keyword, source filter, or click a category chip.
        </div>
      ) : (
        <>
          <div
            className={`grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 ${
              compactGrid ? 'max-h-[380px] overflow-y-auto pr-1' : ''
            }`}
          >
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
                      <div className="h-32 w-full bg-zinc-100 border-b-2 border-black overflow-hidden flex items-center justify-center">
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

                    <div className="p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold border ${
                            book.text_url
                              ? 'border-green-400 bg-green-50 text-green-800'
                              : book.pdf_url
                              ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                              : 'border-blue-300 bg-blue-50 text-blue-800'
                          }`}
                        >
                          {book.text_url ? (
                            <>
                              <BookOpen className="h-2.5 w-2.5" /> Full Text Ready
                            </>
                          ) : book.pdf_url ? (
                            <>
                              <FileText className="h-2.5 w-2.5" /> Open PDF Ready
                            </>
                          ) : (
                            <>
                              <Sparkles className="h-2.5 w-2.5" /> Index + AI World
                            </>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-zinc-500 uppercase">
                          <Globe className="h-2.5 w-2.5" /> {book.source}
                        </span>
                      </div>

                      <h3 className="text-xs font-black text-black line-clamp-2 leading-snug">{book.title}</h3>
                      <p className="text-[11px] font-semibold text-zinc-600 truncate">
                        {book.author}
                        {book.publication_year ? ` · ${book.publication_year}` : ''}
                      </p>

                      {book.license && (
                        <p className="text-[10px] font-bold text-zinc-500 truncate" title={book.license}>
                          License: {book.license}
                        </p>
                      )}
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
                          Building Chapter 1...
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3 fill-white" />
                          Start Chapter 1 in 3D
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {query.trim() && (
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-xl border-2 border-black bg-white px-3 py-1.5 text-xs font-extrabold text-black hover:bg-zinc-100 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev Page
              </button>
              <span className="text-xs font-extrabold text-zinc-600">Page {page}</span>
              <button
                type="button"
                disabled={loading || books.length < 4}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-xl border-2 border-black bg-white px-3 py-1.5 text-xs font-extrabold text-black hover:bg-zinc-100 disabled:opacity-40"
              >
                Next Page <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
