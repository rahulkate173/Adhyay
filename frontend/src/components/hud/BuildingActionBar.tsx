import React from 'react';
import { ArrowUpCircle, Coins, Info, Lock, Star, Swords, Terminal } from 'lucide-react';
import { useVillageStore } from '../../store/useVillageStore';
import { playSfx } from '../../utils/audio';

export const BuildingActionBar: React.FC = () => {
  const selectedId = useVillageStore((s) => s.selectedBuildingId);
  const buildings = useVillageStore((s) => s.buildings);
  const openModal = useVillageStore((s) => s.openModal);
  const startRaidForBuilding = useVillageStore((s) => s.startRaidForBuilding);

  // Appears ONLY when a building is explicitly clicked
  const building = buildings.find((b) => b.id === selectedId);
  if (!building) return null;

  const isLocked = building.level === 0;
  const canCollect = building.level > 0 && building.pendingCollectAmount > 0;
  const costLabel =
    building.type === 'TOWN_HALL'
      ? `${building.level * 120} XP`
      : isLocked
      ? '80 XP'
      : building.level === 1
      ? '90 XP'
      : building.level === 2
      ? '140 XP'
      : 'MAX';

  return (
    <div className="pointer-events-auto flex flex-col items-center gap-2.5">
      {/* Centered Floating CoC Title Banner Above Buttons */}
      <div className="flex flex-col items-center rounded-2xl border-[2.5px] border-black bg-slate-950/90 px-5 py-2 shadow-[0_4px_0_#090d16] backdrop-blur-sm text-center">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="coc-text text-base">{building.name}</span>
          <span className="coc-text-sm rounded-full border border-black bg-amber-500 px-2 py-0.5 text-[10px]">
            {isLocked ? 'Locked Fog' : `Level ${building.level}`}
          </span>
          <div className="flex items-center gap-0.5">
            {[1, 2, 3].map((n) => (
              <Star
                key={n}
                className={`h-4 w-4 ${
                  n <= building.starsEarned
                    ? 'fill-amber-400 text-amber-300'
                    : 'fill-slate-700 text-slate-600'
                }`}
              />
            ))}
          </div>
        </div>
        <p className="text-[11px] font-bold text-slate-200 max-w-md truncate mt-0.5">
          {building.chapterTitle}
        </p>
      </div>

      {/* Row of Square Beveled CoC Option Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {/* 1. Info */}
        <button
          type="button"
          onClick={() => openModal('INFO')}
          className="coc-bevel flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-2xl bg-gradient-to-b from-sky-400 via-blue-500 to-blue-700 hover:brightness-110 active:translate-y-0.5 transition"
        >
          <Info className="h-7 w-7 text-white drop-shadow-[0_2px_0_#090d16]" />
          <span className="coc-text-sm text-[11px]">Info</span>
        </button>

        {/* 2. Collect +XP */}
        <button
          type="button"
          disabled={isLocked}
          onClick={() => openModal('COLLECT')}
          className="coc-bevel relative flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-2xl bg-gradient-to-b from-yellow-300 via-amber-400 to-amber-600 hover:brightness-110 active:translate-y-0.5 disabled:opacity-45 disabled:cursor-not-allowed transition"
        >
          {canCollect && (
            <span className="coc-text-sm absolute -top-2 -right-2 rounded-full border-2 border-black bg-emerald-500 px-1.5 py-0.5 text-[10px]">
              +{building.pendingCollectAmount}
            </span>
          )}
          <Coins className="h-7 w-7 text-white drop-shadow-[0_2px_0_#090d16]" />
          <span className="coc-text-sm text-[11px]">Collect</span>
        </button>

        {/* 3. Upgrade */}
        <button
          type="button"
          onClick={() => openModal('UPGRADE')}
          className="coc-bevel relative flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-2xl bg-gradient-to-b from-lime-400 via-green-500 to-emerald-700 hover:brightness-110 active:translate-y-0.5 transition"
        >
          <span className="coc-text-sm absolute -top-2 -right-2 rounded-full border-2 border-black bg-amber-400 px-1.5 py-0.5 text-[9px]">
            {costLabel}
          </span>
          {isLocked ? (
            <Lock className="h-7 w-7 text-white drop-shadow-[0_2px_0_#090d16]" />
          ) : (
            <ArrowUpCircle className="h-7 w-7 text-white drop-shadow-[0_2px_0_#090d16]" />
          )}
          <span className="coc-text-sm text-[11px]">
            {building.type === 'TOWN_HALL' ? 'Upgrade TH' : 'Upgrade'}
          </span>
        </button>

        {/* 4. Code Console */}
        <button
          type="button"
          onClick={() => openModal('CODE_CONSOLE')}
          className="coc-bevel flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-2xl bg-gradient-to-b from-purple-400 via-violet-600 to-indigo-800 hover:brightness-110 active:translate-y-0.5 transition"
        >
          <Terminal className="h-7 w-7 text-teal-200 drop-shadow-[0_2px_0_#090d16]" />
          <span className="coc-text-sm text-[11px] leading-tight text-center">Code Lab</span>
        </button>

        {/* 5. Demon Interview */}
        {!isLocked && building.type !== 'TOWN_HALL' && (
          <button
            type="button"
            onClick={() => {
              playSfx('raid_horn');
              startRaidForBuilding(building.id);
            }}
            className="coc-bevel flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-2xl bg-gradient-to-b from-orange-400 via-red-500 to-red-700 hover:brightness-110 active:translate-y-0.5 transition"
          >
            <Swords className="h-7 w-7 text-amber-100 drop-shadow-[0_2px_0_#090d16]" />
            <span className="coc-text-sm text-[10px] leading-tight text-center">Demon Boss</span>
          </button>
        )}
      </div>
    </div>
  );
};
