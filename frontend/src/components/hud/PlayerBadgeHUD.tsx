import React from 'react';
import { Flame, Hammer, Home, Shield, ShieldCheck } from 'lucide-react';
import { useVillageStore } from '../../store/useVillageStore';

interface PlayerBadgeHUDProps {
  username: string;
  onBackLanding: () => void;
}

export const PlayerBadgeHUD: React.FC<PlayerBadgeHUDProps> = ({ username, onBackLanding }) => {
  const townHallLevel = useVillageStore((s) => s.townHallLevel);
  const wallet = useVillageStore((s) => s.wallet);
  const buildings = useVillageStore((s) => s.buildings);

  const playerLevel = Math.max(1, Math.floor(wallet.goldXP / 250) + 1);
  const levelProgressPct = Math.round(((wallet.goldXP % 250) / 250) * 100);
  const activeBuilders = buildings.filter((b) => b.level > 0).length;

  return (
    <div className="pointer-events-auto flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-3 rounded-2xl border-[3px] border-black bg-gradient-to-b from-slate-800 to-slate-950 px-3.5 py-2.5 text-white shadow-[0_6px_0_#000000]">
        {/* Blue CoC Level Shield */}
        <div className="relative flex h-12 w-11 shrink-0 items-center justify-center">
          <Shield className="h-12 w-11 fill-sky-500 text-amber-300 stroke-[2.2]" />
          <span className="absolute text-sm font-black text-white drop-shadow-[0_2px_0_#000000]">
            {playerLevel}
          </span>
        </div>

        <div className="min-w-[160px] space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-black tracking-tight text-white truncate max-w-[125px]">
              {username}
            </span>
            <span className="inline-flex items-center gap-0.5 rounded-full border border-orange-400 bg-orange-600 px-2 py-0.5 text-[10px] font-black text-white">
              <Flame className="h-3 w-3 fill-amber-300 text-amber-200" />
              {wallet.streakDays}d
            </span>
          </div>

          <div className="h-3 w-full overflow-hidden rounded-full border-2 border-black bg-slate-900">
            <div
              className="h-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-500"
              style={{ width: `${Math.max(10, levelProgressPct)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] font-black text-amber-300">
            <span>Town Hall Lv {townHallLevel}</span>
            <span className="text-slate-200">{wallet.goldXP % 250}/250 XP</span>
          </div>
        </div>
      </div>

      {/* CoC Builders & Shield Status Pills */}
      <div className="hidden lg:flex items-center gap-2">
        <div className="flex items-center gap-1.5 rounded-2xl border-[3px] border-black bg-gradient-to-b from-slate-800 to-slate-950 px-3 py-2 text-xs font-black text-white shadow-[0_5px_0_#000000]">
          <Hammer className="h-4 w-4 text-amber-400" />
          <span>{activeBuilders} Built</span>
        </div>
        <div className="flex items-center gap-1.5 rounded-2xl border-[3px] border-black bg-gradient-to-b from-slate-800 to-slate-950 px-3 py-2 text-xs font-black text-white shadow-[0_5px_0_#000000]">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <span>Sarvam Shield</span>
        </div>
      </div>

      <button
        type="button"
        onClick={onBackLanding}
        className="inline-flex items-center gap-1.5 rounded-2xl border-[3px] border-black bg-white px-3 py-2 text-xs font-black text-black shadow-[0_5px_0_#000000] hover:bg-amber-100 active:translate-y-0.5"
        title="View Landing Page"
      >
        <Home className="h-4 w-4 text-orange-600" />
        Home
      </button>
    </div>
  );
};
