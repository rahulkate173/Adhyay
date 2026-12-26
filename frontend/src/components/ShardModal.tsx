import React from 'react';
import { Loader2, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import type { KnowledgeShard } from '../types';

interface ShardModalProps {
  shard: KnowledgeShard;
  shardNumber: number;
  selectedLanguage: string;
  narrating: boolean;
  audioPlaying: boolean;
  spokenSubtitle: string | null;
  cacheHit: boolean;
  translations: Record<string, string>;
  onReplayNarration: () => void;
  onClose: () => void;
}

function sanitizeSvg(rawSvg: string): string {
  return (rawSvg || '')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/javascript:/gi, '');
}

export const ShardModal: React.FC<ShardModalProps> = ({
  shard,
  shardNumber,
  selectedLanguage,
  narrating,
  audioPlaying,
  spokenSubtitle,
  cacheHit,
  translations,
  onReplayNarration,
  onClose,
}) => {
  const t = (text: string) => translations[text] || text;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border-2 border-black bg-white p-6 shadow-[8px_8px_0px_0px_#000000]">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-300 bg-orange-50 px-2.5 py-0.5 text-[11px] font-extrabold text-orange-800">
              <Sparkles className="h-3 w-3" /> Knowledge Shard {shardNumber}/3 Collected
            </span>
            <h2 className="mt-1.5 text-xl font-black text-black">{t(shard.title)}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-300 p-1.5 text-zinc-600 hover:border-black hover:text-black"
            aria-label="Close Shard Modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Inline SVG Concept Diagram */}
        <div
          className="mb-4 rounded-xl border-2 border-black bg-zinc-50 p-2 overflow-hidden"
          dangerouslySetInnerHTML={{ __html: sanitizeSvg(shard.concept_svg) }}
        />

        <p className="text-sm font-medium text-zinc-800 leading-relaxed mb-4">{t(shard.summary)}</p>

        {spokenSubtitle && (
          <div className="mb-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-700">
            <div className="flex items-center justify-between mb-1">
              <span className="font-extrabold text-black">Bulbul V4 Narration ({selectedLanguage})</span>
              {cacheHit && (
                <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-800">
                  Cached · 0 credits
                </span>
              )}
            </div>
            {spokenSubtitle}
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onReplayNarration}
            disabled={narrating}
            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-black bg-zinc-100 px-3.5 py-2 text-xs font-extrabold text-black hover:bg-zinc-200 disabled:opacity-50"
          >
            {narrating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : audioPlaying ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
            {narrating ? 'Synthesizing...' : audioPlaying ? 'Stop Audio' : 'Narrate (Bulbul V4)'}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border-2 border-black bg-black px-5 py-2 text-xs font-extrabold text-white hover:bg-orange-600 transition"
          >
            Back to 3D Island
          </button>
        </div>
      </div>
    </div>
  );
};
