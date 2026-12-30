import React, { useEffect, useState } from 'react';
import { Gavel, Timer } from 'lucide-react';
import { getTile } from '../shared/board';
import { formatINR, getPlayerById } from '../shared/engine';
import { GameAction, GameState, GROUP_META } from '../shared/types';

interface AuctionModalProps {
  state: GameState;
  actorId: string;
  onAction: (action: GameAction) => void;
}

export const AuctionModal: React.FC<AuctionModalProps> = ({ state, actorId, onAction }) => {
  const auc = state.auction;
  const [now, setNow] = useState(Date.now());
  const [customBid, setCustomBid] = useState('');

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, []);

  if (!auc) return null;

  const tile = getTile(auc.tileId);
  const groupMeta = tile.group ? GROUP_META[tile.group] : null;
  const leader = getPlayerById(state, auc.highestBidderId);
  const actor = getPlayerById(state, actorId);
  const minBid = auc.currentBid === 0 ? auc.startingBid : auc.currentBid + 50;
  const hasPassed = auc.passedPlayerIds.includes(actorId);
  const canBid = actor && !actor.bankrupt && !hasPassed && actor.cash >= minBid;
  const remainingMs = Math.max(0, auc.endsAt - now);
  const remainingSec = Math.ceil(remainingMs / 1000);
  const pct = Math.min(100, (remainingMs / (state.rules.auctionDurationSec * 1000)) * 100);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#162823] border-2 border-amber-500/60 text-stone-100 shadow-2xl overflow-hidden">
        <div
          className="px-5 py-4 text-center relative"
          style={{
            backgroundColor: groupMeta?.color || '#334155',
            color: groupMeta?.text || '#fff',
          }}
        >
          <div className="flex items-center justify-center gap-1.5 text-xs uppercase tracking-widest font-bold opacity-90">
            <Gavel className="w-4 h-4" />
            Live Auction
          </div>
          <h3 className="font-display text-2xl font-extrabold mt-0.5">{tile.name}</h3>
          <div className="text-xs opacity-90">List Price: {formatINR(tile.price ?? 0)}</div>
        </div>

        {/* Countdown bar */}
        <div className="h-1.5 bg-stone-800 w-full">
          <div
            className="h-full bg-gradient-to-r from-amber-500 to-rose-500 transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between bg-black/25 rounded-xl p-3 border border-white/10">
            <div>
              <div className="text-xs text-stone-400">Current Highest Bid</div>
              <div className="text-2xl font-extrabold text-amber-400">
                {auc.currentBid > 0 ? formatINR(auc.currentBid) : 'No bids yet'}
              </div>
              <div className="text-xs text-stone-300 mt-0.5">
                {leader ? (
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: leader.tokenColor }} />
                    {leader.name}
                  </span>
                ) : (
                  `Starts at ${formatINR(auc.startingBid)}`
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 font-bold text-lg">
              <Timer className="w-4 h-4" />
              {remainingSec}s
            </div>
          </div>

          {actor && !actor.bankrupt && (
            <div className="space-y-3">
              <div className="flex justify-between text-xs text-stone-300">
                <span>Bidding as <strong>{actor.name}</strong></span>
                <span>Your Cash: <strong className="text-emerald-400">{formatINR(actor.cash)}</strong></span>
              </div>

              {hasPassed ? (
                <div className="text-center text-sm text-stone-400 py-2 bg-black/20 rounded-xl">
                  You passed this auction. Waiting for others...
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-4 gap-2">
                    {[0, 50, 100, 250].map((inc) => {
                      const amt = minBid + inc;
                      const label = inc === 0 ? formatINR(amt) : `+₹${inc}`;
                      return (
                        <button
                          key={inc}
                          disabled={!canBid || actor.cash < amt}
                          onClick={() => onAction({ type: 'PLACE_BID', amount: amt })}
                          className="rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-35 text-white font-bold text-xs py-2.5 transition cursor-pointer"
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={minBid}
                      max={actor.cash}
                      step={50}
                      placeholder={`Min ${minBid}`}
                      value={customBid}
                      onChange={(e) => setCustomBid(e.target.value)}
                      className="flex-1 rounded-lg bg-black/35 border border-white/15 px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                    <button
                      disabled={!canBid || Number(customBid) < minBid || Number(customBid) > actor.cash}
                      onClick={() => {
                        onAction({ type: 'PLACE_BID', amount: Number(customBid) });
                        setCustomBid('');
                      }}
                      className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-35 text-stone-950 font-bold text-sm transition cursor-pointer"
                    >
                      Bid
                    </button>
                    <button
                      onClick={() => onAction({ type: 'PASS_AUCTION' })}
                      className="px-4 py-2 rounded-lg bg-stone-700 hover:bg-stone-600 text-white font-semibold text-sm transition cursor-pointer"
                    >
                      Pass
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
            {state.players
              .filter((p) => !p.bankrupt)
              .map((p) => {
                const passed = auc.passedPlayerIds.includes(p.id);
                const leading = auc.highestBidderId === p.id;
                return (
                  <span
                    key={p.id}
                    className={`text-[11px] px-2 py-0.5 rounded-full border ${
                      leading
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-bold'
                        : passed
                        ? 'bg-black/20 border-white/5 text-stone-500 line-through'
                        : 'bg-black/25 border-white/15 text-stone-200'
                    }`}
                  >
                    {p.name}
                  </span>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
};
