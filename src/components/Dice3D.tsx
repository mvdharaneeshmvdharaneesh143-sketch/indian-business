import React from 'react';

const PIP_MAP: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

interface DieProps {
  value: number;
  rolling: boolean;
}

const SingleDie: React.FC<DieProps> = ({ value, rolling }) => {
  const pips = PIP_MAP[value] || PIP_MAP[1];
  return (
    <div
      className={`relative h-11 w-11 sm:h-13 sm:w-13 rounded-xl bg-gradient-to-br from-white via-stone-50 to-stone-200 border border-stone-300 shadow-[0_6px_0_#b6aea0,0_10px_20px_rgba(0,0,0,0.35)] p-1.5 sm:p-2 grid grid-cols-3 grid-rows-3 gap-0.5 select-none ${
        rolling ? 'dice-rolling' : ''
      }`}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-center">
          {pips.includes(idx) && (
            <span className="h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full bg-gradient-to-br from-stone-900 to-stone-700 shadow-inner" />
          )}
        </div>
      ))}
    </div>
  );
};

interface Dice3DProps {
  dice: [number, number] | null;
  rolling: boolean;
}

export const Dice3D: React.FC<Dice3DProps> = ({ dice, rolling }) => {
  const [d1, d2] = dice || [1, 1];
  return (
    <div className="flex items-center justify-center gap-3">
      <SingleDie value={d1} rolling={rolling} />
      <SingleDie value={d2} rolling={rolling} />
    </div>
  );
};
