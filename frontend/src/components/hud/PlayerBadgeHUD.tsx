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
      {/* Blue CoC Star/Shield Badge + Dark Semi-Transparent XP Bar */}
      <div className="relative flex items-center pl-4">
        <div className="relative z-10 -mr-4 flex h-14 w-12 shrink-0 items-center justify-center drop-shadow-[0_4px_0_#090d16]">
          <Shield className="h-13 w-12 fill-sky-500 text-sky-200 stroke-[2.2]" />
          <span className="coc-text absolute text-lg">{playerLevel}</span>
        </div>

        <div className="rounded-r-2xl rounded-l-xl border-[2.5px] border-black bg-slate-950/85 pl-6 pr-3.5 py-2 shadow-[0_4px_0_#090d16] backdrop-blur-sm min-w-[175px] space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="coc-text-sm text-sm truncate max-w-[110px]">{username}</span>
            <span className="inline-flex items-center gap-0.5 rounded-full border border-black bg-gradient-to-b from-orange-400 to-red-600 px-2 py-0.5 text-[10px] font-black text-white shadow">
              <Flame className="h-3 w-3 fill-amber-300 text-amber-200" />
              {wallet.streakDays}d
            </span>
          </div>

          <div className="relative h-3.5 w-full overflow-hidden rounded-full border-2 border-black bg-slate-900">
            <div
              className="h-full bg-gradient-to-r from-sky-400 via-cyan-300 to-sky-400 transition-all duration-500"
              style={{ width: `${Math.max(12, levelProgressPct)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] font-black">
            <span className="text-amber-300 drop-shadow-[0_1px_0_#000]">TH Lv {townHallLevel}</span>
            <span className="coc-text-sm text-[10px]">{wallet.goldXP % 250}/250 XP</span>
          </div>
        </div>
      </div>

      {/* CoC Pill Status Counters + Glossy Beveled Home Button */}
      <div className="hidden xl:flex items-center gap-1.5">
        <div className="flex items-center gap-1.5 rounded-full border-[2.5px] border-black bg-slate-950/85 px-3 py-1.5 shadow-[0_4px_0_#090d16]">
          <Hammer className="h-3.5 w-3.5 text-amber-400" />
          <span className="coc-text-sm text-[11px]">{activeBuilders} Built</span>
        </div>

        <div className="flex items-center gap-1.5 rounded-full border-[2.5px] border-black bg-slate-950/85 px-3 py-1.5 shadow-[0_4px_0_#090d16]">
          <ShieldCheck className="h-3.5 w-3.5 text-slate-200" />
          <span className="coc-text-sm text-[11px]">Shield</span>
        </div>
      </div>

      <button
        type="button"
        onClick={onBackLanding}
        className="coc-bevel flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-white hover:brightness-110 active:translate-y-0.5 transition"
        title="Home / Landing Page"
        aria-label="Home"
      >
        <Home className="h-5 w-5 text-white drop-shadow-[0_1.5px_0_#090d16]" />
      </button>
    </div>
  );
};
