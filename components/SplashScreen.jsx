import React, { useEffect, useRef } from 'react';
import { Dumbbell } from 'lucide-react';

export function SplashScreen({ onComplete }) {
  // Read the latest callback from a ref so parent re-renders (e.g. a running
  // rest timer) don't restart the countdown and leave the splash stuck.
  const doneRef = useRef(onComplete);
  doneRef.current = onComplete;
  useEffect(() => {
    const id = setTimeout(() => doneRef.current(), 900);
    return () => clearTimeout(id);
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-glow flex items-center justify-center splash-out">
      <div className="flex flex-col items-center gap-5">
        <div className="splash-icon w-[76px] h-[76px] rounded-[24px] bg-lime-400 flex items-center justify-center shadow-[0_0_80px_-10px_rgba(163,230,53,0.6)]">
          <Dumbbell className="w-10 h-10 text-black" strokeWidth={2.4} />
        </div>
        <div className="splash-title font-display text-4xl font-bold uppercase tracking-[0.22em] text-zinc-50">Workout</div>
      </div>
    </div>
  );
}
