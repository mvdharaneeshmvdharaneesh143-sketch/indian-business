import React from 'react';
import {
  ArrowLeftRight,
  Building2,
  Coins,
  Dice5,
  Gavel,
  HandCoins,
  Lock,
  SkipForward,
  Skull,
  Sparkles,
} from 'lucide-react';
import { BOARD_TILES, getTile, getTileGridPosition } from '../shared/board';
import { formatINR, getCurrentPlayer, getPlayerById } from '../shared/engine';
import { BoardTile, GameAction, GameState, GROUP_META } from '../shared/types';
import { Dice3D } from './Dice3D';

interface BoardProps {
  state: GameState;
  actorId: string;
  rolling: boolean;
  selectedTileId: number | null;
  onSelectTile: (tileId: number) => void;
  onAction: (action: GameAction) => void;
  onOpenTrade: () => void;
}

export const Board: React.FC<BoardProps> = ({
  state,
  actorId,
  rolling,
  selectedTileId,
  onSelectTile,
  onAction,
  onOpenTrade,
}) => {
  const current = getCurrentPlayer(state);
  const isMyTurn =
    state.mode === 'multiplayer'
      ? current?.id === actorId
      : !current?.isBot;

  const activePlayerForControls = state.mode === 'multiplayer' ? actorId : current?.id || actorId;
  const pendingTile =
    state.phase === 'ACTION' && state.pendingTileActionId !== null
      ? getTile(state.pendingTileActionId)
      : null;

  const pendingRentOwner = state.pendingRent
    ? getPlayerById(state, state.pendingRent.toPlayerId)
    : null;
  const canCollectRent =
    !!state.pendingRent &&
    (state.mode !== 'multiplayer' || state.pendingRent.toPlayerId === actorId);

  const myDebt =
    state.pendingDebt &&
    (state.mode === 'multiplayer'
      ? state.pendingDebt.playerId === actorId
      : state.pendingDebt.playerId === current?.id)
      ? state.pendingDebt
      : null;

  const renderTile = (tile: BoardTile) => {
    const { row, col, side } = getTileGridPosition(tile.id);
    const prop = state.properties[tile.id];
    const owner = getPlayerById(state, prop?.ownerId);
    const groupMeta = tile.group ? GROUP_META[tile.group] : null;
    const playersHere = state.players.filter((p) => !p.bankrupt && p.position === tile.id);
    const isSelected = selectedTileId === tile.id;

    // Corner styling
    if (side === 'corner') {
      return (
        <button
          key={tile.id}
          onClick={() => onSelectTile(tile.id)}
          style={{ gridRow: row, gridColumn: col }}
          className={`relative flex flex-col items-center justify-center p-1 border border-stone-800/35 bg-gradient-to-br from-[#ede1c3] to-[#e2d1a8] hover:brightness-95 transition text-stone-900 overflow-hidden cursor-pointer ${
            isSelected ? 'tile-selected' : ''
          }`}
        >
          <span className="text-lg sm:text-2xl leading-none">{tile.icon}</span>
          <span className="text-[7px] sm:text-[10px] font-extrabold uppercase tracking-tight text-center leading-tight mt-0.5">
            {tile.shortName}
          </span>
          {tile.id === 20 && state.rules.freeParkingJackpot && state.freeParkingPot > 0 && (
            <span className="text-[7px] sm:text-[9px] font-extrabold px-1 rounded bg-emerald-700 text-white mt-0.5">
              {formatINR(state.freeParkingPot)}
            </span>
          )}
          {playersHere.length > 0 && (
            <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-0.5 p-0.5 pointer-events-none">
              {playersHere.map((p) => (
                <span
                  key={p.id}
                  className="w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center text-[9px] sm:text-[11px] border border-white shadow-md token-active-hop"
                  style={{ backgroundColor: p.tokenColor }}
                  title={p.name}
                >
                  {p.tokenSymbol}
                </span>
              ))}
            </div>
          )}
        </button>
      );
    }

    const barClass =
      side === 'bottom'
        ? 'top-0 left-0 right-0 h-[22%] border-b'
        : side === 'top'
        ? 'bottom-0 left-0 right-0 h-[22%] border-t'
        : side === 'left'
        ? 'right-0 top-0 bottom-0 w-[22%] border-l'
        : 'left-0 top-0 bottom-0 w-[22%] border-r';

    const houses = prop?.houses ?? 0;

    return (
      <button
        key={tile.id}
        onClick={() => onSelectTile(tile.id)}
        style={{ gridRow: row, gridColumn: col }}
        className={`relative flex flex-col items-center justify-center border border-stone-800/30 bg-[#faf4e4] hover:bg-[#fffaf0] transition text-stone-900 overflow-hidden p-0.5 cursor-pointer ${
          prop?.mortgaged ? 'opacity-65' : ''
        } ${isSelected ? 'tile-selected' : ''}`}
      >
        {/* Color bar for property groups */}
        {groupMeta && (
          <div
            className={`absolute ${barClass} border-stone-800/30 flex items-center justify-center gap-[1px]`}
            style={{ backgroundColor: groupMeta.color }}
          >
            {houses > 0 && houses < 5 &&
              Array.from({ length: houses }).map((_, i) => (
                <span
                  key={i}
                  className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-[1px] bg-emerald-400 border border-stone-900 shadow-xs"
                />
              ))}
            {houses === 5 && (
              <span className="w-2.5 h-2 sm:w-3.5 sm:h-2.5 rounded-[2px] bg-rose-600 border border-white shadow-xs" />
            )}
          </div>
        )}

        {/* Owner dot */}
        {owner && (
          <span
            className="absolute w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full border border-white shadow-sm z-10"
            style={{
              backgroundColor: owner.tokenColor,
              top: side === 'top' ? '2px' : undefined,
              bottom: side === 'bottom' ? '2px' : undefined,
              left: side === 'left' ? '2px' : undefined,
              right: side === 'right' ? '2px' : undefined,
            }}
            title={`Owned by ${owner.name}`}
          />
        )}

        {/* Content */}
        <div
          className={`flex flex-col items-center justify-center text-center leading-tight w-full ${
            side === 'bottom'
              ? 'pt-2 sm:pt-3'
              : side === 'top'
              ? 'pb-2 sm:pb-3'
              : side === 'left'
              ? 'pr-2 sm:pr-3'
              : 'pl-2 sm:pl-3'
          }`}
        >
          {tile.icon && !groupMeta && (
            <span className="text-[11px] sm:text-sm leading-none mb-0.5">{tile.icon}</span>
          )}
          <span className="text-[6.5px] sm:text-[9px] font-bold tracking-tight line-clamp-2 px-0.5">
            {tile.shortName}
          </span>
          {tile.price && (
            <span className="text-[6px] sm:text-[8px] font-semibold text-stone-600 mt-0.5">
              ₹{tile.price}
            </span>
          )}
          {tile.taxAmount && (
            <span className="text-[6px] sm:text-[8px] font-bold text-rose-700 mt-0.5">
              ₹{tile.taxAmount}
            </span>
          )}
          {prop?.mortgaged && (
            <span className="text-[7px] font-black text-amber-800 bg-amber-200/90 px-1 rounded leading-none">
              M
            </span>
          )}
        </div>

        {/* Player tokens */}
        {playersHere.length > 0 && (
          <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-0.5 pointer-events-none z-10">
            {playersHere.map((p) => (
              <span
                key={p.id}
                className="w-3.5 h-3.5 sm:w-5 sm:h-5 rounded-full flex items-center justify-center text-[8px] sm:text-[11px] border border-white shadow-md token-active-hop"
                style={{ backgroundColor: p.tokenColor }}
                title={p.name}
              >
                {p.tokenSymbol}
              </span>
            ))}
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="board-grid mx-auto select-none relative">
      {BOARD_TILES.map((tile) => renderTile(tile))}

      {/* Center Arena */}
      <div
        style={{ gridRow: '2 / 11', gridColumn: '2 / 11' }}
        className="relative flex flex-col items-center justify-between p-2 sm:p-5 bg-gradient-to-br from-[#173b31] via-[#123128] to-[#0c231c] text-stone-100 overflow-hidden"
      >
        {/* Decorative inner border */}
        <div className="absolute inset-2 sm:inset-3 rounded-lg border border-amber-400/25 pointer-events-none" />

        {/* Title & Pot */}
        <div className="text-center z-10 mt-1 sm:mt-2">
          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-[8px] sm:text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">
            <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
            Classic Edition
          </div>
          <h1 className="font-display text-xl sm:text-4xl font-black tracking-wide bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 bg-clip-text text-transparent drop-shadow mt-0.5 sm:mt-1">
            INDIAN BUSINESS
          </h1>
          {state.rules.freeParkingJackpot && (
            <div className="inline-flex items-center gap-1.5 mt-1 px-2.5 py-0.5 rounded-full bg-black/35 border border-emerald-400/30 text-[9px] sm:text-xs font-semibold text-emerald-300">
              <span>Rest House Jackpot:</span>
              <span className="font-extrabold text-amber-300">{formatINR(state.freeParkingPot)}</span>
            </div>
          )}
        </div>

        {/* Dice & Drawn Card */}
        <div className="z-10 flex flex-col items-center gap-2 sm:gap-3 my-auto w-full max-w-xs">
          <Dice3D dice={state.dice} rolling={rolling} />

          {state.lastCard && Date.now() - state.lastCard.timestamp < 9000 && (
            <div
              className={`w-full rounded-xl px-2.5 py-1.5 sm:px-3.5 sm:py-2 border text-center shadow-lg ${
                state.lastCard.deck === 'chance'
                  ? 'bg-orange-950/85 border-orange-400/60 text-orange-100'
                  : 'bg-sky-950/85 border-sky-400/60 text-sky-100'
              }`}
            >
              <div className="text-[8px] sm:text-[10px] font-bold uppercase tracking-widest opacity-80">
                {state.lastCard.deck === 'chance' ? 'Chance Card' : 'Treasure Card'}
              </div>
              <div className="text-[10px] sm:text-xs font-extrabold">{state.lastCard.title}</div>
              <div className="text-[9px] sm:text-[11px] opacity-90 line-clamp-2">
                {state.lastCard.description}
              </div>
            </div>
          )}

          {/* Pending Manual Rent Banner */}
          {state.pendingRent && canCollectRent && (
            <button
              onClick={() => onAction({ type: 'COLLECT_RENT' })}
              className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-extrabold text-[10px] sm:text-xs py-2 px-3 shadow-lg animate-bounce cursor-pointer"
            >
              <HandCoins className="w-4 h-4" />
              Collect {formatINR(state.pendingRent.amount)} Rent ({pendingRentOwner?.name})!
            </button>
          )}
        </div>

        {/* Turn Controls */}
        <div className="z-10 w-full max-w-sm space-y-1.5 sm:space-y-2 mb-1 sm:mb-2">
          <div className="text-center text-[10px] sm:text-xs font-semibold text-stone-300">
            {current && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full inline-block border border-white/60"
                  style={{ backgroundColor: current.tokenColor }}
                />
                <strong className="text-white">{current.name}</strong>
                <span>{current.isBot ? 'is thinking...' : "'s turn"}</span>
              </span>
            )}
          </div>

          {/* Pending Debt Resolution */}
          {myDebt && (
            <div className="rounded-xl bg-rose-950/85 border border-rose-400/60 p-2 text-center space-y-1.5">
              <div className="text-[10px] sm:text-xs font-bold text-rose-200">
                Owe {formatINR(myDebt.amount)} ({myDebt.reason})
              </div>
              <div className="flex gap-1.5 justify-center">
                <button
                  disabled={(getPlayerById(state, myDebt.playerId)?.cash ?? 0) < myDebt.amount}
                  onClick={() => onAction({ type: 'PAY_DEBT' })}
                  className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-35 text-white text-[10px] sm:text-xs font-bold cursor-pointer"
                >
                  Pay Debt
                </button>
                <button
                  onClick={() => onAction({ type: 'DECLARE_BANKRUPTCY' })}
                  className="flex items-center gap-1 px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] sm:text-xs font-bold cursor-pointer"
                >
                  <Skull className="w-3 h-3" />
                  Bankrupt
                </button>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          {isMyTurn && state.phase === 'ROLL' && !myDebt && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
              {current.inJail && (
                <>
                  <button
                    disabled={current.cash < state.rules.bailAmount}
                    onClick={() => onAction({ type: 'PAY_BAIL' })}
                    className="flex items-center gap-1 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white text-[10px] sm:text-xs font-bold cursor-pointer"
                  >
                    <Lock className="w-3 h-3" />
                    Bail {formatINR(state.rules.bailAmount)}
                  </button>
                  {current.getOutOfJailCards > 0 && (
                    <button
                      onClick={() => onAction({ type: 'USE_JAIL_CARD' })}
                      className="px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-[10px] sm:text-xs font-bold cursor-pointer"
                    >
                      Use Jail Card
                    </button>
                  )}
                </>
              )}
              <button
                onClick={() => onAction({ type: 'ROLL_DICE' })}
                className="flex items-center gap-1.5 px-4 py-2 sm:px-6 sm:py-2.5 rounded-xl bg-gradient-to-b from-amber-400 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-stone-950 font-black text-xs sm:text-sm shadow-lg transition cursor-pointer"
              >
                <Dice5 className="w-4 h-4" />
                {current.inJail ? 'Roll for Doubles' : 'Roll Dice'}
              </button>
            </div>
          )}

          {isMyTurn && state.phase === 'ACTION' && pendingTile && (
            <div className="flex flex-col items-center gap-1.5">
              <div className="text-[10px] sm:text-xs text-amber-200 font-bold">
                Buy {pendingTile.name} for {formatINR(pendingTile.price ?? 0)}?
              </div>
              <div className="flex gap-2">
                <button
                  disabled={current.cash < (pendingTile.price ?? 0)}
                  onClick={() => onAction({ type: 'BUY_PROPERTY', tileId: pendingTile.id })}
                  className="flex items-center gap-1 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-35 text-white font-bold text-[10px] sm:text-xs shadow cursor-pointer"
                >
                  <Coins className="w-3.5 h-3.5" />
                  Buy {formatINR(pendingTile.price ?? 0)}
                </button>
                <button
                  onClick={() => onAction({ type: 'DECLINE_PROPERTY', tileId: pendingTile.id })}
                  className="flex items-center gap-1 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-stone-700 hover:bg-stone-600 text-white font-bold text-[10px] sm:text-xs shadow cursor-pointer"
                >
                  <Gavel className="w-3.5 h-3.5" />
                  {state.rules.skipAuctions ? 'Skip' : 'Auction'}
                </button>
              </div>
            </div>
          )}

          {isMyTurn && state.phase === 'END_TURN' && !myDebt && (
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={() => onAction({ type: 'END_TURN' })}
                className="flex items-center gap-1.5 px-4 py-2 sm:px-6 sm:py-2.5 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-700 hover:from-emerald-400 hover:to-emerald-600 text-white font-extrabold text-xs sm:text-sm shadow-lg transition cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
                {state.extraTurnGranted ? 'Roll Again (Doubles!)' : 'End Turn'}
              </button>
            </div>
          )}

          {/* Secondary Utility Row */}
          <div className="flex items-center justify-center gap-2 pt-0.5">
            <button
              onClick={onOpenTrade}
              disabled={state.phase === 'LOBBY' || state.phase === 'GAME_OVER' || state.phase === 'AUCTION'}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/35 hover:bg-black/55 border border-white/15 text-[9px] sm:text-[11px] font-semibold text-stone-200 disabled:opacity-35 transition cursor-pointer"
            >
              <ArrowLeftRight className="w-3 h-3 text-cyan-300" />
              Trade
            </button>
            <button
              onClick={() => {
                const firstOwned = Object.values(state.properties).find(
                  (p) => p.ownerId === activePlayerForControls
                );
                if (firstOwned) onSelectTile(firstOwned.tileId);
              }}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/35 hover:bg-black/55 border border-white/15 text-[9px] sm:text-[11px] font-semibold text-stone-200 transition cursor-pointer"
            >
              <Building2 className="w-3 h-3 text-amber-300" />
              Deeds
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
