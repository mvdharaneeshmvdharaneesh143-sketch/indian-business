import React from 'react';
import { Bot, Lock, WifiOff, Crown } from 'lucide-react';
import {
  formatINR,
  getCurrentPlayer,
  getPlayerNetWorth,
  getPlayerPropertyCount,
} from '../shared/engine';
import { GameState } from '../shared/types';

interface PlayerDashboardProps {
  state: GameState;
  localPlayerId: string;
}

export const PlayerDashboard: React.FC<PlayerDashboardProps> = ({ state, localPlayerId }) => {
  const current = getCurrentPlayer(state);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300/90">
          Players ({state.players.filter((p) => !p.bankrupt).length}/{state.players.length})
        </h2>
        <span className="text-[11px] text-stone-400">Turn #{state.turnNumber}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
        {state.players.map((p) => {
          const isTurn = current?.id === p.id && state.phase !== 'GAME_OVER';
          const isMe = p.id === localPlayerId;
          const propCount = getPlayerPropertyCount(state, p.id);
          const netWorth = getPlayerNetWorth(state, p.id);

          return (
            <div
              key={p.id}
              className={`rounded-xl px-3 py-2.5 border transition-all ${
                p.bankrupt
                  ? 'bg-black/25 border-white/5 opacity-45 grayscale'
                  : isTurn
                  ? 'bg-gradient-to-r from-amber-500/20 to-emerald-900/50 border-amber-400/80 shadow-[0_0_16px_rgba(245,158,11,0.25)]'
                  : 'bg-black/30 border-white/10 hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-base shrink-0 border-2 shadow ${
                      isTurn ? 'pulse-gold border-amber-300' : 'border-white/30'
                    }`}
                    style={{ backgroundColor: p.tokenColor }}
                  >
                    {p.tokenSymbol}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-sm text-white truncate">
                        {p.name}
                      </span>
                      {isMe && state.mode === 'multiplayer' && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-600/70 text-white font-bold uppercase">
                          You
                        </span>
                      )}
                      {p.isHost && <Crown className="w-3 h-3 text-amber-400 shrink-0" />}
                      {p.isBot && (
                        <span className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.5 rounded bg-sky-500/25 text-sky-200 border border-sky-400/30 font-semibold uppercase">
                          <Bot className="w-2.5 h-2.5" />
                          {p.botDifficulty[0]}
                        </span>
                      )}
                      {!p.connected && !p.isBot && (
                        <span title="Disconnected" className="shrink-0">
                          <WifiOff className="w-3 h-3 text-rose-400" />
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-stone-400">
                      <span>{propCount} deeds</span>
                      <span>•</span>
                      <span>Net {formatINR(netWorth)}</span>
                      {p.getOutOfJailCards > 0 && (
                        <span className="text-amber-300 font-semibold">🎫×{p.getOutOfJailCards}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className={`font-extrabold text-sm ${
                      p.bankrupt ? 'text-rose-400' : 'text-emerald-300'
                    }`}
                  >
                    {p.bankrupt ? 'BANKRUPT' : formatINR(p.cash)}
                  </div>
                  {p.inJail && !p.bankrupt && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-300">
                      <Lock className="w-2.5 h-2.5" />
                      JAIL ({p.jailTurns}/3)
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
