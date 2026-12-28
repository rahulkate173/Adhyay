import React from 'react';
import { Swords } from 'lucide-react';
import { useVillageStore } from '../../store/useVillageStore';

export const AttackButtonHUD: React.FC = () => {
  const startRaidForBuilding = useVillageStore((s) => s.startRaidForBuilding);

  return (
    <button
      type="button"
      onClick={() => startRaidForBuilding()}
      className="pointer-events-auto group flex flex-col items-center justify-center rounded-3xl border-[4px] border-black bg-gradient-to-b from-orange-500 via-red-600 to-red-700 px-6 py-3.5 text-white shadow-[0_8px_0_#000000] transition hover:brightness-110 active:translate-y-1 active:shadow-[0_4px_0_#000000]"
    >
      <Swords className="h-8 w-8 text-amber-200 drop-shadow-[0_2px_0_#000000] transition-transform group-hover:scale-110" />
      <span className="mt-0.5 text-base font-black tracking-wider uppercase drop-shadow-[0_2px_0_#000000]">
        ATTACK!
      </span>
      <span className="text-[10px] font-extrabold text-amber-200">Voice Raid</span>
    </button>
  );
};
