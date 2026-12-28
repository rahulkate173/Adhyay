import React from 'react';
import { Flame, Shield } from 'lucide-react';
import { useVillageStore } from '../../store/useVillageStore';

interface PlayerBadgeHUDProps {
  username: string;
}

export const PlayerBadgeHUD: React.FC<PlayerBadgeHUDProps> = ({ username }) => {
  const townHallLevel = useVillageStore((s) => s.townHallLevel);
  const wallet = useVillageStore((s) => s.wallet);

  const playerLevel = Math.max(1, Math.floor(wallet.goldXP / 250) + 1);
  const levelProgressPct = Math.round(((wallet.goldXP % 250) / 250) * 100);

  return (
    <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border-[3px] border-black bg-gradient-to-b from-slate-800 to-slate-950 px-3 py-2 text-white shadow-[0_6px_0_#000000]">
      {/* Blue CoC Level Shield */}
      <div className="relative flex h-12 w-11 shrink-0 items-center justify-center">
        <Shield className="h-12 w-11 fill-sky-500 text-amber-300 stroke-[2.2]" />
        <span className="absolute text-sm font-black text-white drop-shadow-[0_2px_0_#000000]">
          {playerLevel}
        </span>
      </div>

      <div className="min-w-[140px] space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-black tracking-tight text-white drop-shadow-[0_1px_0_#000000] truncate max-w-[115px]">
            {username}
          </span>
          <span className="inline-flex items-center gap-0.5 rounded-full border border-orange-400 bg-orange-600/90 px-1.5 py-0.5 text-[10px] font-black text-white">
            <Flame className="h-3 w-3 fill-amber-300 text-amber-200" />
            {wallet.streakDays}d
          </span>
        </div>

        {/* XP Bar */}
        <div className="h-2.5 w-full overflow-hidden rounded-full border border-black bg-slate-900">
          <div
            className="h-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-500"
            style={{ width: `${Math.max(8, levelProgressPct)}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-[10px] font-extrabold text-amber-300">
          <span>TH Lv {townHallLevel}</span>
          <span className="text-slate-300">{wallet.goldXP % 250}/250 XP</span>
        </div>
      </div>
    </div>
  );
};
