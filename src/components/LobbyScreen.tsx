import React, { useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Crown,
  Play,
  Plus,
  Settings2,
  Trash2,
  Users,
  Wifi,
  Smartphone,
} from 'lucide-react';
import { formatINR, MAX_PLAYERS, MIN_PLAYERS } from '../shared/engine';
import {
  AIDifficulty,
  DEFAULT_HOUSE_RULES,
  GameAction,
  GameMode,
  GameState,
  HouseRules,
} from '../shared/types';

interface LobbyScreenProps {
  lobbyState: GameState | null;
  localPlayerId: string | null;
  error: string | null;
  onCreateLocal: (mode: GameMode, playerName: string, botCount: number, difficulty: AIDifficulty, rules: HouseRules) => void;
  onCreateMultiplayer: (playerName: string, rules: HouseRules) => void;
  onJoinMultiplayer: (roomCode: string, playerName: string) => void;
  onLobbyAction: (action: GameAction) => void;
  onLeaveLobby: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  lobbyState,
  localPlayerId,
  error,
  onCreateLocal,
  onCreateMultiplayer,
  onJoinMultiplayer,
  onLobbyAction,
  onLeaveLobby,
}) => {
  const [mode, setMode] = useState<GameMode>('solo');
  const [playerName, setPlayerName] = useState('');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [botCount, setBotCount] = useState(3);
  const [difficulty, setDifficulty] = useState<AIDifficulty>('medium');
  const [rules, setRules] = useState<HouseRules>(DEFAULT_HOUSE_RULES);
  const [copied, setCopied] = useState(false);

  // Inside active Multiplayer or Pass-and-Play Waiting Room
  if (lobbyState && lobbyState.phase === 'LOBBY') {
    const me = lobbyState.players.find((p) => p.id === localPlayerId);
    const isHost = !!me?.isHost;
    const canStart =
      lobbyState.players.length >= MIN_PLAYERS && lobbyState.players.length <= MAX_PLAYERS;
    const needed = Math.max(0, MIN_PLAYERS - lobbyState.players.length);

    const copyCode = () => {
      navigator.clipboard?.writeText(lobbyState.roomCode).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    };

    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-3xl rounded-3xl bg-[#10231e]/95 border-2 border-amber-500/40 shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="px-6 py-5 bg-gradient-to-r from-[#1a3c32] to-[#122a23] border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[11px] uppercase tracking-[0.2em] text-amber-300 font-bold">
                {lobbyState.mode === 'multiplayer' ? 'Online Room Lobby' : 'Match Lobby'}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-black text-white">
                Indian Business
              </h2>
            </div>

            {lobbyState.mode === 'multiplayer' && (
              <div className="flex items-center gap-2 bg-black/35 border border-amber-400/40 rounded-xl px-3.5 py-2">
                <div>
                  <div className="text-[10px] uppercase text-stone-400">Room Code</div>
                  <div className="font-mono text-xl font-black tracking-widest text-amber-300">
                    {lobbyState.roomCode}
                  </div>
                </div>
                <button
                  onClick={copyCode}
                  className="p-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 transition cursor-pointer"
                  title="Copy room code"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            )}
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Players List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-300 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-amber-400" />
                  Players ({lobbyState.players.length}/{MAX_PLAYERS})
                </h3>
                <span className="text-[11px] text-amber-300 font-semibold">
                  Min {MIN_PLAYERS} required
                </span>
              </div>

              <div className="space-y-2">
                {lobbyState.players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-black/30 border border-white/10"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-8 h-8 rounded-full flex items-center justify-center border border-white/40 text-base"
                        style={{ backgroundColor: p.tokenColor }}
                      >
                        {p.tokenSymbol}
                      </span>
                      <div>
                        <div className="text-sm font-bold text-white flex items-center gap-1.5">
                          {p.name}
                          {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-400" />}
                          {p.isBot && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200 border border-sky-400/30 uppercase font-semibold">
                              AI • {p.botDifficulty}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-stone-400">
                          Starting cash: {formatINR(p.cash)}
                        </div>
                      </div>
                    </div>

                    {isHost && !p.isHost && (
                      <button
                        onClick={() => onLobbyAction({ type: 'REMOVE_PLAYER', targetPlayerId: p.id })}
                        className="p-1.5 rounded-lg hover:bg-rose-500/25 text-stone-400 hover:text-rose-300 transition cursor-pointer"
                        title="Remove player"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {isHost && lobbyState.players.length < MAX_PLAYERS && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as AIDifficulty)}
                    className="rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="easy">Easy AI</option>
                    <option value="medium">Medium AI</option>
                    <option value="hard">Hard AI</option>
                  </select>
                  <button
                    onClick={() => onLobbyAction({ type: 'ADD_BOT', difficulty })}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600/80 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add AI Bot
                  </button>
                  {lobbyState.players.length < MIN_PLAYERS && (
                    <button
                      onClick={() => onLobbyAction({ type: 'FILL_WITH_BOTS', difficulty })}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer"
                    >
                      <Bot className="w-3.5 h-3.5" />
                      Fill to {MIN_PLAYERS}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* House Rules */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-300 flex items-center gap-1.5">
                <Settings2 className="w-4 h-4 text-amber-400" />
                House Rules
              </h3>

              <div className="space-y-2.5 bg-black/25 border border-white/10 rounded-xl p-4 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-stone-300">Starting Cash</span>
                  <select
                    disabled={!isHost}
                    value={lobbyState.rules.startingCash}
                    onChange={(e) =>
                      onLobbyAction({
                        type: 'UPDATE_RULES',
                        rules: { startingCash: Number(e.target.value) },
                      })
                    }
                    className="rounded bg-black/50 border border-white/15 px-2 py-1 text-white"
                  >
                    <option value={10000}>₹10,000</option>
                    <option value={15000}>₹15,000</option>
                    <option value={20000}>₹20,000</option>
                    <option value={25000}>₹25,000</option>
                    <option value={30000}>₹30,000</option>
                  </select>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-stone-300">START Salary</span>
                  <select
                    disabled={!isHost}
                    value={lobbyState.rules.startSalary}
                    onChange={(e) =>
                      onLobbyAction({
                        type: 'UPDATE_RULES',
                        rules: { startSalary: Number(e.target.value) },
                      })
                    }
                    className="rounded bg-black/50 border border-white/15 px-2 py-1 text-white"
                  >
                    <option value={1500}>₹1,500</option>
                    <option value={2000}>₹2,000</option>
                    <option value={2500}>₹2,500</option>
                  </select>
                </div>

                {(
                  [
                    ['freeParkingJackpot', 'Rest House Tax Jackpot'],
                    ['skipAuctions', 'Skip Auctions on Pass'],
                    ['collectRentInJail', 'Collect Rent While in Jail'],
                    ['manualCollectRent', 'Manual "Collect Rent" Button'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center justify-between cursor-pointer">
                    <span className="text-stone-300">{label}</span>
                    <input
                      type="checkbox"
                      disabled={!isHost}
                      checked={lobbyState.rules[key]}
                      onChange={(e) =>
                        onLobbyAction({
                          type: 'UPDATE_RULES',
                          rules: { [key]: e.target.checked },
                        })
                      }
                      className="accent-amber-500 w-4 h-4"
                    />
                  </label>
                ))}
              </div>

              {error && (
                <div className="rounded-lg bg-rose-950/80 border border-rose-400/50 text-rose-200 text-xs px-3 py-2">
                  {error}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  onClick={onLeaveLobby}
                  className="px-4 py-2.5 rounded-xl bg-stone-700 hover:bg-stone-600 text-white text-sm font-bold cursor-pointer"
                >
                  Leave
                </button>
                {isHost ? (
                  <button
                    disabled={!canStart}
                    onClick={() => onLobbyAction({ type: 'START_GAME' })}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-600 hover:from-amber-300 hover:to-amber-500 disabled:opacity-40 text-stone-950 font-black text-sm shadow-lg cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {canStart ? 'Start Match' : `Need ${needed} More Player${needed > 1 ? 's' : ''}`}
                  </button>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-xs text-stone-300 bg-black/25 rounded-xl px-3">
                    Waiting for host to start...
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Landing / Mode Selection Screen
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-[#10231e]/95 border-2 border-amber-500/40 shadow-2xl overflow-hidden">
        {/* Hero */}
        <div className="px-6 py-7 text-center bg-gradient-to-b from-[#1e4a3d] to-[#122d25] border-b border-amber-400/20">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-[11px] font-bold uppercase tracking-[0.22em] text-amber-300 mb-2">
            ₹ Classic Indian Edition
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-black bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600 bg-clip-text text-transparent">
            INDIAN BUSINESS
          </h1>
          <p className="text-sm text-stone-300 mt-1.5 max-w-md mx-auto">
            Buy iconic Indian cities, build houses & hotels, negotiate trades, and outlast 4–7 tycoons.
          </p>
        </div>

        <div className="p-6 space-y-5">
          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['solo', 'Solo vs AI', Bot],
                ['multiplayer', 'Online Room', Wifi],
                ['passplay', 'Pass & Play', Smartphone],
              ] as const
            ).map(([m, label, Icon]) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-xl border text-xs sm:text-sm font-bold transition cursor-pointer ${
                  mode === m
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200 shadow'
                    : 'bg-black/25 border-white/10 text-stone-300 hover:bg-white/5'
                }`}
              >
                <Icon className="w-5 h-5" />
                {label}
              </button>
            ))}
          </div>

          {/* Player Name */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-stone-400 mb-1.5">
              Your Display Name
            </label>
            <input
              type="text"
              maxLength={18}
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="e.g. Aarav"
              className="w-full rounded-xl bg-black/40 border border-white/15 px-4 py-2.5 text-sm text-white placeholder:text-stone-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          {/* Mode-Specific Controls */}
          {mode === 'solo' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-black/25 border border-white/10 rounded-xl p-4">
              <div>
                <label className="block text-[11px] font-bold uppercase text-stone-400 mb-1">
                  AI Opponents (3–6)
                </label>
                <select
                  value={botCount}
                  onChange={(e) => setBotCount(Number(e.target.value))}
                  className="w-full rounded-lg bg-black/50 border border-white/15 px-3 py-2 text-sm text-white"
                >
                  <option value={3}>3 Bots (4 Total Players)</option>
                  <option value={4}>4 Bots (5 Total Players)</option>
                  <option value={5}>5 Bots (6 Total Players)</option>
                  <option value={6}>6 Bots (7 Total Players)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-stone-400 mb-1">
                  AI Difficulty
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as AIDifficulty)}
                  className="w-full rounded-lg bg-black/50 border border-white/15 px-3 py-2 text-sm text-white"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
            </div>
          )}

          {mode === 'multiplayer' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={() => onCreateMultiplayer(playerName.trim() || 'Host', rules)}
                className="flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-stone-950 font-black text-sm shadow-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Create Online Room
              </button>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  placeholder="Room Code"
                  className="flex-1 rounded-xl bg-black/40 border border-white/15 px-3 py-2 text-sm font-mono uppercase tracking-widest text-white focus:outline-none focus:border-amber-400"
                />
                <button
                  disabled={roomCodeInput.trim().length < 4}
                  onClick={() =>
                    onJoinMultiplayer(roomCodeInput.trim().toUpperCase(), playerName.trim() || 'Player')
                  }
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold text-sm cursor-pointer"
                >
                  Join
                </button>
              </div>
            </div>
          )}

          {mode === 'passplay' && (
            <div className="bg-black/25 border border-white/10 rounded-xl p-4 text-xs text-stone-300">
              Start a local Pass &amp; Play match on one device. You can add 4–7 total players (or mix with AI bots) on the next screen.
            </div>
          )}

          {/* Quick Rules Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs bg-black/20 rounded-xl p-3 border border-white/10">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={rules.freeParkingJackpot}
                onChange={(e) => setRules({ ...rules, freeParkingJackpot: e.target.checked })}
                className="accent-amber-500"
              />
              <span>Tax Jackpot</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={rules.skipAuctions}
                onChange={(e) => setRules({ ...rules, skipAuctions: e.target.checked })}
                className="accent-amber-500"
              />
              <span>Skip Auctions</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={rules.manualCollectRent}
                onChange={(e) => setRules({ ...rules, manualCollectRent: e.target.checked })}
                className="accent-amber-500"
              />
              <span>Manual Rent</span>
            </label>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-950/80 border border-rose-400/50 text-rose-200 text-xs px-4 py-2.5">
              {error}
            </div>
          )}

          {mode !== 'multiplayer' && (
            <button
              onClick={() =>
                onCreateLocal(
                  mode,
                  playerName.trim() || 'Player 1',
                  mode === 'solo' ? botCount : 3,
                  difficulty,
                  rules
                )
              }
              className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-stone-950 font-black text-base shadow-xl transition cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              {mode === 'solo' ? `Start Match (${botCount + 1} Players)` : 'Open Local Lobby'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
