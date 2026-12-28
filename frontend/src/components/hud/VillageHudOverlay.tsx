import React from 'react';
import { Sparkles, X } from 'lucide-react';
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

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Row: Player Badge (Left) + Resource Bars & Controls (Right) */}
      <div className="flex items-start justify-between gap-3">
        <PlayerBadgeHUD username={username} onBackLanding={onBackLanding} />

        {banner && (
          <div className="pointer-events-auto hidden md:flex items-center gap-2 rounded-2xl border-[3px] border-black bg-amber-300 px-4 py-2 text-xs font-black text-black shadow-[0_5px_0_#000000]">
            <Sparkles className="h-4 w-4 text-orange-700" />
            <span>{banner}</span>
            <button
              type="button"
              onClick={clearUpgradeBanner}
              className="rounded-lg border border-black/30 p-0.5 hover:bg-black/10"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <ResourceBarHUD
          languages={languages}
          selectedLanguage={selectedLanguage}
          onLanguageChange={onLanguageChange}
          onOpenLeaderboard={onOpenLeaderboard}
          onLogout={onLogout}
        />
      </div>

      {/* Bottom Row: ATTACK! (Left) + Contextual Building Action Bar (Center) + SHOP/BOOKS (Right) */}
      <div className="flex items-end justify-between gap-3">
        <AttackButtonHUD />
        <div className="flex-1 flex justify-center">
          <BuildingActionBar />
        </div>
        <ShopButtonHUD />
      </div>
    </div>
  );
};
