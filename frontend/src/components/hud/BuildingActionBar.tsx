import React from 'react';
import { ArrowUpCircle, Coins, Info, Lock, Star } from 'lucide-react';
import { useVillageStore } from '../../store/useVillageStore';

export const BuildingActionBar: React.FC = () => {
  const selectedId = useVillageStore((s) => s.selectedBuildingId);
  const buildings = useVillageStore((s) => s.buildings);
  const openModal = useVillageStore((s) => s.openModal);

  const building = buildings.find((b) => b.id === selectedId);
  if (!building) return null;

  const isLocked = building.level === 0;
  const canCollect = building.level > 0 && building.pendingCollectAmount > 0;

  return (
    <div className="pointer-events-auto flex flex-col items-center gap-2 rounded-3xl border-[3px] border-black bg-slate-900/95 px-5 py-3 text-white shadow-[0_8px_0_#000000] backdrop-blur-md">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-center gap-2.5 text-center">
        <span className="text-sm font-black tracking-tight text-white">{building.name}</span>
        <span className="rounded-full border border-amber-400 bg-amber-500/20 px-2 py-0.5 text-[10px] font-black text-amber-300">
          {isLocked ? 'Locked (Fog)' : `Lv ${building.level}`}
        </span>
        <div className="flex items-center gap-0.5">
          {[1, 2, 3].map((n) => (
            <Star
              key={n}
              className={`h-3.5 w-3.5 ${
                n <= building.starsEarned
                  ? 'fill-amber-400 text-amber-400'
                  : 'fill-slate-700 text-slate-600'
              }`}
            />
          ))}
        </div>
      </div>

      <p className="text-[11px] font-semibold text-slate-300 max-w-md text-center truncate">
        {building.chapterTitle}
      </p>

      {/* Tactile CoC Buttons */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => openModal('INFO')}
          className="inline-flex items-center gap-1.5 rounded-xl border-2 border-black bg-gradient-to-b from-sky-400 to-blue-600 px-3.5 py-2 text-xs font-black text-white shadow-[0_3px_0_#000000] hover:brightness-110 active:translate-y-0.5"
        >
          <Info className="h-3.5 w-3.5" />
          Info
        </button>

        <button
          type="button"
          disabled={isLocked}
          onClick={() => openModal('COLLECT')}
          className="relative inline-flex items-center gap-1.5 rounded-xl border-2 border-black bg-gradient-to-b from-amber-300 to-amber-500 px-3.5 py-2 text-xs font-black text-black shadow-[0_3px_0_#000000] hover:brightness-105 active:translate-y-0.5 disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <Coins className="h-3.5 w-3.5" />
          Collect
          {canCollect && (
            <span className="ml-0.5 rounded-full bg-red-600 px-1.5 py-0.5 text-[9px] font-black text-white">
              +{building.pendingCollectAmount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => openModal('UPGRADE')}
          className="inline-flex items-center gap-1.5 rounded-xl border-2 border-black bg-gradient-to-b from-emerald-400 to-green-600 px-3.5 py-2 text-xs font-black text-white shadow-[0_3px_0_#000000] hover:brightness-110 active:translate-y-0.5"
        >
          {isLocked ? <Lock className="h-3.5 w-3.5" /> : <ArrowUpCircle className="h-3.5 w-3.5" />}
          {building.type === 'TOWN_HALL' ? 'Upgrade TH' : 'Upgrade / Solve'}
        </button>
      </div>
    </div>
  );
};
