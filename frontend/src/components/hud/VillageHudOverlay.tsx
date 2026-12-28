import React from 'react';
import { BookOpen, Globe2, LogOut, Sparkles, Terminal, X } from 'lucide-react';
import { useVillageStore } from '../../store/useVillageStore';
import type { LanguageOption } from '../../types';
import { AttackButtonHUD } from './AttackButtonHUD';
import { BuildingActionBar } from './BuildingActionBar';
import { PlayerBadgeHUD } from './PlayerBadgeHUD';
import { ResourceBarHUD } from './ResourceBarHUD';
import { ShopButtonHUD } from './ShopButtonHUD';

interface VillageHudOverlayProps {
  username: string;
  languages: LanguageOption[];
  selectedLanguage: string;
  onLanguageChange: (code: string) => void;
  onOpenLeaderboard: () => void;
  onBackLanding: () => void;
  onLogout: () => void;
}

export const VillageHudOverlay: React.FC<VillageHudOverlayProps> = ({
  username,
  languages,
  selectedLanguage,
  onLanguageChange,
  onOpenLeaderboard,
  onBackLanding,
  onLogout,
}) => {
  const banner = useVillageStore((s) => s.townHallUpgradeBanner);
  const clearUpgradeBanner = useVillageStore((s) => s.clearUpgradeBanner);
  const openModal = useVillageStore((s) => s.openModal);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Bar: Profile (Left) | Compact Utility Bar (Center, clears walls & +55 bubble) | Resource Bars (Right) */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <PlayerBadgeHUD username={username} onBackLanding={onBackLanding} />

        {/* Compact Top-Center Utility Bar + Banner */}
        <div className="pointer-events-auto flex flex-col items-center gap-1.5">
          <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border-[2.5px] border-black bg-slate-950/80 px-2.5 py-1.5 shadow-[0_4px_0_#090d16] backdrop-blur-sm">
            <button
              type="button"
              onClick={() => openModal('SHOP', 'DISCOVERY')}
              className="coc-bevel inline-flex items-center gap-1 rounded-xl bg-gradient-to-b from-sky-400 to-blue-600 px-3 py-1 hover:brightness-110 active:translate-y-0.5 transition"
            >
              <BookOpen className="h-3.5 w-3.5 text-white" />
              <span className="coc-text-sm text-xs">Book Search</span>
            </button>

            <button
              type="button"
              onClick={() => openModal('CODE_CONSOLE')}
              className="coc-bevel inline-flex items-center gap-1 rounded-xl bg-gradient-to-b from-teal-400 to-emerald-600 px-3 py-1 hover:brightness-110 active:translate-y-0.5 transition"
            >
              <Terminal className="h-3.5 w-3.5 text-white" />
              <span className="coc-text-sm text-xs">Code Lab</span>
            </button>

            <label className="coc-bevel flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-slate-700 to-slate-900 px-2.5 py-1 cursor-pointer hover:brightness-110">
              <Globe2 className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
              <select
                aria-label="Select Indian Language"
                value={selectedLanguage}
                onChange={(e) => onLanguageChange(e.target.value)}
                className="bg-transparent text-xs font-extrabold text-white focus:outline-none cursor-pointer [&>option]:text-black"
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
              onClick={onLogout}
              className="coc-bevel flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-b from-rose-500 to-red-700 text-white hover:brightness-110 active:translate-y-0.5 transition"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>

          {banner && (
            <div className="coc-bevel hidden md:flex items-center gap-2 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 px-4 py-1.5 text-xs">
              <Sparkles className="h-3.5 w-3.5 text-orange-800" />
              <span className="coc-text-sm text-xs">{banner}</span>
              <button
                type="button"
                onClick={clearUpgradeBanner}
                className="rounded-lg border border-black/30 p-0.5 hover:bg-black/10"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5 text-black" />
              </button>
            </div>
          )}
        </div>

        <ResourceBarHUD />
      </div>

      {/* Bottom Row: Clan War + ATTACK! (Left) | Building Action Bar (Center, only when clicked) | SHOP/BOOKS (Right) */}
      <div className="flex items-end justify-between gap-3">
        <AttackButtonHUD onOpenLeaderboard={onOpenLeaderboard} />
        <div className="flex-1 flex justify-center">
          <BuildingActionBar />
        </div>
        <ShopButtonHUD />
      </div>
    </div>
  );
};
