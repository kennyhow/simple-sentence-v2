'use client';

import { useEffect, useState } from 'react';

type BunnyState = 'idle' | 'hop' | 'eat' | 'celebrate' | 'sleep';

interface Props {
  state: BunnyState;
  message?: string | null;
  size?: number;
}

const BUNNY_FACES: Record<BunnyState, string> = {
  idle: '🐰',
  hop: '🐇',
  eat: '🐰',
  celebrate: '🐰',
  sleep: '🐰',
};

const ANIMATIONS: Record<BunnyState, string> = {
  idle: '',
  hop: 'animate-bounce',
  eat: 'animate-pulse',
  celebrate: 'animate-bounce',
  sleep: 'animate-pulse',
};

export function BunnyMascot({ state, message, size = 40 }: Props) {
  const [showMessage, setShowMessage] = useState(false);

  useEffect(() => {
    if (message) {
      setShowMessage(true);
      const t = setTimeout(() => setShowMessage(false), 3000);
      return () => clearTimeout(t);
    }
  }, [message]);

  return (
    <div className="relative inline-flex flex-col items-center">
      {/* Speech bubble */}
      {showMessage && message && (
        <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-white border-2 border-[#FFB347] rounded-xl px-3 py-1 text-xs font-medium text-[#8B4513] whitespace-nowrap shadow-md z-10">
          {message}
          <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white border-r-2 border-b-2 border-[#FFB347] rotate-45" />
        </div>
      )}

      {/* Bunny */}
      <div
        className={`${ANIMATIONS[state]} cursor-pointer select-none`}
        style={{ fontSize: size }}
        title="Tap me!"
      >
        {state === 'sleep' ? '😴' : BUNNY_FACES[state]}
      </div>

      {/* Zzz for sleep */}
      {state === 'sleep' && (
        <div className="text-xs text-[#A0522D] animate-pulse mt-1">zzz...</div>
      )}
    </div>
  );
}
