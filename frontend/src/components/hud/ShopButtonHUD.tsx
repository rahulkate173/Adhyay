import React from 'react';
import { BookPlus } from 'lucide-react';
import { useVillageStore } from '../../store/useVillageStore';

export const ShopButtonHUD: React.FC = () => {
  const openModal = useVillageStore((s) => s.openModal);
  const bookCount = useVillageStore((s) => Object.keys(s.books).length);

  return (
    <button
      type="button"
      onClick={() => openModal('SHOP', 'BUILDER')}
      className="coc-bevel-lg pointer-events-auto relative group flex flex-col items-center justify-center rounded-3xl bg-gradient-to-b from-yellow-300 via-amber-500 to-orange-600 px-5 py-3.5 hover:brightness-110 active:translate-y-1 transition"
    >
      {/* Red Notification Badge */}
      <span className="coc-text-sm absolute -top-2.5 -right-2 flex h-7 min-w-[28px] items-center justify-center rounded-full border-2 border-black bg-gradient-to-b from-red-500 to-red-700 px-1.5 text-xs shadow-[0_2px_0_#090d16]">
        {bookCount}
      </span>

      <BookPlus className="h-9 w-9 text-amber-950 drop-shadow-[0_1.5px_0_rgba(255,255,255,0.65)] transition-transform group-hover:scale-110" />
      <span className="coc-text mt-0.5 text-base tracking-wide uppercase">SHOP / BOOKS</span>
      <span className="coc-text-sm text-[10px]">{bookCount} Books Built</span>
    </button>
  );
};
