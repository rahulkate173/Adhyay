import React, { useState } from 'react';
import { BookOpen, Loader2, Sparkles, Square, Volume2, X } from 'lucide-react';
import { api } from '../../api';
import { useVillageStore } from '../../store/useVillageStore';
import { playBase64Audio, stopCurrentAudio } from '../../utils/audio';

interface InfoModalProps {
  selectedLanguage: string;
  fallbackChapterId: number;
}

export const InfoModal: React.FC<InfoModalProps> = ({ selectedLanguage, fallbackChapterId }) => {
  const activeModal = useVillageStore((s) => s.activeModal);
  const selectedId = useVillageStore((s) => s.selectedBuildingId);
  const buildings = useVillageStore((s) => s.buildings);
  const books = useVillageStore((s) => s.books);
  const closeModal = useVillageStore((s) => s.closeModal);

  const [narrating, setNarrating] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [spokenSubtitle, setSpokenSubtitle] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (activeModal !== 'INFO') return null;
  const building = buildings.find((b) => b.id === selectedId);
  if (!building) return null;

  const book = books[building.bookId];
  const chapterId = building.backendChapterId || fallbackChapterId;

  const handleListen = async () => {
    if (playing) {
      stopCurrentAudio();
      setPlaying(false);
      return;
    }
    setError(null);
    setNarrating(true);
    try {
      const res = await api.narrate(chapterId, building.conceptSummary, selectedLanguage, true);
      setSpokenSubtitle(res.spoken_text);
      setPlaying(true);
      playBase64Audio(res.audio_base64, res.mime_type, () => setPlaying(false));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to narrate building info.');
    } finally {
      setNarrating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl border-[4px] border-black bg-white p-6 shadow-[0_10px_0_#000000] space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full border border-black bg-sky-100 px-2.5 py-0.5 text-[10px] font-black text-sky-900 uppercase">
              <BookOpen className="h-3 w-3" /> {book?.domain || 'GENERAL'} · Lv {building.level}
            </span>
            <h2 className="mt-1.5 text-lg font-black text-black">{building.name}</h2>
            <p className="text-xs font-bold text-zinc-500">{building.chapterTitle}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCurrentAudio();
              setPlaying(false);
              closeModal();
            }}
            className="rounded-xl border-2 border-black bg-red-600 p-1.5 text-white shadow-[0_3px_0_#000000]"
            aria-label="Close Info Modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl border-2 border-black bg-amber-50/70 p-4 space-y-2">
          <p className="text-xs font-bold text-black leading-relaxed">{building.conceptSummary}</p>
          {spokenSubtitle && (
            <p className="rounded-xl border border-orange-300 bg-white p-2.5 text-xs font-semibold text-orange-950">
              {spokenSubtitle}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <span className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
            Key Chapter Concepts
          </span>
          <div className="flex flex-wrap gap-1.5">
            {building.concepts.map((c) => (
              <span
                key={c}
                className="inline-flex items-center gap-1 rounded-full border border-black bg-zinc-100 px-2.5 py-1 text-[11px] font-extrabold text-black"
              >
                <Sparkles className="h-3 w-3 text-orange-600" />
                {c}
              </span>
            ))}
          </div>
        </div>

        {building.codeSnippet && (
          <pre className="overflow-x-auto rounded-2xl border-2 border-black bg-slate-950 p-3 text-xs font-mono text-emerald-300">
            {building.codeSnippet}
          </pre>
        )}

        {error && (
          <div className="rounded-xl border border-red-400 bg-red-50 px-3 py-2 text-xs font-bold text-red-900">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={narrating}
          onClick={() => void handleListen()}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-black bg-gradient-to-b from-orange-400 to-orange-600 py-2.5 text-xs font-black text-white shadow-[0_4px_0_#000000] hover:brightness-105 disabled:opacity-60"
        >
          {narrating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Generating Bulbul V4 Audio...
            </>
          ) : playing ? (
            <>
              <Square className="h-4 w-4 fill-white" /> Stop Narration
            </>
          ) : (
            <>
              <Volume2 className="h-4 w-4" /> Listen via Bulbul V4 Flash ({selectedLanguage})
            </>
          )}
        </button>
      </div>
    </div>
  );
};
