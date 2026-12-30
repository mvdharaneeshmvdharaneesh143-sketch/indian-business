import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import { getTile } from '../shared/board';
import { canTradeProperty, formatINR, getPlayerById } from '../shared/engine';
import { GameAction, GameState, GROUP_META } from '../shared/types';

interface TradeModalProps {
  state: GameState;
  actorId: string;
  onAction: (action: GameAction) => void;
  onClose: () => void;
}

export const TradeModal: React.FC<TradeModalProps> = ({ state, actorId, onAction, onClose }) => {
  const me = getPlayerById(state, actorId);
  const partners = useMemo(
    () => state.players.filter((p) => !p.bankrupt && p.id !== actorId),
    [state.players, actorId]
  );

  const [partnerId, setPartnerId] = useState(partners[0]?.id || '');
  const [offerCash, setOfferCash] = useState(0);
  const [requestCash, setRequestCash] = useState(0);
  const [offerProps, setOfferProps] = useState<number[]>([]);
  const [requestProps, setRequestProps] = useState<number[]>([]);
  const [offerJail, setOfferJail] = useState(0);
  const [requestJail, setRequestJail] = useState(0);

  const partner = getPlayerById(state, partnerId);

  const myTradable = useMemo(
    () =>
      Object.values(state.properties)
        .filter((p) => p.ownerId === actorId && canTradeProperty(state, p.tileId, actorId))
        .map((p) => p.tileId),
    [state, actorId]
  );

  const partnerTradable = useMemo(
    () =>
      partner
        ? Object.values(state.properties)
            .filter((p) => p.ownerId === partner.id && canTradeProperty(state, p.tileId, partner.id))
            .map((p) => p.tileId)
        : [],
    [state, partner]
  );

  const toggle = (list: number[], setList: (v: number[]) => void, id: number) => {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  if (!me || !partner) return null;

  const canSend =
    (offerCash > 0 || requestCash > 0 || offerProps.length > 0 || requestProps.length > 0 || offerJail > 0 || requestJail > 0) &&
    offerCash <= me.cash &&
    requestCash <= partner.cash;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-[#132520] border-2 border-amber-500/40 text-stone-100 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-black/30 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-lg font-bold text-amber-300">
            <ArrowLeftRight className="w-5 h-5" />
            Propose Trade
          </div>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-white/10 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="flex items-center gap-3">
            <label className="text-xs uppercase tracking-wider text-stone-400 font-semibold">Trade With:</label>
            <select
              value={partnerId}
              onChange={(e) => {
                setPartnerId(e.target.value);
                setRequestProps([]);
                setRequestCash(0);
                setRequestJail(0);
              }}
              className="rounded-lg bg-black/40 border border-white/15 px-3 py-1.5 text-sm text-white focus:outline-none focus:border-amber-400"
            >
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.tokenSymbol} {p.name} ({formatINR(p.cash)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* You Offer */}
            <div className="rounded-xl bg-black/25 border border-emerald-500/30 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">You Offer ({me.name})</span>
                <span className="text-xs text-stone-400">{formatINR(me.cash)}</span>
              </div>
              <div>
                <label className="text-[11px] text-stone-400">Cash (₹)</label>
                <input
                  type="number"
                  min={0}
                  max={me.cash}
                  step={100}
                  value={offerCash}
                  onChange={(e) => setOfferCash(Math.max(0, Math.min(me.cash, Number(e.target.value) || 0)))}
                  className="w-full mt-1 rounded-lg bg-black/40 border border-white/15 px-3 py-1.5 text-sm"
                />
              </div>
              {me.getOutOfJailCards > 0 && (
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={offerJail > 0}
                    onChange={(e) => setOfferJail(e.target.checked ? 1 : 0)}
                  />
                  Include Get Out of Jail Free Card
                </label>
              )}
              <div className="space-y-1 max-h-44 overflow-y-auto pr-1">
                {myTradable.length === 0 ? (
                  <p className="text-xs text-stone-500 italic">No unbuilt properties to trade</p>
                ) : (
                  myTradable.map((tid) => {
                    const t = getTile(tid);
                    const sel = offerProps.includes(tid);
                    return (
                      <button
                        key={tid}
                        onClick={() => toggle(offerProps, setOfferProps, tid)}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs border transition cursor-pointer ${
                          sel ? 'bg-emerald-600/30 border-emerald-400 text-white' : 'bg-black/20 border-white/10 text-stone-300 hover:bg-white/5'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-sm"
                            style={{ backgroundColor: t.group ? GROUP_META[t.group].color : '#64748b' }}
                          />
                          {t.name}
                        </span>
                        <span className="text-stone-400">{formatINR(t.price ?? 0)}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* You Request */}
            <div className="rounded-xl bg-black/25 border border-amber-500/30 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-400">You Request ({partner.name})</span>
                <span className="text-xs text-stone-400">{formatINR(partner.cash)}</span>
              </div>
              <div>
                <label className="text-[11px] text-stone-400">Cash (₹)</label>
                <input
                  type="number"
                  min={0}
                  max={partner.cash}
                  step={100}
                  value={requestCash}
                  onChange={(e) => setRequestCash(Math.max(0, Math.min(partner.cash, Number(e.target.value) || 0)))}
                  className="w-full mt-1 rounded-lg bg-black/40 border border-white/15 px-3 py-1.5 text-sm"
                />
              </div>
              {partner.getOutOfJailCards > 0 && (
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={requestJail > 0}
                    onChange={(e) => setRequestJail(e.target.checked ? 1 : 0)}
                  />
                  Request Get Out of Jail Free Card
                </label>
              )}
              <div className="space-y-1 max-h-44 overflow-y-auto pr-1">
                {partnerTradable.length === 0 ? (
                  <p className="text-xs text-stone-500 italic">No unbuilt properties to request</p>
                ) : (
                  partnerTradable.map((tid) => {
                    const t = getTile(tid);
                    const sel = requestProps.includes(tid);
                    return (
                      <button
                        key={tid}
                        onClick={() => toggle(requestProps, setRequestProps, tid)}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs border transition cursor-pointer ${
                          sel ? 'bg-amber-600/30 border-amber-400 text-white' : 'bg-black/20 border-white/10 text-stone-300 hover:bg-white/5'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-sm"
                            style={{ backgroundColor: t.group ? GROUP_META[t.group].color : '#64748b' }}
                          />
                          {t.name}
                        </span>
                        <span className="text-stone-400">{formatINR(t.price ?? 0)}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-black/30 border-t border-white/10 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-stone-700 hover:bg-stone-600 text-sm font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            disabled={!canSend}
            onClick={() => {
              onAction({
                type: 'PROPOSE_TRADE',
                offer: {
                  fromPlayerId: me.id,
                  toPlayerId: partner.id,
                  offerCash,
                  requestCash,
                  offerProperties: offerProps,
                  requestProperties: requestProps,
                  offerJailCards: offerJail,
                  requestJailCards: requestJail,
                },
              });
              onClose();
            }}
            className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-35 text-stone-950 font-bold text-sm cursor-pointer"
          >
            Send Trade Offer
          </button>
        </div>
      </div>
    </div>
  );
};
