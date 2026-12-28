import React, { useState } from 'react';
import { Html } from '@react-three/drei';
import { Coins, Sparkles } from 'lucide-react';
import { playSfx } from '../../utils/audio';

interface CollectBubbleProps {
  buildingId: string;
  amount: number;
  heightOffset: number;
  variant: 'GOLD' | 'ELIXIR';
  onCollect: (buildingId: string) => void;
}

export const CollectBubble: React.FC<CollectBubbleProps> = ({
  buildingId,
  amount,
  heightOffset,
  variant,
  onCollect,
}) => {
  const [popping, setPopping] = useState(false);
  const isGold = variant === 'GOLD';

  const handleTap = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    playSfx('collect');
    setPopping(true);
    window.setTimeout(() => {
      setPopping(false);
      onCollect(buildingId);
    }, 160);
  };

  return (
    <Html position={[0, heightOffset, 0]} center zIndexRange={[10, 0]}>
      <button
        type="button"
        onClick={handleTap}
        className={`relative flex flex-col items-center transition-transform duration-150 ${
          popping ? 'scale-125 opacity-70' : 'hover:scale-110 active:translate-y-0.5 animate-bounce'
        }`}
        title="Tap for 15s voice recall & collect resources!"
      >
        <div
          className={`flex items-center gap-1 rounded-xl border-[2.5px] border-black bg-gradient-to-b from-white via-amber-50 to-amber-100 px-2.5 py-1 shadow-[0_3px_0_#090d16]`}
        >
          <span
            className={`flex h-4 w-4 items-center justify-center rounded-full border border-black ${
              isGold ? 'bg-amber-400 text-amber-950' : 'bg-fuchsia-500 text-white'
            }`}
          >
            {isGold ? <Coins className="h-2.5 w-2.5" /> : <Sparkles className="h-2.5 w-2.5" />}
          </span>
          <span className="coc-text-sm text-[11px]">+{amount}</span>
        </div>
        {/* Speech Bubble Pointer */}
        <div className="h-2 w-2 -mt-1 rotate-45 border-r-[2.5px] border-b-[2.5px] border-black bg-amber-100" />
      </button>
    </Html>
  );
};
