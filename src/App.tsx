import React, { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  ArrowLeftRight,
  LogOut,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AuctionModal } from './components/AuctionModal';
import { Board } from './components/Board';
import { LobbyScreen } from './components/LobbyScreen';
import { LogAndChat } from './components/LogAndChat';
import { PlayerDashboard } from './components/PlayerDashboard';
import { TitleDeedModal } from './components/TitleDeedModal';
import { TradeModal } from './components/TradeModal';
import { getNextBotDecision } from './shared/ai';
import { getTile } from './shared/board';
import {
  applyGameAction,
  createGameState,
  createPlayer,
  formatINR,
  generateRoomCode,
  getCurrentPlayer,
  getPlayerById,
  getPlayerNetWorth,
} from './shared/engine';
import {
  AIDifficulty,
  GameAction,
  GameMode,
  GameState,
  HouseRules,
} from './shared/types';
import { sound } from './utils/sound';

const SESSION_KEY = 'indian_business_session_v1';

interface SavedSession {
  roomCode: string;
  playerId: string;
  reconnectToken: string;
}

export default function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [localPlayerId, setLocalPlayerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [selectedTileId, setSelectedTileId] = useState<number | null>(null);
  const [tradeOpen, setTradeOpen] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const prevLogLenRef = useRef<number>(0);

  const toastError = useCallback((msg: string) => {
    setError(msg);
    setTimeout(() => setError((curr) => (curr === msg ? null : curr)), 4000);
  }, []);

  // Connect Socket.IO lazily for Multiplayer
  const ensureSocket = useCallback((): Socket => {
    if (socketRef.current) return socketRef.current;
    const sock = io({
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
    sock.on('state_update', (nextState: GameState) => {
      setGameState(nextState);
    });
    socketRef.current = sock;
    return sock;
  }, []);

  // Attempt automatic reconnection if player refreshed mid-game
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as SavedSession;
      if (!saved.roomCode || !saved.playerId || !saved.reconnectToken) return;

      const sock = ensureSocket();
      sock.emit(
        'reconnect_room',
        saved,
        (res: { ok: boolean; error?: string; state?: GameState }) => {
          if (res.ok && res.state) {
            setLocalPlayerId(saved.playerId);
            setGameState(res.state);
          } else {
            localStorage.removeItem(SESSION_KEY);
          }
        }
      );
    } catch {
      localStorage.removeItem(SESSION_KEY);
    }
  }, [ensureSocket]);

  // Trigger sound effects based on latest log entry
  useEffect(() => {
    if (!gameState) return;
    if (gameState.logs.length > prevLogLenRef.current) {
      const last = gameState.logs[gameState.logs.length - 1];
      if (last) {
        if (last.type === 'roll') {
          setRolling(true);
          sound.playDiceRoll();
          setTimeout(() => setRolling(false), 580);
        } else if (last.type === 'buy') sound.playBuy();
        else if (last.type === 'rent') sound.playRent();
        else if (last.type === 'build') sound.playBuild();
        else if (last.type === 'card') sound.playCard();
        else if (last.type === 'jail') sound.playJail();
        else if (last.type === 'auction') sound.playBid();
        else if (last.type === 'win') sound.playWin();
      }
    }
    prevLogLenRef.current = gameState.logs.length;
  }, [gameState?.logs.length]);

  // Client-side animation finish for MOVING phase (Solo & Pass-and-Play)
  useEffect(() => {
    if (!gameState || gameState.mode === 'multiplayer' || gameState.phase !== 'MOVING') return;
    const t = setTimeout(() => {
      setGameState((prev) => {
        if (!prev || prev.phase !== 'MOVING') return prev;
        const curr = getCurrentPlayer(prev);
        return applyGameAction(prev, curr.id, { type: 'FINISH_MOVE' }).state;
      });
    }, 620);
    return () => clearTimeout(t);
  }, [gameState?.phase, gameState?.diceRollCount, gameState?.mode]);

  // Client-side AI Bot loop for Solo & Pass-and-Play
  useEffect(() => {
    if (!gameState || gameState.mode === 'multiplayer') return;
    if (gameState.phase === 'LOBBY' || gameState.phase === 'GAME_OVER') return;
    const decision = getNextBotDecision(gameState);
    if (!decision) return;
    const t = setTimeout(() => {
      setGameState((prev) => {
        if (!prev) return prev;
        const nextDec = getNextBotDecision(prev);
        if (!nextDec) return prev;
        const res = applyGameAction(prev, nextDec.actorId, nextDec.action);
        return res.ok ? res.state : prev;
      });
    }, decision.delayMs);
    return () => clearTimeout(t);
  }, [gameState]);

  // Client-side auction timer finalizer for Solo & Pass-and-Play
  useEffect(() => {
    if (!gameState || gameState.mode === 'multiplayer' || gameState.phase !== 'AUCTION' || !gameState.auction) {
      return;
    }
    const wait = Math.max(150, gameState.auction.endsAt - Date.now() + 80);
    const t = setTimeout(() => {
      setGameState((prev) => {
        if (!prev || prev.phase !== 'AUCTION' || !prev.auction) return prev;
        if (Date.now() < prev.auction.endsAt) return prev;
        return applyGameAction(prev, prev.players[0].id, { type: 'FINALIZE_AUCTION' }).state;
      });
    }, wait);
    return () => clearTimeout(t);
  }, [gameState?.phase, gameState?.auction?.endsAt, gameState?.mode]);

  // Dispatch action (Server-authoritative in Multiplayer, local reducer in Solo/Pass&Play)
  const dispatchAction = useCallback(
    (action: GameAction, overrideActorId?: string) => {
      if (!gameState) return;
      const actorId =
        overrideActorId ||
        (gameState.mode === 'multiplayer'
          ? localPlayerId || ''
          : getCurrentPlayer(gameState)?.id || localPlayerId || '');

      if (gameState.mode === 'multiplayer') {
        const sock = ensureSocket();
        sock.emit('game_action', { action }, (res: { ok: boolean; error?: string }) => {
          if (!res.ok && res.error) toastError(res.error);
        });
      } else {
        const res = applyGameAction(gameState, actorId, action);
        if (!res.ok && res.error) {
          toastError(res.error);
          return;
        }
        setGameState(res.state);
      }
    },
    [gameState, localPlayerId, ensureSocket, toastError]
  );

  // Create Solo or Pass & Play game
  const handleCreateLocal = (
    mode: GameMode,
    playerName: string,
    botCount: number,
    difficulty: AIDifficulty,
    rules: HouseRules
  ) => {
    const code = generateRoomCode();
    const host = createPlayer(playerName, [], {
      isHost: true,
      startingCash: rules.startingCash,
    });
    let state = createGameState(code, mode, host, rules);

    if (mode === 'solo') {
      for (let i = 0; i < botCount; i++) {
        state = applyGameAction(state, host.id, { type: 'ADD_BOT', difficulty }).state;
      }
      state = applyGameAction(state, host.id, { type: 'START_GAME' }).state;
    } else if (mode === 'passplay') {
      // Pre-populate 3 human players so user is immediately at 4 (editable in lobby)
      for (let i = 2; i <= 4; i++) {
        const p = createPlayer(`Player ${i}`, state.players, {
          startingCash: rules.startingCash,
        });
        state.players.push(p);
      }
    }

    setLocalPlayerId(host.id);
    setGameState(state);
    setError(null);
  };

  // Create Online Multiplayer Room
  const handleCreateMultiplayer = (playerName: string, rules: HouseRules) => {
    const sock = ensureSocket();
    sock.emit(
      'create_room',
      { playerName, rules },
      (res: {
        ok: boolean;
        error?: string;
        roomCode?: string;
        playerId?: string;
        reconnectToken?: string;
        state?: GameState;
      }) => {
        if (!res.ok || !res.state || !res.playerId || !res.roomCode || !res.reconnectToken) {
          toastError(res.error || 'Could not reach game server. Make sure the backend is running.');
          return;
        }
        localStorage.setItem(
          SESSION_KEY,
          JSON.stringify({
            roomCode: res.roomCode,
            playerId: res.playerId,
            reconnectToken: res.reconnectToken,
          })
        );
        setLocalPlayerId(res.playerId);
        setGameState(res.state);
        setError(null);
      }
    );
  };

  // Join Online Multiplayer Room
  const handleJoinMultiplayer = (roomCode: string, playerName: string) => {
    const sock = ensureSocket();
    sock.emit(
      'join_room',
      { roomCode, playerName },
      (res: {
        ok: boolean;
        error?: string;
        roomCode?: string;
        playerId?: string;
        reconnectToken?: string;
        state?: GameState;
      }) => {
        if (!res.ok || !res.state || !res.playerId || !res.roomCode || !res.reconnectToken) {
          toastError(res.error || 'Failed to join room.');
          return;
        }
        localStorage.setItem(
          SESSION_KEY,
          JSON.stringify({
            roomCode: res.roomCode,
            playerId: res.playerId,
            reconnectToken: res.reconnectToken,
          })
        );
        setLocalPlayerId(res.playerId);
        setGameState(res.state);
        setError(null);
      }
    );
  };

  const handleLeave = () => {
    if (gameState?.mode === 'multiplayer' && socketRef.current) {
      socketRef.current.emit('leave_room');
    }
    localStorage.removeItem(SESSION_KEY);
    setGameState(null);
    setLocalPlayerId(null);
    setSelectedTileId(null);
    setTradeOpen(false);
    setError(null);
  };

  const toggleMute = () => {
    sound.muted = !muted;
    setMuted(!muted);
  };

  // Show Lobby / Entry screen
  if (!gameState || gameState.phase === 'LOBBY') {
    return (
      <LobbyScreen
        lobbyState={gameState}
        localPlayerId={localPlayerId}
        error={error}
        onCreateLocal={handleCreateLocal}
        onCreateMultiplayer={handleCreateMultiplayer}
        onJoinMultiplayer={handleJoinMultiplayer}
        onLobbyAction={(action) => dispatchAction(action, localPlayerId || undefined)}
        onLeaveLobby={handleLeave}
      />
    );
  }

  const activeActorId =
    gameState.mode === 'multiplayer'
      ? localPlayerId || ''
      : getCurrentPlayer(gameState)?.id || localPlayerId || '';

  const incomingTrade =
    gameState.activeTrade &&
    gameState.activeTrade.status === 'pending' &&
    (gameState.mode === 'multiplayer'
      ? gameState.activeTrade.toPlayerId === localPlayerId
      : !getPlayerById(gameState, gameState.activeTrade.toPlayerId)?.isBot)
      ? gameState.activeTrade
      : null;

  const winner = getPlayerById(gameState, gameState.winnerId);

  return (
    <div className="min-h-screen flex flex-col text-stone-100">
      {/* Top Bar */}
      <header className="px-4 py-2.5 bg-black/35 border-b border-white/10 backdrop-blur-md flex items-center justify-between gap-3 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <span className="font-display text-lg sm:text-xl font-black bg-gradient-to-r from-amber-200 to-amber-500 bg-clip-text text-transparent">
            Indian Business
          </span>
          {gameState.mode === 'multiplayer' && (
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-300">
              ROOM: {gameState.roomCode}
            </span>
          )}
          <span className="hidden sm:inline-block text-[11px] text-stone-400 capitalize">
            {gameState.mode === 'passplay' ? 'Pass & Play' : gameState.mode} • Phase: {gameState.phase}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleMute}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 transition cursor-pointer"
            title={muted ? 'Unmute sounds' : 'Mute sounds'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4 text-amber-300" />}
          </button>
          <button
            onClick={handleLeave}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-rose-600/30 border border-white/10 text-xs font-semibold transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>
      </header>

      {/* Error Toast */}
      {error && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-rose-900/95 border border-rose-400/60 text-rose-100 text-xs font-bold shadow-xl">
          {error}
        </div>
      )}

      {/* Main Responsive Layout */}
      <main className="flex-1 w-full max-w-[1520px] mx-auto p-3 sm:p-4 lg:p-5 grid grid-cols-1 lg:grid-cols-[290px_1fr_300px] gap-4 items-start">
        {/* Left: Players HUD */}
        <aside className="order-2 lg:order-1">
          <PlayerDashboard state={gameState} localPlayerId={localPlayerId || ''} />
        </aside>

        {/* Center: Square Board */}
        <section className="order-1 lg:order-2 flex items-center justify-center w-full">
          <Board
            state={gameState}
            actorId={activeActorId}
            rolling={rolling}
            selectedTileId={selectedTileId}
            onSelectTile={setSelectedTileId}
            onAction={(action) => dispatchAction(action)}
            onOpenTrade={() => setTradeOpen(true)}
          />
        </section>

        {/* Right: Activity Log & Chat */}
        <aside className="order-3">
          <LogAndChat
            state={gameState}
            onSendChat={(text) => socketRef.current?.emit('send_chat', { text })}
          />
        </aside>
      </main>

      {/* Property Title Deed Modal */}
      {selectedTileId !== null && (
        <TitleDeedModal
          tileId={selectedTileId}
          state={gameState}
          actorId={activeActorId}
          onAction={(action) => dispatchAction(action)}
          onClose={() => setSelectedTileId(null)}
        />
      )}

      {/* Live Auction Modal */}
      {gameState.phase === 'AUCTION' && gameState.auction && (
        <AuctionModal
          state={gameState}
          actorId={activeActorId}
          onAction={(action) => dispatchAction(action)}
        />
      )}

      {/* Propose Trade Modal */}
      {tradeOpen && (
        <TradeModal
          state={gameState}
          actorId={activeActorId}
          onAction={(action) => dispatchAction(action)}
          onClose={() => setTradeOpen(false)}
        />
      )}

      {/* Incoming Trade Notification Modal */}
      {incomingTrade && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#132621] border-2 border-cyan-400/60 p-5 text-stone-100 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 font-display text-xl font-bold text-cyan-300">
              <ArrowLeftRight className="w-5 h-5" />
              Incoming Trade Offer
            </div>
            <p className="text-sm text-stone-300">
              <strong>{getPlayerById(gameState, incomingTrade.fromPlayerId)?.name}</strong> offers a trade to{' '}
              <strong>{getPlayerById(gameState, incomingTrade.toPlayerId)?.name}</strong>:
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-black/30 p-3 border border-emerald-500/30 space-y-1">
                <div className="font-bold text-emerald-400 uppercase">You Receive</div>
                {incomingTrade.offerCash > 0 && <div>Cash: {formatINR(incomingTrade.offerCash)}</div>}
                {incomingTrade.offerJailCards > 0 && <div>Jail Free Card ×{incomingTrade.offerJailCards}</div>}
                {incomingTrade.offerProperties.map((tid) => (
                  <div key={tid}>• {getTile(tid).name}</div>
                ))}
              </div>
              <div className="rounded-xl bg-black/30 p-3 border border-amber-500/30 space-y-1">
                <div className="font-bold text-amber-400 uppercase">You Give</div>
                {incomingTrade.requestCash > 0 && <div>Cash: {formatINR(incomingTrade.requestCash)}</div>}
                {incomingTrade.requestJailCards > 0 && <div>Jail Free Card ×{incomingTrade.requestJailCards}</div>}
                {incomingTrade.requestProperties.map((tid) => (
                  <div key={tid}>• {getTile(tid).name}</div>
                ))}
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() =>
                  dispatchAction(
                    { type: 'RESPOND_TRADE', tradeId: incomingTrade.id, accept: false },
                    incomingTrade.toPlayerId
                  )
                }
                className="px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-600 text-sm font-bold cursor-pointer"
              >
                Reject
              </button>
              <button
                onClick={() =>
                  dispatchAction(
                    { type: 'RESPOND_TRADE', tradeId: incomingTrade.id, accept: true },
                    incomingTrade.toPlayerId
                  )
                }
                className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-bold cursor-pointer"
              >
                Accept Trade
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Victory Modal */}
      {gameState.phase === 'GAME_OVER' && winner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-md rounded-3xl bg-gradient-to-b from-[#1e463a] to-[#0f241f] border-2 border-amber-400 p-7 text-center shadow-2xl space-y-4">
            <Trophy className="w-16 h-16 text-amber-400 mx-auto drop-shadow" />
            <div className="text-xs uppercase tracking-[0.25em] text-amber-300 font-bold">
              Game Over
            </div>
            <h2 className="font-display text-3xl font-black text-white">
              {winner.tokenSymbol} {winner.name} Wins!
            </h2>
            <p className="text-sm text-stone-300">
              Final Net Worth:{' '}
              <strong className="text-emerald-300 text-lg">
                {formatINR(getPlayerNetWorth(gameState, winner.id))}
              </strong>
            </p>
            <button
              onClick={handleLeave}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-sm shadow-lg cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Back to Lobby
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
