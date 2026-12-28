import React, { useEffect } from 'react';
import { Coins, Droplets, Gem } from 'lucide-react';
import { useVillageStore } from '../../store/useVillageStore';

export const ResourceBarHUD: React.FC = () => {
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

  // Scale bars proportionally against active tier capacity so filled colors clearly shine
  const goldCap = Math.max(500, Math.ceil((wallet.goldXP + 1) / 500) * 500);
  const elixirCap = Math.max(250, Math.ceil((wallet.elixirRecall + 1) / 250) * 250);
  const gemsCap = Math.max(15, Math.ceil((wallet.gemsMastery + 1) / 15) * 15);

  const goldPct = Math.min(100, Math.max(28, Math.round((wallet.goldXP / goldCap) * 100)));
  const elixirPct = Math.min(100, Math.max(28, Math.round((wallet.elixirRecall / elixirCap) * 100)));
  const gemsPct = Math.min(100, Math.max(24, Math.round((wallet.gemsMastery / gemsCap) * 100)));

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-2">
      {/* Classic CoC Horizontal Resource Bars with Proportional Glowing Fills */}
      <div className="flex flex-col gap-2 w-56">
        {/* 1. Gold (XP) */}
        <div className="relative flex items-center pl-3">
          <div className="relative z-10 -mr-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-[2.5px] border-black bg-gradient-to-b from-yellow-300 to-amber-500 text-amber-950 shadow-[0_3px_0_#090d16]">
            <Coins className="h-4 w-4" />
          </div>
          <div className="relative h-6 flex-1 overflow-hidden rounded-r-xl border-[2.5px] border-black bg-slate-950/90 shadow-[0_3px_0_#090d16]">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 shadow-[inset_0_2px_0_rgba(255,255,255,0.45)] transition-all duration-500"
              style={{ width: `${goldPct}%` }}
            />
            <span className="coc-text-sm absolute inset-0 flex items-center justify-between pl-4 pr-2.5 text-xs">
              <span className="text-[10px] text-amber-100">XP</span>
              <span>{wallet.goldXP.toLocaleString()}</span>
            </span>
          </div>
        </div>

        {/* 2. Elixir (Recall) */}
        <div className="relative flex items-center pl-3">
          <div className="relative z-10 -mr-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-[2.5px] border-black bg-gradient-to-b from-fuchsia-400 to-purple-600 text-white shadow-[0_3px_0_#090d16]">
            <Droplets className="h-4 w-4" />
          </div>
          <div className="relative h-6 flex-1 overflow-hidden rounded-r-xl border-[2.5px] border-black bg-slate-950/90 shadow-[0_3px_0_#090d16]">
            <div
              className="h-full bg-gradient-to-r from-purple-600 via-fuchsia-500 to-pink-400 shadow-[inset_0_2px_0_rgba(255,255,255,0.45)] transition-all duration-500"
              style={{ width: `${elixirPct}%` }}
            />
            <span className="coc-text-sm absolute inset-0 flex items-center justify-between pl-4 pr-2.5 text-xs">
              <span className="text-[10px] text-fuchsia-100">Recall</span>
              <span>{wallet.elixirRecall.toLocaleString()}</span>
            </span>
          </div>
        </div>

        {/* 3. Gems (Mastery Stars) */}
        <div className="relative flex items-center pl-3">
          <div className="relative z-10 -mr-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg rotate-45 border-[2.5px] border-black bg-gradient-to-b from-emerald-300 to-emerald-600 text-emerald-950 shadow-[0_3px_0_#090d16]">
            <Gem className="h-4 w-4 -rotate-45" />
          </div>
          <div className="relative h-6 flex-1 overflow-hidden rounded-r-xl border-[2.5px] border-black bg-slate-950/90 shadow-[0_3px_0_#090d16]">
            <div
              className="h-full bg-gradient-to-r from-emerald-600 via-emerald-400 to-teal-300 shadow-[inset_0_2px_0_rgba(255,255,255,0.45)] transition-all duration-500"
              style={{ width: `${gemsPct}%` }}
            />
            <span className="coc-text-sm absolute inset-0 flex items-center justify-between pl-4 pr-2.5 text-xs">
              <span className="text-[10px] text-emerald-100">Gems</span>
              <span>{wallet.gemsMastery}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Floating Particle Loot Alerts */}
      {lootParticles.length > 0 && (
        <div className="flex flex-wrap justify-end gap-1">
          {lootParticles.map((p) => (
            <span
              key={p.id}
              className={`coc-text-sm animate-bounce rounded-full border-2 border-black px-2.5 py-0.5 text-[11px] shadow-[0_2px_0_#000000] ${
                p.kind === 'GOLD'
                  ? 'bg-amber-400'
                  : p.kind === 'ELIXIR'
                  ? 'bg-fuchsia-500'
                  : 'bg-emerald-500'
              }`}
            >
              +{p.amount} {p.kind === 'GOLD' ? 'XP' : p.kind === 'ELIXIR' ? 'Recall' : 'Gems'}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
