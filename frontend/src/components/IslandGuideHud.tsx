import React from 'react';
import { BookOpen, CheckCircle2, Circle, Compass, PlusCircle, Swords } from 'lucide-react';
import type { ChapterIsland, DomainMode } from '../types';

const DOMAIN_BADGE: Record<DomainMode, { label: string; cls: string }> = {
  python_coding: { label: 'Python Lab', cls: 'bg-emerald-600 text-white' },
  machine_learning: { label: 'ML Tensor Lab', cls: 'bg-indigo-600 text-white' },
  ai_systems: { label: 'AI Architecture', cls: 'bg-cyan-700 text-white' },
  general_adventure: { label: 'Quest Realm', cls: 'bg-zinc-900 text-white' },
};

interface IslandGuideHudProps {
  chapter: ChapterIsland;
  totalChapters?: number;
  translations: Record<string, string>;
  onOpenLauncher: () => void;
  onOpenShard: (idx: number) => void;
  onOpenTaskGate: () => void;
}

export const IslandGuideHud: React.FC<IslandGuideHudProps> = ({
  chapter,
  totalChapters,
  translations,
  onOpenLauncher,
  onOpenShard,
  onOpenTaskGate,
}) => {
  const t = (text: string) => translations[text] || text;
  const domainMeta = DOMAIN_BADGE[chapter.world_theme.domain_mode || 'general_adventure'];
  const shardsGot = chapter.shards_collected.length;
  const allShards = shardsGot >= chapter.knowledge_shards.length;
  const bossDone = chapter.boss_hp <= 0 || chapter.status === 'completed';

  return (
    <aside className="pointer-events-none absolute top-24 left-4 z-20 hidden sm:flex flex-col gap-2.5 w-64">
      <div className="pointer-events-auto rounded-2xl border-2 border-black bg-white/90 p-3.5 shadow-[4px_4px_0px_0px_#000000] backdrop-blur-md space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-zinc-500">
            <Compass className="h-3 w-3 text-orange-600" /> Ch {chapter.chapter_number}
            {totalChapters ? ` / ${totalChapters}` : ''} Island
          </span>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${domainMeta.cls}`}>
            {domainMeta.label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="rounded-full px-2 py-0.5 text-[9px] font-extrabold text-white"
            style={{ backgroundColor: chapter.world_theme.accent_hex }}
          >
            {chapter.world_theme.prop_style.replace('_', ' ')}
          </span>
          {chapter.world_theme.layout_variant && (
            <span className="rounded-full border border-zinc-300 bg-zinc-50 px-2 py-0.5 text-[9px] font-bold text-zinc-700">
              {chapter.world_theme.layout_variant.replace('_', ' ')}
            </span>
          )}
        </div>

        <h2 className="text-sm font-black text-black leading-snug">{t(chapter.title)}</h2>

        <div className="space-y-1.5 text-xs">
          <button
            type="button"
            onClick={() => onOpenShard(Math.min(shardsGot, 2))}
            className="flex w-full items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-left hover:border-black transition"
          >
            <span className="flex items-center gap-1.5 font-bold text-black">
              {allShards ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
              ) : (
                <Circle className="h-3.5 w-3.5 text-orange-600" />
              )}
              1. Knowledge Shards
            </span>
            <span className="font-extrabold text-zinc-600">{shardsGot}/3</span>
          </button>

          <button
            type="button"
            onClick={onOpenTaskGate}
            className="flex w-full items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-left hover:border-black transition"
          >
            <span className="flex items-center gap-1.5 font-bold text-black">
              {chapter.task_completed ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
              ) : (
                <Circle className="h-3.5 w-3.5 text-zinc-400" />
              )}
              2. Task Gate
            </span>
            <span className="font-extrabold text-zinc-600">{chapter.task_completed ? 'Open' : 'Locked'}</span>
          </button>

          <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5">
            <span className="flex items-center gap-1.5 font-bold text-black">
              {bossDone ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
              ) : (
                <Swords className="h-3.5 w-3.5 text-red-600" />
              )}
              3. Boss HP
            </span>
            <span className="font-extrabold text-red-600">{chapter.boss_hp}%</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenLauncher}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-black bg-black py-1.5 text-xs font-extrabold text-white hover:bg-orange-600 transition"
        >
          <PlusCircle className="h-3.5 w-3.5" />
          New Book / PDF World
        </button>
      </div>

      <div className="pointer-events-auto rounded-xl border border-zinc-300 bg-white/85 px-3 py-2 text-[11px] font-semibold text-zinc-700 backdrop-blur">
        <span className="inline-flex items-center gap-1 font-extrabold text-black">
          <BookOpen className="h-3 w-3 text-orange-600" /> Tip:
        </span>{' '}
        Walk into glowing shards or click them above to hear Bulbul V4!
      </div>
    </aside>
  );
};
