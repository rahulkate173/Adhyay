import React, { useEffect } from 'react';
import { Coins, Gem, Globe2, LogOut, Sparkles, Trophy } from 'lucide-react';
import { useVillageStore } from '../../store/useVillageStore';
import type { LanguageOption } from '../../types';

interface ResourceBarHUDProps {
  languages: LanguageOption[];
  selectedLanguage: string;
  onLanguageChange: (code: string) => void;
  onOpenLeaderboard: () => void;
  onLogout: () => void;
}

export const ResourceBarHUD: React.FC<ResourceBarHUDProps> = ({
  languages,
  selectedLanguage,
  onLanguageChange,
  onOpenLeaderboard,
  onLogout,
}) => {
  const wallet = useVillageStore((s) => s.wallet);
  const lootParticles = useVillageStore((s) => s.lootParticles);
  const dismissLootParticle = useVillageStore((s) => s.dismissLootParticle);

  useEffect(() => {
    if (lootParticles.length === 0) return;
    const timer = window.setTimeout(() => {
      dismissLootParticle(lootParticles[0].id);
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [dismissLootParticle, lootParticles]);

  const goldPct = Math.min(100, Math.round((wallet.goldXP / 2000) * 100));
  const elixirPct = Math.min(100, Math.round((wallet.elixirRecall / 1000) * 100));

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-2">
      {/* Stacked CoC Resource Bars */}
      <div className="flex flex-col gap-1.5 rounded-2xl border-[3px] border-black bg-slate-900/95 p-2.5 text-white shadow-[0_6px_0_#000000] w-52">
        {/* 1. Gold (XP) */}
        <div className="relative flex items-center gap-2">
          <div className="relative h-5 flex-1 overflow-hidden rounded-full border-2 border-black bg-slate-950">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-500"
              style={{ width: `${Math.max(12, goldPct)}%` }}
            />
            <span className="absolute inset-0 flex items-center justify-end pr-2 text-[11px] font-black text-white drop-shadow-[0_1px_1px_#000000]">
              {wallet.goldXP.toLocaleString()} XP
            </span>
          </div>
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-black bg-amber-400 text-amber-950 shadow">
            <Coins className="h-3.5 w-3.5" />
          </div>
        </div>

        {/* 2. Elixir (Recall) */}
        <div className="relative flex items-center gap-2">
          <div className="relative h-5 flex-1 overflow-hidden rounded-full border-2 border-black bg-slate-950">
            <div
              className="h-full bg-gradient-to-r from-fuchsia-600 to-pink-400 transition-all duration-500"
              style={{ width: `${Math.max(12, elixirPct)}%` }}
            />
            <span className="absolute inset-0 flex items-center justify-end pr-2 text-[11px] font-black text-white drop-shadow-[0_1px_1px_#000000]">
              {wallet.elixirRecall.toLocaleString()} Recall
            </span>
          </div>
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-black bg-fuchsia-500 text-white shadow">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
        </div>

        {/* 3. Gems (Mastery Stars) */}
        <div className="relative flex items-center gap-2">
          <div className="relative h-5 flex-1 overflow-hidden rounded-full border-2 border-black bg-slate-950">
            <div
              className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(15, wallet.gemsMastery * 4))}%` }}
            />
            <span className="absolute inset-0 flex items-center justify-end pr-2 text-[11px] font-black text-white drop-shadow-[0_1px_1px_#000000]">
              {wallet.gemsMastery} Gems
            </span>
          </div>
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-black bg-emerald-500 text-white shadow">
            <Gem className="h-3.5 w-3.5" />
          </div>
        </div>
      </div>

      {/* Floating Particle Loot Alerts */}
      {lootParticles.length > 0 && (
        <div className="flex flex-wrap justify-end gap-1">
          {lootParticles.map((p) => (
            <span
              key={p.id}
              className={`animate-bounce rounded-full border-2 border-black px-2 py-0.5 text-[10px] font-black shadow-[0_2px_0_#000000] ${
                p.kind === 'GOLD'
                  ? 'bg-amber-300 text-black'
                  : p.kind === 'ELIXIR'
                  ? 'bg-fuchsia-500 text-white'
                  : 'bg-emerald-400 text-black'
              }`}
            >
              +{p.amount} {p.kind === 'GOLD' ? 'Gold XP' : p.kind === 'ELIXIR' ? 'Elixir' : 'Gems'}
            </span>
          ))}
        </div>
      )}

      {/* Compact Action Strip: Language, Clan War Ranks, Sign Out */}
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        <label className="flex items-center gap-1 rounded-xl border-2 border-black bg-white/95 px-2 py-1 text-[11px] font-extrabold text-black shadow-[0_3px_0_#000000]">
          <Globe2 className="h-3.5 w-3.5 text-orange-600" />
          <select
            aria-label="Select Indian Language"
            value={selectedLanguage}
            onChange={(e) => onLanguageChange(e.target.value)}
            className="bg-transparent font-extrabold text-black focus:outline-none cursor-pointer"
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
          className="inline-flex items-center gap-1 rounded-xl border-2 border-black bg-amber-400 px-2.5 py-1 text-[11px] font-black text-black shadow-[0_3px_0_#000000] hover:bg-amber-300 active:translate-y-0.5 transition"
          title="Clan War Leaderboard"
        >
          <Trophy className="h-3.5 w-3.5 text-amber-950" />
          Clan War
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1 rounded-xl border-2 border-black bg-white/95 px-2 py-1 text-[11px] font-black text-red-700 shadow-[0_3px_0_#000000] hover:bg-red-50 active:translate-y-0.5 transition"
          title="Sign Out"
        >
          <LogOut className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
