import React from 'react';
import { Html } from '@react-three/drei';
import { Coins, Sparkles } from 'lucide-react';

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
  const isGold = variant === 'GOLD';

  return (
    <Html position={[0, heightOffset, 0]} center distanceFactor={14} zIndexRange={[20, 0]}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onCollect(buildingId);
        }}
        className={`group flex items-center gap-1 rounded-full border-2 border-black px-2.5 py-1 text-[11px] font-black shadow-[0_4px_0_#000000] transition-transform hover:scale-110 active:translate-y-0.5 animate-bounce ${
          isGold
            ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-black'
            : 'bg-gradient-to-b from-fuchsia-400 to-purple-600 text-white'
        }`}
        title="Tap for 15s voice recall & collect resources!"
      >
        {isGold ? (
          <Coins className="h-3.5 w-3.5 shrink-0 text-amber-900" />
        ) : (
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-fuchsia-100" />
        )}
        <span>+{amount}</span>
      </button>
    </Html>
  );
};
