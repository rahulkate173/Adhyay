import React from 'react';
import { Shield, Swords } from 'lucide-react';
import { useVillageStore } from '../../store/useVillageStore';
import { playSfx } from '../../utils/audio';

interface AttackButtonHUDProps {
  onOpenLeaderboard: () => void;
}

export const AttackButtonHUD: React.FC<AttackButtonHUDProps> = ({ onOpenLeaderboard }) => {
  const startRaidForBuilding = useVillageStore((s) => s.startRaidForBuilding);

  return (
    <div className="pointer-events-auto flex flex-col items-start gap-2">
      {/* Compact Blue/Steel Clan War Shield Button Above Attack */}
      <button
        type="button"
        onClick={onOpenLeaderboard}
        className="coc-bevel inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-sky-400 via-blue-600 to-slate-800 px-3.5 py-2 hover:brightness-110 active:translate-y-0.5 transition"
      >
        <Shield className="h-4 w-4 fill-amber-300 text-amber-100" />
        <span className="coc-text-sm text-xs">Clan War</span>
      </button>

      {/* Large Chunky Orange-Red CoC ATTACK! Button */}
      <button
        type="button"
        onClick={() => {
          playSfx('raid_horn');
          startRaidForBuilding();
        }}
        className="coc-bevel-lg group flex flex-col items-center justify-center rounded-3xl bg-gradient-to-b from-orange-400 via-orange-600 to-red-700 px-6 py-3.5 hover:brightness-110 active:translate-y-1 transition"
      >
        <Swords className="h-9 w-9 text-amber-100 drop-shadow-[0_2px_0_#090d16] transition-transform group-hover:scale-110" />
        <span className="coc-text mt-0.5 text-xl tracking-wide uppercase">ATTACK!</span>
        <span className="coc-text-sm text-[11px] text-amber-200">Voice Raid</span>
      </button>
    </div>
  );
};
