import React from 'react';
import { Building2, Home, Lock, Unlock, X } from 'lucide-react';
import { getTile } from '../shared/board';
import {
  canBuildHouse,
  canMortgageProperty,
  canSellHouse,
  canUnmortgageProperty,
  formatINR,
  getPlayerById,
  getUnmortgageCost,
  hasFullGroup,
} from '../shared/engine';
import { GameAction, GameState, GROUP_META } from '../shared/types';

interface TitleDeedModalProps {
  tileId: number;
  state: GameState;
  actorId: string;
  onAction: (action: GameAction) => void;
  onClose: () => void;
}

export const TitleDeedModal: React.FC<TitleDeedModalProps> = ({
  tileId,
  state,
  actorId,
  onAction,
  onClose,
}) => {
  const tile = getTile(tileId);
  const prop = state.properties[tileId];
  const owner = getPlayerById(state, prop?.ownerId);
  const groupMeta = tile.group ? GROUP_META[tile.group] : null;
  const isOwner = owner?.id === actorId;
  const hasMonopoly =
    owner && tile.group ? hasFullGroup(state, owner.id, tile.group) : false;

  const buildCheck = isOwner ? canBuildHouse(state, actorId, tileId) : { ok: false };
  const sellCheck = isOwner ? canSellHouse(state, actorId, tileId) : { ok: false };
  const mortgageCheck = isOwner ? canMortgageProperty(state, actorId, tileId) : { ok: false };
  const unmortgageCheck = isOwner ? canUnmortgageProperty(state, actorId, tileId) : { ok: false };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-[#fbf6ea] text-stone-900 shadow-2xl border-2 border-amber-700/40 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="relative px-5 py-4 text-center border-b-2 border-stone-900/15"
          style={{
            backgroundColor: groupMeta?.color || (tile.kind === 'rail' ? '#1e293b' : tile.kind === 'utility' ? '#0f766e' : '#334155'),
            color: groupMeta?.text || '#fff',
          }}
        >
          <button
            onClick={onClose}
            className="absolute right-3 top-3 p-1 rounded-full bg-black/20 hover:bg-black/35 text-white transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="text-[10px] uppercase tracking-[0.2em] font-semibold opacity-85">
            {groupMeta ? groupMeta.label : tile.kind.toUpperCase()}
          </div>
          <h3 className="font-display text-2xl font-extrabold leading-tight mt-0.5">
            {tile.icon ? `${tile.icon} ` : ''}
            {tile.name}
          </h3>
          {tile.subtitle && <p className="text-xs opacity-90 mt-0.5">{tile.subtitle}</p>}
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {tile.price && (
            <div className="flex items-center justify-between text-sm border-b border-stone-300 pb-2.5">
              <span className="text-stone-600 font-medium">Purchase Price</span>
              <span className="font-extrabold text-lg text-stone-900">{formatINR(tile.price)}</span>
            </div>
          )}

          {tile.kind === 'property' && tile.rent && (
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span>Base Rent</span>
                <span className="font-bold">{formatINR(tile.rent[0])}</span>
              </div>
              <div className={`flex justify-between px-2 py-0.5 rounded ${hasMonopoly && prop?.houses === 0 ? 'bg-amber-200/80 font-bold' : ''}`}>
                <span>Full Color Group (no houses)</span>
                <span className="font-bold">{formatINR(tile.rent[0] * 2)}</span>
              </div>
              {[1, 2, 3, 4].map((h) => (
                <div
                  key={h}
                  className={`flex justify-between px-2 py-0.5 rounded ${prop?.houses === h ? 'bg-emerald-200 font-bold' : ''}`}
                >
                  <span className="flex items-center gap-1">
                    <Home className="w-3.5 h-3.5 text-emerald-700" />
                    {h} {h === 1 ? 'House' : 'Houses'}
                  </span>
                  <span className="font-bold">{formatINR(tile.rent![h])}</span>
                </div>
              ))}
              <div
                className={`flex justify-between px-2 py-0.5 rounded ${prop?.houses === 5 ? 'bg-rose-200 font-bold' : ''}`}
              >
                <span className="flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-rose-700" />
                  1 Hotel
                </span>
                <span className="font-bold">{formatINR(tile.rent[5])}</span>
              </div>
            </div>
          )}

          {tile.kind === 'rail' && (
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between"><span>1 Station/Airport owned</span><span className="font-bold">₹250</span></div>
              <div className="flex justify-between"><span>2 owned</span><span className="font-bold">₹500</span></div>
              <div className="flex justify-between"><span>3 owned</span><span className="font-bold">₹1,000</span></div>
              <div className="flex justify-between"><span>4 owned</span><span className="font-bold">₹2,000</span></div>
            </div>
          )}

          {tile.kind === 'utility' && (
            <div className="space-y-1.5 text-sm text-stone-700">
              <p>If 1 Utility is owned, rent is <strong>40×</strong> the dice roll.</p>
              <p>If both Utilities are owned, rent is <strong>100×</strong> the dice roll.</p>
            </div>
          )}

          {!tile.price && (
            <p className="text-sm text-stone-700 text-center py-2">
              {tile.subtitle || 'Special board square'}
            </p>
          )}

          {(tile.houseCost || tile.mortgage) && (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-stone-300 text-xs">
              {tile.houseCost && (
                <div className="bg-stone-200/70 rounded-lg p-2">
                  <div className="text-stone-500">House / Hotel Cost</div>
                  <div className="font-bold text-stone-900">{formatINR(tile.houseCost)}</div>
                </div>
              )}
              {tile.mortgage && (
                <div className="bg-stone-200/70 rounded-lg p-2">
                  <div className="text-stone-500">Mortgage Value</div>
                  <div className="font-bold text-stone-900">{formatINR(tile.mortgage)}</div>
                </div>
              )}
              {tile.mortgage && (
                <div className="bg-stone-200/70 rounded-lg p-2 col-span-2 flex justify-between">
                  <span className="text-stone-500">Unmortgage Cost (+10%)</span>
                  <span className="font-bold text-stone-900">{formatINR(getUnmortgageCost(tile.id))}</span>
                </div>
              )}
            </div>
          )}

          {/* Owner Banner */}
          {prop && (
            <div className="rounded-xl bg-stone-900/5 border border-stone-300 px-3 py-2 flex items-center justify-between text-xs">
              <span className="text-stone-600 font-medium">Owner</span>
              {owner ? (
                <span className="flex items-center gap-1.5 font-bold">
                  <span
                    className="w-3 h-3 rounded-full inline-block"
                    style={{ backgroundColor: owner.tokenColor }}
                  />
                  {owner.name}
                  {prop.mortgaged && (
                    <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-600 text-white text-[10px]">
                      MORTGAGED
                    </span>
                  )}
                </span>
              ) : (
                <span className="font-semibold text-emerald-700">Available (Bank)</span>
              )}
            </div>
          )}

          {/* Owner Actions */}
          {isOwner && prop && (
            <div className="space-y-2 pt-1">
              {tile.kind === 'property' && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    disabled={!buildCheck.ok}
                    onClick={() => onAction({ type: 'BUILD_HOUSE', tileId })}
                    title={buildCheck.reason}
                    className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold py-2 px-3 transition cursor-pointer"
                  >
                    <Home className="w-3.5 h-3.5" />
                    {prop.houses === 4 ? 'Build Hotel' : 'Build House'}
                  </button>
                  <button
                    disabled={!sellCheck.ok}
                    onClick={() => onAction({ type: 'SELL_HOUSE', tileId })}
                    title={sellCheck.reason}
                    className="flex items-center justify-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold py-2 px-3 transition cursor-pointer"
                  >
                    Sell {prop.houses === 5 ? 'Hotel' : 'House'}
                  </button>
                </div>
              )}
              {prop.mortgaged ? (
                <button
                  disabled={!unmortgageCheck.ok}
                  onClick={() => onAction({ type: 'UNMORTGAGE_PROPERTY', tileId })}
                  title={unmortgageCheck.reason}
                  className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white text-xs font-bold py-2 px-3 transition cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  Unmortgage ({formatINR(getUnmortgageCost(tileId))})
                </button>
              ) : (
                <button
                  disabled={!mortgageCheck.ok}
                  onClick={() => onAction({ type: 'MORTGAGE_PROPERTY', tileId })}
                  title={mortgageCheck.reason}
                  className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-stone-700 hover:bg-stone-800 disabled:opacity-40 text-white text-xs font-bold py-2 px-3 transition cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Mortgage (+{formatINR(tile.mortgage ?? 0)})
                </button>
              )}
              {!buildCheck.ok && buildCheck.reason && tile.kind === 'property' && prop.houses < 5 && (
                <p className="text-[11px] text-amber-800 text-center">{buildCheck.reason}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
