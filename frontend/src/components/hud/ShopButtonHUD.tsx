import React from 'react';
import { BookPlus, ShoppingBag } from 'lucide-react';
import { useVillageStore } from '../../store/useVillageStore';

export const ShopButtonHUD: React.FC = () => {
  const openModal = useVillageStore((s) => s.openModal);
  const bookCount = useVillageStore((s) => Object.keys(s.books).length);

  return (
    <button
      type="button"
      onClick={() => openModal('SHOP', 'BUILDER')}
      className="pointer-events-auto group flex flex-col items-center justify-center rounded-3xl border-[4px] border-black bg-gradient-to-b from-sky-400 via-blue-600 to-indigo-700 px-5 py-3.5 text-white shadow-[0_8px_0_#000000] transition hover:brightness-110 active:translate-y-1 active:shadow-[0_4px_0_#000000]"
    >
      <div className="relative">
        <ShoppingBag className="h-7 w-7 text-white drop-shadow-[0_2px_0_#000000] transition-transform group-hover:scale-110" />
        <BookPlus className="h-3.5 w-3.5 text-amber-300 absolute -top-1 -right-2" />
      </div>
      <span className="mt-0.5 text-sm font-black tracking-wide uppercase drop-shadow-[0_2px_0_#000000]">
        SHOP / BOOKS
      </span>
      <span className="text-[10px] font-extrabold text-sky-100">{bookCount} Books Built</span>
    </button>
  );
};
